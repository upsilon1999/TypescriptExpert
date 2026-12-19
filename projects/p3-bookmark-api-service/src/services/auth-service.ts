import {
  EmailAlreadyRegisteredError,
  UnauthorizedError,
} from "../errors/problem-details.js";
import type { AuthRepository } from "../repositories/auth-repository.js";
import {
  generateOpaqueRefreshToken,
  generateTokenFamilyId,
  hashRefreshToken,
  signAccessToken,
} from "../security/jwt.js";
import { hashPassword, verifyPassword } from "../security/password.js";
import type {
  AuthSessionResult,
  AuthUserDto,
  LoginInput,
  RegisterInput,
  TokenPairResult,
  UserRecord,
} from "../types/auth.js";

export interface AuthServiceConfig {
  readonly jwtAccessSecret: string;
  readonly jwtAccessTtlSeconds: number;
  readonly refreshTokenTtlDays: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toAuthUserDto(user: UserRecord): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
}

/**
 * 认证业务服务层：
 * - 注册：邮箱唯一约束冲突映射为 409，密码使用 scrypt 加盐慢哈希存库；
 * - 登录：统一返回 401 INVALID_CREDENTIALS，防范账号枚举攻击；
 * - 刷新：执行 Refresh Token Rotation，并支持 Reuse Detection（重放旧令牌立即吊销整族）；
 * - 登出：按家族吊销 Refresh Token，阻断后续续期。
 */
export class AuthService {
  // 虚拟哈希：当邮箱不存在时也执行一次等耗时 scrypt 计算，缩小耗时差防止时序枚举邮箱
  private dummyHashPromise: Promise<string> | undefined;

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly config: AuthServiceConfig,
  ) {}

  private getDummyHash(): Promise<string> {
    if (this.dummyHashPromise === undefined) {
      this.dummyHashPromise = hashPassword("dummy-constant-time-padding-password");
    }
    return this.dummyHashPromise;
  }

  private async issueTokenPair(
    user: UserRecord,
    familyId = generateTokenFamilyId(),
  ): Promise<TokenPairResult> {
    const access = signAccessToken(
      { userId: user.id, email: user.email },
      {
        secret: this.config.jwtAccessSecret,
        ttlSeconds: this.config.jwtAccessTtlSeconds,
      },
    );
    const rawRefreshToken = generateOpaqueRefreshToken();
    const expiresAt = new Date(
      Date.now() + this.config.refreshTokenTtlDays * MS_PER_DAY,
    );

    await this.authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: hashRefreshToken(rawRefreshToken),
      familyId,
      expiresAt,
    });

    return {
      accessToken: access.token,
      refreshToken: rawRefreshToken,
      tokenType: "Bearer",
      expiresIn: access.expiresIn,
    };
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const existing = await this.authRepository.findUserByEmail(input.email);
    if (existing !== null) {
      throw new EmailAlreadyRegisteredError();
    }

    const passwordHash = await hashPassword(input.password);
    const created = await this.authRepository.createUser({
      email: input.email,
      name: input.name,
      passwordHash,
    });

    const tokens = await this.issueTokenPair(created);
    return {
      user: toAuthUserDto(created),
      tokens,
    };
  }

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (user === null) {
      // 即使邮箱不存在也执行一次 scrypt 验密，缓解通过响应耗时探测已注册邮箱的侧信道攻击
      await verifyPassword(input.password, await this.getDummyHash());
      throw new UnauthorizedError("INVALID_CREDENTIALS", "邮箱或密码错误");
    }

    const passwordOk = await verifyPassword(input.password, user.passwordHash);
    if (!passwordOk) {
      throw new UnauthorizedError("INVALID_CREDENTIALS", "邮箱或密码错误");
    }

    const tokens = await this.issueTokenPair(user);
    return {
      user: toAuthUserDto(user),
      tokens,
    };
  }

  async refresh(rawRefreshToken: string): Promise<TokenPairResult> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const record = await this.authRepository.findRefreshTokenByHash(tokenHash);
    if (record === null) {
      throw new UnauthorizedError("INVALID_REFRESH_TOKEN", "刷新令牌无效，请重新登录");
    }

    const now = new Date();
    if (record.revokedAt !== null) {
      // 重放检测（Reuse Detection）：该令牌此前已轮换或吊销，疑似被盗，立刻吊销整族！
      await this.authRepository.revokeRefreshTokenFamily(record.familyId, now);
      throw new UnauthorizedError(
        "TOKEN_REUSE_DETECTED",
        "检测到异常令牌重放，已安全吊销该登录会话，请重新登录",
      );
    }

    if (record.expiresAt.getTime() <= now.getTime()) {
      await this.authRepository.revokeRefreshTokenIfActive(record.id, now);
      throw new UnauthorizedError("REFRESH_TOKEN_EXPIRED", "刷新令牌已过期，请重新登录");
    }

    const user = await this.authRepository.findUserById(record.userId);
    if (user === null) {
      await this.authRepository.revokeRefreshTokenFamily(record.familyId, now);
      throw new UnauthorizedError("INVALID_REFRESH_TOKEN", "关联用户不存在，请重新登录");
    }

    // 原子条件消费（防止并发重放 TOCTOU 竞态）：仅当数据库原子更新 count === 1 时才签发新令牌对
    const consumed = await this.authRepository.revokeRefreshTokenIfActive(
      record.id,
      now,
    );
    if (!consumed) {
      await this.authRepository.revokeRefreshTokenFamily(record.familyId, now);
      throw new UnauthorizedError(
        "TOKEN_REUSE_DETECTED",
        "检测到并发或重复使用刷新令牌，已安全吊销该登录会话，请重新登录",
      );
    }

    return this.issueTokenPair(user, record.familyId);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const record = await this.authRepository.findRefreshTokenByHash(tokenHash);
    if (record === null) {
      return;
    }
    await this.authRepository.revokeRefreshTokenFamily(record.familyId, new Date());
  }

  async getCurrentUser(userId: string): Promise<AuthUserDto> {
    const user = await this.authRepository.findUserById(userId);
    if (user === null) {
      throw new UnauthorizedError("UNAUTHORIZED", "当前登录用户不存在或已失效");
    }
    return toAuthUserDto(user);
  }
}

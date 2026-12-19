import { EmailAlreadyRegisteredError } from "../errors/problem-details.js";
import type { RefreshTokenRecord, UserRecord } from "../types/auth.js";

export interface CreateUserData {
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
}

export interface CreateRefreshTokenData {
  readonly userId: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly expiresAt: Date;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(data: CreateUserData): Promise<UserRecord>;
  createRefreshToken(data: CreateRefreshTokenData): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /** 原子条件消费：仅当该令牌当前未吊销（revokedAt === null）时标记吊销并返回 true，防止并发 TOCTOU 竞态 */
  revokeRefreshTokenIfActive(id: string, revokedAt: Date): Promise<boolean>;
  revokeRefreshTokenFamily(familyId: string, revokedAt: Date): Promise<void>;
}

/**
 * 内存认证仓储实现：与 PrismaAuthRepository 严格遵循同一 AuthRepository 契约，
 * 供零外部数据库依赖的本地开发与离线自动化测试使用。
 */
export class InMemoryAuthRepository implements AuthRepository {
  private readonly usersById = new Map<string, UserRecord>();
  private readonly usersByEmail = new Map<string, UserRecord>();
  private readonly tokensByHash = new Map<string, RefreshTokenRecord>();
  private userSeq = 1;
  private tokenSeq = 1;

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.usersByEmail.get(email.toLowerCase()) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.usersById.get(id) ?? null;
  }

  async createUser(data: CreateUserData): Promise<UserRecord> {
    const normalizedEmail = data.email.toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      throw new EmailAlreadyRegisteredError();
    }
    const user: UserRecord = {
      id: `usr_${String(this.userSeq++).padStart(4, "0")}`,
      email: normalizedEmail,
      name: data.name,
      passwordHash: data.passwordHash,
      createdAt: new Date().toISOString(),
    };
    this.usersById.set(user.id, user);
    this.usersByEmail.set(normalizedEmail, user);
    return user;
  }

  async createRefreshToken(
    data: CreateRefreshTokenData,
  ): Promise<RefreshTokenRecord> {
    const record: RefreshTokenRecord = {
      id: `rt_${String(this.tokenSeq++).padStart(4, "0")}`,
      userId: data.userId,
      tokenHash: data.tokenHash,
      familyId: data.familyId,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.tokensByHash.set(record.tokenHash, record);
    return record;
  }

  async findRefreshTokenByHash(
    tokenHash: string,
  ): Promise<RefreshTokenRecord | null> {
    return this.tokensByHash.get(tokenHash) ?? null;
  }

  async revokeRefreshTokenIfActive(
    id: string,
    revokedAt: Date,
  ): Promise<boolean> {
    for (const [hash, record] of this.tokensByHash.entries()) {
      if (record.id === id) {
        if (record.revokedAt !== null) {
          return false;
        }
        this.tokensByHash.set(hash, { ...record, revokedAt });
        return true;
      }
    }
    return false;
  }

  async revokeRefreshTokenFamily(
    familyId: string,
    revokedAt: Date,
  ): Promise<void> {
    for (const [hash, record] of this.tokensByHash.entries()) {
      if (record.familyId === familyId && record.revokedAt === null) {
        this.tokensByHash.set(hash, { ...record, revokedAt });
      }
    }
  }
}

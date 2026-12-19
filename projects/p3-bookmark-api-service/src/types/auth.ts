export interface UserRecord {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly createdAt: string;
}

/** 对外安全输出的用户 DTO：严格剔除 passwordHash，绝不向客户端暴露密码哈希 */
export interface AuthUserDto {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly createdAt: string;
}

export interface RefreshTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export interface AuthenticatedUser {
  readonly userId: string;
  readonly email: string;
}

export interface RegisterInput {
  readonly email: string;
  readonly name: string;
  readonly password: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface TokenPairResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: "Bearer";
  readonly expiresIn: number;
}

export interface AuthSessionResult {
  readonly user: AuthUserDto;
  readonly tokens: TokenPairResult;
}

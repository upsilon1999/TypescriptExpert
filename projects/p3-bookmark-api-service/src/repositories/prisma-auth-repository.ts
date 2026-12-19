import { Prisma } from "../../generated/prisma/index.js";
import { EmailAlreadyRegisteredError } from "../errors/problem-details.js";
import type { RefreshTokenRecord, UserRecord } from "../types/auth.js";
import type {
  AuthRepository,
  CreateRefreshTokenData,
  CreateUserData,
} from "./auth-repository.js";

export interface PrismaUserRow {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly createdAt: Date;
}

export interface PrismaRefreshTokenRow {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

/**
 * 供 PrismaAuthRepository 依赖的最小强类型客户端契约（真实 PrismaClient 天然结构化满足）。
 */
export interface AuthPrismaClient {
  readonly user: {
    findUnique(args: {
      where: { email: string } | { id: string };
    }): Promise<PrismaUserRow | null>;
    create(args: {
      data: { email: string; name: string; passwordHash: string };
    }): Promise<PrismaUserRow>;
  };
  readonly refreshToken: {
    create(args: {
      data: {
        userId: string;
        tokenHash: string;
        familyId: string;
        expiresAt: Date;
      };
    }): Promise<PrismaRefreshTokenRow>;
    findUnique(args: {
      where: { tokenHash: string };
    }): Promise<PrismaRefreshTokenRow | null>;
    updateMany(args: {
      where: { id: string; revokedAt: null } | { familyId: string; revokedAt: null };
      data: { revokedAt: Date };
    }): Promise<{ count: number }>;
  };
}

function toUserRecord(row: PrismaUserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    createdAt: row.createdAt.toISOString(),
  };
}

function toRefreshTokenRecord(row: PrismaRefreshTokenRow): RefreshTokenRecord {
  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    familyId: row.familyId,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: AuthPrismaClient) {}

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    return row === null ? null : toUserRecord(row);
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row === null ? null : toUserRecord(row);
  }

  async createUser(data: CreateUserData): Promise<UserRecord> {
    try {
      const row = await this.prisma.user.create({
        data: {
          email: data.email.toLowerCase(),
          name: data.name,
          passwordHash: data.passwordHash,
        },
      });
      return toUserRecord(row);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  async createRefreshToken(
    data: CreateRefreshTokenData,
  ): Promise<RefreshTokenRecord> {
    const row = await this.prisma.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        familyId: data.familyId,
        expiresAt: data.expiresAt,
      },
    });
    return toRefreshTokenRecord(row);
  }

  async findRefreshTokenByHash(
    tokenHash: string,
  ): Promise<RefreshTokenRecord | null> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    return row === null ? null : toRefreshTokenRecord(row);
  }

  async revokeRefreshTokenIfActive(
    id: string,
    revokedAt: Date,
  ): Promise<boolean> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt },
    });
    return result.count === 1;
  }

  async revokeRefreshTokenFamily(
    familyId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt },
    });
  }
}

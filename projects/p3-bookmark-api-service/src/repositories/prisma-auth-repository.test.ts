import { describe, expect, it, vi } from "vitest";
import { Prisma } from "../../generated/prisma/index.js";
import { EmailAlreadyRegisteredError } from "../errors/problem-details.js";
import {
  type AuthPrismaClient,
  PrismaAuthRepository,
} from "./prisma-auth-repository.js";

function createFakeAuthPrismaClient() {
  const userFindUnique = vi.fn<AuthPrismaClient["user"]["findUnique"]>();
  const userCreate = vi.fn<AuthPrismaClient["user"]["create"]>();
  const rtCreate = vi.fn<AuthPrismaClient["refreshToken"]["create"]>();
  const rtFindUnique = vi.fn<AuthPrismaClient["refreshToken"]["findUnique"]>();
  const rtUpdateMany = vi.fn<AuthPrismaClient["refreshToken"]["updateMany"]>();

  const client: AuthPrismaClient = {
    user: { findUnique: userFindUnique, create: userCreate },
    refreshToken: {
      create: rtCreate,
      findUnique: rtFindUnique,
      updateMany: rtUpdateMany,
    },
  };

  return {
    client,
    userFindUnique,
    userCreate,
    rtCreate,
    rtFindUnique,
    rtUpdateMany,
  };
}

describe("PrismaAuthRepository (L23 用户认证与 Refresh Token 持久化)", () => {
  it("createUser 应将邮箱归一化为小写，遇到 P2002 转换为 409 EmailAlreadyRegisteredError，其他异常透传", async () => {
    const { client, userCreate } = createFakeAuthPrismaClient();
    const repo = new PrismaAuthRepository(client);

    const createdAt = new Date("2026-12-19T09:00:00.000Z");
    userCreate.mockResolvedValueOnce({
      id: "usr_pg_1",
      email: "alice@example.com",
      name: "Alice",
      passwordHash: "scrypt$16384$8$1$aa$bb",
      createdAt,
    });

    const user = await repo.createUser({
      email: "Alice@Example.com",
      name: "Alice",
      passwordHash: "scrypt$16384$8$1$aa$bb",
    });
    expect(userCreate).toHaveBeenCalledWith({
      data: {
        email: "alice@example.com",
        name: "Alice",
        passwordHash: "scrypt$16384$8$1$aa$bb",
      },
    });
    expect(user.email).toBe("alice@example.com");

    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique failed", {
      code: "P2002",
      clientVersion: "6.19.0",
    });
    userCreate.mockRejectedValueOnce(p2002);
    await expect(
      repo.createUser({
        email: "alice@example.com",
        name: "Alice",
        passwordHash: "hash",
      }),
    ).rejects.toThrow(EmailAlreadyRegisteredError);

    userCreate.mockRejectedValueOnce(new Error("DB connection dropped"));
    await expect(
      repo.createUser({
        email: "bob@example.com",
        name: "Bob",
        passwordHash: "hash",
      }),
    ).rejects.toThrow("DB connection dropped");
  });

  it("应支持 Refresh Token 哈希入库、原子条件消费 revokeRefreshTokenIfActive 及按 familyId 整族吊销", async () => {
    const { client, rtCreate, rtFindUnique, rtUpdateMany } =
      createFakeAuthPrismaClient();
    const repo = new PrismaAuthRepository(client);
    const expiresAt = new Date("2026-12-26T09:00:00.000Z");
    const createdAt = new Date("2026-12-19T09:00:00.000Z");

    rtCreate.mockResolvedValueOnce({
      id: "rt_1",
      userId: "usr_pg_1",
      tokenHash: "abc123hash",
      familyId: "fam_01",
      expiresAt,
      revokedAt: null,
      createdAt,
    });

    const created = await repo.createRefreshToken({
      userId: "usr_pg_1",
      tokenHash: "abc123hash",
      familyId: "fam_01",
      expiresAt,
    });
    expect(created.familyId).toBe("fam_01");

    rtFindUnique.mockResolvedValueOnce(null);
    expect(await repo.findRefreshTokenByHash("missing")).toBeNull();

    // 原子条件消费：count===1 表示抢占成功，count===0 表示已被并发请求先消费
    const revokedAt = new Date("2026-12-19T10:00:00.000Z");
    rtUpdateMany.mockResolvedValueOnce({ count: 1 });
    expect(await repo.revokeRefreshTokenIfActive("rt_1", revokedAt)).toBe(true);
    expect(rtUpdateMany).toHaveBeenCalledWith({
      where: { id: "rt_1", revokedAt: null },
      data: { revokedAt },
    });

    rtUpdateMany.mockResolvedValueOnce({ count: 0 });
    expect(await repo.revokeRefreshTokenIfActive("rt_1", revokedAt)).toBe(false);

    rtUpdateMany.mockResolvedValueOnce({ count: 2 });
    await repo.revokeRefreshTokenFamily("fam_01", revokedAt);
    expect(rtUpdateMany).toHaveBeenCalledWith({
      where: { familyId: "fam_01", revokedAt: null },
      data: { revokedAt },
    });
  });
});

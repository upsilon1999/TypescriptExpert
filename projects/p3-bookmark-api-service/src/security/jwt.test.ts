import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "../errors/problem-details.js";
import {
  generateOpaqueRefreshToken,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from "./jwt.js";

const TEST_SECRET = "test-only-super-strong-jwt-secret-key-2026!!";

describe("jwt & refresh token security", () => {
  it("签发的 HS256 Access Token 应能通过验签并还原用户声明", () => {
    const nowMs = 1_760_000_000_000;
    const { token, expiresIn } = signAccessToken(
      { userId: "usr_alice", email: "alice@example.com" },
      { secret: TEST_SECRET, ttlSeconds: 900, nowMs },
    );

    expect(expiresIn).toBe(900);
    const claims = verifyAccessToken(token, {
      secret: TEST_SECRET,
      nowMs: nowMs + 10_000,
    });
    expect(claims).toEqual({
      sub: "usr_alice",
      email: "alice@example.com",
      iat: 1_760_000_000,
      exp: 1_760_000_900,
    });
  });

  it("篡改 Payload、换错密钥、alg:none 降级或过期令牌都必须被 401 拒绝", () => {
    const nowMs = 1_760_000_000_000;
    const { token } = signAccessToken(
      { userId: "usr_alice", email: "alice@example.com" },
      { secret: TEST_SECRET, ttlSeconds: 60, nowMs },
    );
    const [headerPart, , sigPart] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        sub: "usr_admin",
        email: "admin@example.com",
        iat: 1_760_000_000,
        exp: 1_760_000_060,
      }),
      "utf8",
    ).toString("base64url");

    expect(() =>
      verifyAccessToken(`${headerPart ?? ""}.${tamperedPayload}.${sigPart ?? ""}`, {
        secret: TEST_SECRET,
        nowMs: nowMs + 5_000,
      }),
    ).toThrowError(UnauthorizedError);

    expect(() =>
      verifyAccessToken(token, {
        secret: "another-completely-different-secret-32-chars",
        nowMs: nowMs + 5_000,
      }),
    ).toThrowError(UnauthorizedError);

    const algNoneHeader = Buffer.from(
      JSON.stringify({ alg: "none", typ: "JWT" }),
      "utf8",
    ).toString("base64url");
    expect(() =>
      verifyAccessToken(`${algNoneHeader}.${tamperedPayload}.fake`, {
        secret: TEST_SECRET,
        nowMs: nowMs + 5_000,
      }),
    ).toThrowError(UnauthorizedError);

    expect(() =>
      verifyAccessToken(token, {
        secret: TEST_SECRET,
        nowMs: nowMs + 61_000,
      }),
    ).toThrowError(/过期/);
  });

  it("generateOpaqueRefreshToken 与 hashRefreshToken 应产出高熵随机串与确定性 SHA-256 哈希", () => {
    const t1 = generateOpaqueRefreshToken();
    const t2 = generateOpaqueRefreshToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashRefreshToken(t1)).toBe(hashRefreshToken(t1));
    expect(hashRefreshToken(t1)).toHaveLength(64);
  });
});

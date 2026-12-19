import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { UnauthorizedError } from "../errors/problem-details.js";

export interface AccessTokenClaims {
  readonly sub: string;
  readonly email: string;
  readonly iat: number;
  readonly exp: number;
}

const jwtHeaderSchema = z.object({
  alg: z.literal("HS256"),
  typ: z.literal("JWT"),
});

const accessTokenPayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  iat: z.number().int(),
  exp: z.number().int(),
});

function encodeBase64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeBase64UrlJson(segment: string): unknown {
  const raw = Buffer.from(segment, "base64url").toString("utf8");
  return JSON.parse(raw) as unknown;
}

function computeHs256Signature(signingInput: string, secret: string): string {
  return createHmac("sha256", secret).update(signingInput).digest("base64url");
}

/**
 * 签发短命 HS256 Access Token（无状态验签）。
 */
export function signAccessToken(
  input: { readonly userId: string; readonly email: string },
  options: { readonly secret: string; readonly ttlSeconds: number; readonly nowMs?: number },
): { readonly token: string; readonly expiresIn: number } {
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const claims: AccessTokenClaims = {
    sub: input.userId,
    email: input.email,
    iat: nowSec,
    exp: nowSec + options.ttlSeconds,
  };
  const headerPart = encodeBase64UrlJson({ alg: "HS256", typ: "JWT" });
  const payloadPart = encodeBase64UrlJson(claims);
  const signaturePart = computeHs256Signature(`${headerPart}.${payloadPart}`, options.secret);
  return {
    token: `${headerPart}.${payloadPart}.${signaturePart}`,
    expiresIn: options.ttlSeconds,
  };
}

/**
 * 严格校验 HS256 Access Token：
 * 1. 校验三段式格式与 JSON 解析；
 * 2. 强制锁死 header.alg === "HS256" 与 typ === "JWT"（杜绝 alg: "none" 降级攻击）；
 * 3. 使用 timingSafeEqual 校验签名防时序攻击；
 * 4. 使用 Zod 校验 Payload 字段并检查 exp 过期时间。
 */
export function verifyAccessToken(
  token: string,
  options: { readonly secret: string; readonly nowMs?: number },
): AccessTokenClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "访问令牌格式无效");
  }
  const [headerPart, payloadPart, signaturePart] = parts;
  if (
    headerPart === undefined ||
    payloadPart === undefined ||
    signaturePart === undefined ||
    headerPart.length === 0 ||
    payloadPart.length === 0 ||
    signaturePart.length === 0
  ) {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "访问令牌格式无效");
  }

  let rawHeader: unknown;
  let rawPayload: unknown;
  try {
    rawHeader = decodeBase64UrlJson(headerPart);
    rawPayload = decodeBase64UrlJson(payloadPart);
  } catch {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "访问令牌解析失败");
  }

  const parsedHeader = jwtHeaderSchema.safeParse(rawHeader);
  if (!parsedHeader.success) {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "不支持的令牌签名算法");
  }

  const expectedSig = Buffer.from(
    computeHs256Signature(`${headerPart}.${payloadPart}`, options.secret),
    "utf8",
  );
  const actualSig = Buffer.from(signaturePart, "utf8");
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "访问令牌签名校验失败");
  }

  const parsedPayload = accessTokenPayloadSchema.safeParse(rawPayload);
  if (!parsedPayload.success) {
    throw new UnauthorizedError("INVALID_ACCESS_TOKEN", "访问令牌载荷无效");
  }

  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  if (parsedPayload.data.exp <= nowSec) {
    throw new UnauthorizedError("ACCESS_TOKEN_EXPIRED", "访问令牌已过期，请刷新登录态");
  }

  return parsedPayload.data;
}

/** 生成 32 字节（256-bit）高熵不透明 Refresh Token 明文（仅在签发响应中返回给客户端一次） */
export function generateOpaqueRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

/** 计算 Refresh Token 的 SHA-256 十六进制摘要（数据库只存哈希，永不存明文） */
export function hashRefreshToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/** 生成 Refresh Token 家族编号，用于重放检测时按家族一次性吊销 */
export function generateTokenFamilyId(): string {
  return `fam_${randomBytes(12).toString("hex")}`;
}

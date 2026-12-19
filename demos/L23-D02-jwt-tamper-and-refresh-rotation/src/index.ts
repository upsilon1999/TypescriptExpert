import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

interface JwtPayload {
  readonly sub: string;
  readonly role: "user" | "admin";
  readonly iat: number;
  readonly exp: number;
}
type VerifyResult =
  | { readonly ok: true; readonly payload: JwtPayload }
  | { readonly ok: false; readonly reason: string };

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}
function signHs256(signingInput: string, secret: string): string {
  return createHmac("sha256", secret).update(signingInput).digest("base64url");
}
function createHs256Jwt(payload: JwtPayload, secret: string): string {
  const headerPart = encodeJson({ alg: "HS256", typ: "JWT" });
  const payloadPart = encodeJson(payload);
  return `${headerPart}.${payloadPart}.${signHs256(`${headerPart}.${payloadPart}`, secret)}`;
}

function verifyHs256Jwt(token: string, secret: string, nowSec: number): VerifyResult {
  const parts = token.split(".");
  const [headerPart, payloadPart, sigPart] = parts;
  if (parts.length !== 3 || !headerPart || !payloadPart || sigPart === undefined) {
    return { ok: false, reason: "INVALID_FORMAT" };
  }
  let header: unknown;
  let payload: unknown;
  try {
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "INVALID_JSON" };
  }
  // 严格锁死算法白名单，彻底堵死 alg: "none" 降级攻击
  if (
    typeof header !== "object" || header === null ||
    (header as { alg?: unknown }).alg !== "HS256" ||
    (header as { typ?: unknown }).typ !== "JWT"
  ) {
    return { ok: false, reason: "UNSUPPORTED_ALG" };
  }
  const expectedSig = Buffer.from(signHs256(`${headerPart}.${payloadPart}`, secret), "utf8");
  const actualSig = Buffer.from(sigPart, "utf8");
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  if (typeof payload !== "object" || payload === null) {
    return { ok: false, reason: "INVALID_PAYLOAD" };
  }
  const { sub, role, iat, exp } = payload as Record<string, unknown>;
  if (typeof exp !== "number" || exp <= nowSec) {
    return { ok: false, reason: "TOKEN_EXPIRED" };
  }
  if (typeof sub !== "string" || typeof iat !== "number" || (role !== "user" && role !== "admin")) {
    return { ok: false, reason: "INVALID_PAYLOAD" };
  }
  return { ok: true, payload: { sub, role, iat, exp } };
}

class RefreshTokenStore {
  private readonly records = new Map<string, { familyId: string; userId: string; revoked: boolean }>();
  private hash(raw: string): string {
    return createHash("sha256").update(raw).digest("hex");
  }
  issue(userId: string, familyId = `fam_${randomBytes(4).toString("hex")}`): string {
    const raw = randomBytes(24).toString("base64url");
    this.records.set(this.hash(raw), { familyId, userId, revoked: false });
    return raw;
  }
  revokeFamily(familyId: string): void {
    for (const rec of this.records.values()) {
      if (rec.familyId === familyId) rec.revoked = true;
    }
  }
  rotate(raw: string): { ok: true; nextToken: string } | { ok: false; reason: string } {
    const rec = this.records.get(this.hash(raw));
    if (rec === undefined) return { ok: false, reason: "TOKEN_NOT_FOUND" };
    if (rec.revoked) {
      // 重放检测（Reuse Detection）：旧 Token 被重复使用，立刻吊销整族！
      this.revokeFamily(rec.familyId);
      return { ok: false, reason: "TOKEN_REUSE_DETECTED_FAMILY_REVOKED" };
    }
    rec.revoked = true;
    return { ok: true, nextToken: this.issue(rec.userId, rec.familyId) };
  }
}

const DEMO_SECRET = "demo-only-32-byte-secret-key-2026!!";
const NOW_SEC = 1_760_000_000;

console.log("=== [实验 1] 解剖 JWT 三段式：Base64URL 是编码而非加密 ===");
const validJwt = createHs256Jwt({ sub: "usr_alice", role: "user", iat: NOW_SEC, exp: NOW_SEC + 900 }, DEMO_SECRET);
const [rawHeader, rawPayload, rawSig] = validJwt.split(".");
console.log(`Header  明文: ${Buffer.from(rawHeader ?? "", "base64url").toString("utf8")}`);
console.log(`Payload 明文: ${Buffer.from(rawPayload ?? "", "base64url").toString("utf8")}`);
console.log(`Signature 长度: ${(rawSig ?? "").length} 字符`);
console.log("合法令牌验签结果:", verifyHs256Jwt(validJwt, DEMO_SECRET, NOW_SEC + 10));

console.log("\n=== [实验 2] 篡改攻击与 alg: none 降级拦截 ===");
const tamperedPayload = encodeJson({ sub: "usr_alice", role: "admin", iat: NOW_SEC, exp: NOW_SEC + 900 });
console.log("篡改 role=admin 后验签:", verifyHs256Jwt(`${rawHeader ?? ""}.${tamperedPayload}.${rawSig ?? ""}`, DEMO_SECRET, NOW_SEC + 10));
console.log("伪造 alg=none 空签名验签:", verifyHs256Jwt(`${encodeJson({ alg: "none", typ: "JWT" })}.${tamperedPayload}.`, DEMO_SECRET, NOW_SEC + 10));

console.log("\n=== [实验 3] Refresh Token 轮换与盗用重放检测 ===");
const store = new RefreshTokenStore();
const rt1 = store.issue("usr_alice");
const rot1 = store.rotate(rt1);
console.log("正常轮换 RT1 -> RT2 成功:", rot1.ok);
console.log("黑客重放已用旧 RT1 结果:", store.rotate(rt1));
console.log("整族吊销后 RT2 也被拦截:", rot1.ok ? store.rotate(rot1.nextToken) : { ok: false, reason: "NONE" });

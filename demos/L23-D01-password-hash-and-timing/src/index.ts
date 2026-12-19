import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (err, derivedKey) => {
      if (err !== null) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/** 反面教材：无盐快速 SHA-256 哈希，相同密码永远产出相同摘要，极易被彩虹表秒破 */
function insecureSha256Hash(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

/** 生产级方案：随机 16 字节盐 + 内存困难型 scrypt 慢哈希，格式 scrypt$N$r$p$saltHex$hashHex */
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/** 使用恒定时间比较（timingSafeEqual）校验密码，防止微秒级时序攻击 */
async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    saltHex === undefined ||
    hashHex === undefined
  ) {
    return false;
  }
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = await scryptAsync(password, salt, KEY_LENGTH, { N: n, r, p });
  // timingSafeEqual 强制要求两个 Buffer 字节长度完全一致，否则会抛出 RangeError
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

async function main(): Promise<void> {
  const plainPassword = "Summer@2026!Bookmark";

  console.log("=== [实验 1] 反面教材：无盐 SHA-256 导致同密码撞库 ===");
  const shaAlice = insecureSha256Hash(plainPassword);
  const shaBob = insecureSha256Hash(plainPassword);
  console.log(`Alice SHA-256: ${shaAlice.slice(0, 24)}...`);
  console.log(`Bob   SHA-256: ${shaBob.slice(0, 24)}...`);
  console.log(`两人密文是否完全碰撞: ${shaAlice === shaBob}`);

  console.log("\n=== [实验 2] 正面工程实践：随机盐 + scrypt 慢哈希 ===");
  const startNs = process.hrtime.bigint();
  const scryptAlice = await hashPassword(plainPassword);
  const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
  const scryptBob = await hashPassword(plainPassword);
  console.log(`Alice scrypt (前缀): ${scryptAlice.slice(0, 42)}...`);
  console.log(`Bob   scrypt (前缀): ${scryptBob.slice(0, 42)}...`);
  console.log(`相同密码哈希是否碰撞: ${scryptAlice === scryptBob}`);
  console.log(`单次 scrypt 计算是否刻意耗费毫秒级时间: ${elapsedMs > 5}`);
  console.log(`正确密码验证结果: ${await verifyPassword(plainPassword, scryptAlice)}`);
  console.log(`错误密码验证结果: ${await verifyPassword("WrongPass!123", scryptAlice)}`);

  console.log("\n=== [实验 3] 恒定时间比对的长度守卫 ===");
  const truncatedHash = scryptAlice.slice(0, scryptAlice.length - 10);
  const truncatedOk = await verifyPassword(plainPassword, truncatedHash);
  console.log(`长度被截断的伪造哈希验证结果 (安全返回 false 不崩溃): ${truncatedOk}`);
}

void main();

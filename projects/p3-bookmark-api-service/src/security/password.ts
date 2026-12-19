import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const MIN_SCRYPT_N = 1024;
const MAX_SCRYPT_N = 131_072;
const MAX_SCRYPT_R = 32;
const MAX_SCRYPT_P = 16;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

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

/**
 * 使用 16 字节密码学随机盐 + scrypt 内存困难型慢哈希生成不可逆密码密文。
 * 存储格式：scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(plainPassword, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * 验证明文密码与已存储 scrypt 哈希是否匹配。
 * - 严格校验 N（安全范围内的 2 的幂）与 r/p 上限，防止损坏参数导致底层抛出异常；
 * - 使用 crypto.timingSafeEqual 执行恒定时间比较，避免侧信道时序攻击。
 */
export async function verifyPassword(
  plainPassword: string,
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
    n < MIN_SCRYPT_N ||
    n > MAX_SCRYPT_N ||
    !isPowerOfTwo(n) ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > MAX_SCRYPT_R ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > MAX_SCRYPT_P ||
    saltHex === undefined ||
    hashHex === undefined ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(hashHex) ||
    saltHex.length % 2 !== 0 ||
    hashHex.length % 2 !== 0
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length === 0 || expected.length !== KEY_LENGTH) {
    return false;
  }

  const derived = await scryptAsync(plainPassword, salt, KEY_LENGTH, { N: n, r, p });
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

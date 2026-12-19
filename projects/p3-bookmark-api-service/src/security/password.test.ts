import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password.js";

describe("password security (scrypt 加盐慢哈希与恒定时间校验)", () => {
  it("相同明文密码两次哈希应生成不同密文，且均能通过校验", async () => {
    const hashA = await hashPassword("MyStrongPass@2026");
    const hashB = await hashPassword("MyStrongPass@2026");

    expect(hashA).not.toBe(hashB);
    expect(hashA.startsWith("scrypt$16384$8$1$")).toBe(true);
    expect(await verifyPassword("MyStrongPass@2026", hashA)).toBe(true);
    expect(await verifyPassword("MyStrongPass@2026", hashB)).toBe(true);
    expect(await verifyPassword("WrongPassword!123", hashA)).toBe(false);
  });

  it("损坏、截断、非 scrypt 格式或非法 N/r/p 参数的密文应安全返回 false 而不抛异常", async () => {
    const validHash = await hashPassword("MyStrongPass@2026");
    const [, , , , saltHex, hashHex] = validHash.split("$");
    expect(await verifyPassword("MyStrongPass@2026", "")).toBe(false);
    expect(await verifyPassword("MyStrongPass@2026", "md5$123456")).toBe(false);
    expect(await verifyPassword("MyStrongPass@2026", validHash.slice(0, -10))).toBe(false);
    expect(
      await verifyPassword("MyStrongPass@2026", "scrypt$16384$8$1$zzzz$abcd"),
    ).toBe(false);
    // 非 2 的幂 N=3、超范围 N、过大 r/p 均须在调用 scrypt 前被拦截，严禁抛 ERR_CRYPTO_SCRYPT_INVALID_PARAMETER
    expect(
      await verifyPassword("MyStrongPass@2026", `scrypt$3$8$1$${saltHex ?? ""}$${hashHex ?? ""}`),
    ).toBe(false);
    expect(
      await verifyPassword("MyStrongPass@2026", `scrypt$999999999$8$1$${saltHex ?? ""}$${hashHex ?? ""}`),
    ).toBe(false);
    expect(
      await verifyPassword("MyStrongPass@2026", `scrypt$16384$999$1$${saltHex ?? ""}$${hashHex ?? ""}`),
    ).toBe(false);
  });
});

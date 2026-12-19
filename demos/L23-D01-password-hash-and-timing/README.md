# 最小化独立 Demo：`L23-D01` — 无盐快速哈希危机 vs 随机盐 `scrypt` 与 `timingSafeEqual`

- **关联课程**：[L23 - 认证与安全基线：密码哈希、JWT 与 Refresh Token 机制](../../lessons/phase-03-backend-foundations/L23-auth-and-security-baseline/02-lesson.md)
- **包名**：`@ts-expert/demo-l23-d01-password-hash-and-timing`
- **单一教学目标**：剥离 HTTP 与数据库噪音，仅用 Node.js 原生 `node:crypto` 直观对比“无盐快速 SHA-256 撞库风险”与“随机 16 字节盐 + `scrypt` 慢哈希 + `timingSafeEqual` 恒定时间比较”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出如下结构的结果（注意：由于每次运行的 16 字节随机盐不同，实验 2 中的 `scrypt` 十六进制盐前缀每次运行都会变化，这正是加盐生效的直接证明）：

```text
=== [实验 1] 反面教材：无盐 SHA-256 导致同密码撞库 ===
Alice SHA-256: 03137a405b2b4d494b3a33a6...
Bob   SHA-256: 03137a405b2b4d494b3a33a6...
两人密文是否完全碰撞: true

=== [实验 2] 正面工程实践：随机盐 + scrypt 慢哈希 ===
Alice scrypt (前缀): scrypt$16384$8$1$4cd8b0bd919bee9d2de6fd83a...
Bob   scrypt (前缀): scrypt$16384$8$1$fc993d6d81158a4ed8094ee18...
相同密码哈希是否碰撞: false
单次 scrypt 计算是否刻意耗费毫秒级时间: true
正确密码验证结果: true
错误密码验证结果: false

=== [实验 3] 恒定时间比对的长度守卫 ===
长度被截断的伪造哈希验证结果 (安全返回 false 不崩溃): false
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组对照实验——实验 1 演示无盐 `SHA-256` 导致同密码密文完全碰撞；实验 2 演示随机盐 + `scrypt` 慢哈希的防撞库与校验流程；实验 3 验证 `timingSafeEqual` 前置长度守卫。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解密码哈希与恒定时间比对底层究竟在保护什么。

### 实验 1：故意把“随机盐”改成“固定写死盐”
1. **改动位置**：打开 `src/index.ts` 第 `38` 行
2. **临时修改**：将 `const salt = randomBytes(SALT_BYTES);` 改为 `const salt = Buffer.from("00112233445566778899aabbccddeeff", "hex");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run start`
4. **预期观察到的输出变化**：
   ```text
   Alice scrypt (前缀): scrypt$16384$8$1$00112233445566778899aabbc...
   Bob   scrypt (前缀): scrypt$16384$8$1$00112233445566778899aabbc...
   相同密码哈希是否碰撞: true
   ```
5. **背后原理**：如果所有用户共用同一个固定盐，相同密码的密文依然 100% 碰撞，攻击者只要针对这个固定盐算一次字典就能批量撞开所有使用弱口令的账号。盐必须每次独立随机生成。
6. **还原代码**：改回 `randomBytes(SALT_BYTES)`，重新运行 `start` 确认 `相同密码哈希是否碰撞: false`。

### 实验 2：删除 `timingSafeEqual` 前置长度守卫
1. **改动位置**：打开 `src/index.ts` 第 `74–76` 行
2. **临时修改**：注释掉 `if (derived.length !== expected.length) { return false; }`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run start`
4. **预期观察到的报错关键词**：
   ```text
   RangeError: Input buffers must have the same byte length
     code: 'ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH'
   ```
5. **背后原理**：`timingSafeEqual` 为了保证比较时间恒定，强制要求两个 `Buffer` 字节长度严格一致；一旦数据库中的哈希串被截断或格式异常，缺少前置长度守卫就会直接抛出未捕获异常导致登录接口 `500` 崩溃。
6. **还原代码**：恢复长度守卫，重新运行 `typecheck` 和 `start` 确认恢复正常。

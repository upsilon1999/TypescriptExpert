# 最小化独立 Demo：`L23-D02` — JWT 三段解剖、篡改拦截与 Refresh Token 轮换重放检测

- **关联课程**：[L23 - 认证与安全基线：密码哈希、JWT 与 Refresh Token 机制](../../lessons/phase-03-backend-foundations/L23-auth-and-security-baseline/02-lesson.md)
- **包名**：`@ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation`
- **单一教学目标**：剥离 HTTP 与数据库噪音，手工解剖 JWT 三段式结构（证明 Base64URL 透明可读而非加密）、演练 Payload 篡改与 `alg: "none"` 降级拦截，并演示 Refresh Token 轮换（Rotation）与盗用重放检测（Reuse Detection）。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 解剖 JWT 三段式：Base64URL 是编码而非加密 ===
Header  明文: {"alg":"HS256","typ":"JWT"}
Payload 明文: {"sub":"usr_alice","role":"user","iat":1760000000,"exp":1760000900}
Signature 长度: 43 字符
合法令牌验签结果: {
  ok: true,
  payload: { sub: 'usr_alice', role: 'user', iat: 1760000000, exp: 1760000900 }
}

=== [实验 2] 篡改攻击与 alg: none 降级拦截 ===
篡改 role=admin 后验签: { ok: false, reason: 'INVALID_SIGNATURE' }
伪造 alg=none 空签名验签: { ok: false, reason: 'UNSUPPORTED_ALG' }

=== [实验 3] Refresh Token 轮换与盗用重放检测 ===
正常轮换 RT1 -> RT2 成功: true
黑客重放已用旧 RT1 结果: { ok: false, reason: 'TOKEN_REUSE_DETECTED_FAMILY_REVOKED' }
整族吊销后 RT2 也被拦截: { ok: false, reason: 'TOKEN_REUSE_DETECTED_FAMILY_REVOKED' }
```

---

## 3. 代码结构说明

- `src/index.ts`：手写极简零依赖 HS256 JWT 签发/验签器与内存版 `RefreshTokenStore`，分 3 个实验依次展示 Base64URL 解码真相、篡改/`alg: "none"` 防御以及 Refresh Token 轮换与整族吊销。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手删掉安全防线并观察攻击立刻得逞，才能刻骨铭心记住“验签”与“整族吊销”为什么缺一不可。

### 实验 1：故意注释掉签名校验（只解码不验签）
1. **改动位置**：打开 `src/index.ts` 第 `47–51` 行
2. **临时修改**：注释掉 `expectedSig`、`actualSig` 与 `timingSafeEqual` 校验这 5 行代码
3. **执行命令**：`pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run start`
4. **预期观察到的输出变化**：
   ```text
   篡改 role=admin 后验签: {
     ok: true,
     payload: { sub: 'usr_alice', role: 'admin', iat: 1760000000, exp: 1760000900 }
   }
   ```
5. **背后原理**：如果后端只做 `decode` 而不做 `verify` 验签，任何普通用户都能把 JWT 中间段改成 `"role":"admin"` 瞬间提权成超级管理员！
6. **还原代码**：取消注释，重新运行 `start` 确认恢复 `{ ok: false, reason: 'INVALID_SIGNATURE' }`。

### 实验 2：删除重放检测时的整族吊销 `revokeFamily`
1. **改动位置**：打开 `src/index.ts` 第 `85` 行
2. **临时修改**：注释掉 `this.revokeFamily(rec.familyId);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run start`
4. **预期观察到的输出变化**：
   ```text
   整族吊销后 RT2 也被拦截: { ok: true, nextToken: '...' }
   ```
5. **背后原理**：当旧令牌 `RT1` 被再次提交时，说明“正主和黑客之中必有一方已盗取令牌并先换走了 `RT2`”；若不立刻吊销整个 `familyId` 家族，持有 `RT2` 的攻击者仍可无限续期潜伏。
6. **还原代码**：恢复 `this.revokeFamily(rec.familyId);`，重新运行 `typecheck` 与 `start` 确认全部恢复正常。

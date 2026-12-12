# 最小化独立 Demo：`L07-D01` — 类型收窄工具箱与自定义类型守卫实验室

- **关联课程**：[L07 - 可辨识联合与类型收窄：把非法状态消灭在编译期](../../lessons/phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)
- **包名**：`@ts-expert/demo-l07-d01-type-narrowing-and-guards`
- **单一教学目标**：剥离业务系统噪音，通过 4 组极简实验直观演示控制流分析如何结合 `typeof`、精确判空（对比真值收窄误杀 `0`）、`in`、`Array.isArray` 与自定义类型守卫（类型谓词 `x is T`）安全收窄联合类型和 `unknown`。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ===
错误真值判断传入 0 : 未设置折扣
精确判空传入 0     : 立减 ¥0.00
精确判空传入 null  : 未设置折扣
精确判空传入字符串 : 折扣码：VIP50

=== 实验 2：in 运算符按独有属性区分对象联合 ===
[邮件通道] 发送主题《月度账单已生成》到 dev@example.com
[短信通道] 发送模板 SMS_VERIFY_01 到 13800001234

=== 实验 3：Array.isArray 精准区分单值与数组 ===
typeof 数组的结果是 : object
单标签输入归一化   : typescript
多标签输入归一化   : react, nodejs

=== 实验 4：自定义类型守卫（x is T）把 unknown 验明正身 ===
 -> 合法优惠券 SAVE20（减免 ¥20.00）
 -> 合法优惠券 FREE0（减免 ¥0.00）
 -> 拦截非法数据：不符合 CouponPayload 结构
 -> 拦截非法数据：不符合 CouponPayload 结构
 -> 拦截非法数据：不符合 CouponPayload 结构
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 4 组独立对照实验（`typeof` 与精确判空 vs 真值误杀 `0`、`in` 运算符区分对象联合、`Array.isArray` 区分单值与数组、自定义类型谓词 `raw is CouponPayload` 校验 `unknown`）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 底层究竟在保护什么。

### 实验 1：把类型谓词 `raw is CouponPayload` 退化成普通 `boolean`
1. **改动位置**：打开 `src/index.ts` 第 `66` 行
2. **临时修改**：将 `function isCouponPayload(raw: unknown): raw is CouponPayload {` 改为 `function isCouponPayload(raw: unknown): boolean {`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(60,11): error TS6196: 'CouponPayload' is declared but never used.
   src/index.ts(85,21): error TS18046: 'candidate' is of type 'unknown'.
   src/index.ts(85,44): error TS18046: 'candidate' is of type 'unknown'.
   ```
5. **背后原理**：TypeScript 的控制流分析不会跨越普通函数的边界去猜你内部 `if` 写了什么。只有把返回值写成 `raw is CouponPayload`（类型谓词），编译器才会在 `if (isCouponPayload(candidate))` 成立后把外部变量 `candidate` 从 `unknown` 安全收窄为 `CouponPayload`。首行附带的 `TS6196` 是因为仓库开启了 `noUnusedLocals: true`，改成 `boolean` 后整个文件没人再引用 `CouponPayload`，编译器便顺带发出闲置提醒。
6. **还原代码**：改回原样，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：在 `in` 收窄之前直接访问对象联合的独有字段
1. **改动位置**：打开 `src/index.ts` 第 `41` 行函数 `formatNotice` 函数体首行（第 `42` 行注释之前）
2. **临时修改**：在第 `42` 行注释之前插入一行 `console.log(notice.phone);`（若插在注释下方、`if` 紧上方，报错行号会显示为第 `43` 行，原理完全相同）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(42,22): error TS2339: Property 'phone' does not exist on type 'UserNotice'.
     Property 'phone' does not exist on type 'EmailNotice'.
   ```
5. **背后原理**：`UserNotice` 是 `EmailNotice | SmsNotice` 的并集。在用 `"phone" in notice` 确认它属于短信通道之前，`notice` 可能是没有 `phone` 属性的邮件通知，编译器因此提前拦住潜在的 `undefined` 读取。
6. **还原代码**：删掉临时插入的 `console.log(notice.phone);`，再次运行 `typecheck` 确认恢复无报错。

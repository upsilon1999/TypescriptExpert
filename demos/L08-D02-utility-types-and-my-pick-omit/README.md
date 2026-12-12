# 最小化独立 Demo：`L08-D02` — 五大高频内置工具类型与手写 `MyPick` / `MyOmit`

- **关联课程**：[L08 - 泛型不是玄学：从“类型参数”到约束与常用工具类型](../../lessons/phase-01-ts-core/L08-generics-constraints-and-utility-types/02-lesson.md)
- **包名**：`@ts-expert/demo-l08-d02-utility-types-and-my-pick-omit`
- **单一教学目标**：用一份极简的 `UserAccount` 契约演示 `Partial`、`Pick`、`Omit`、`Record`、`ReturnType` 五大高频工具类型的真实用法，并手写简化版 `MyPick` 与强约束 `MyOmit`，同时验证 `Omit` 仅在编译期生效、运行时必须显式脱敏。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Partial / Pick / Omit 零复制派生业务契约 ===
  Partial 更新后邮箱：lin.new@example.com（原对象未变：lin@example.com）
  Pick 展示卡片：U-101 | lin_dev | member
  Omit 运行时脱敏校验：publicUser 是否含 passwordHash -> false

=== 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取 ===
  Record 角色中文标签：正式成员
  ReturnType 自动同步结果：lin_dev（正式成员） | lin.new@example.com

=== 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit ===
  MyPick 卡片：[U-101] lin_dev
  MyOmit 安全用户：lin_dev <lin.new@example.com>
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组顺序实验——① `Partial` 更新补丁、`Pick` 公开卡片、`Omit` 剔除密码哈希与运行时显式脱敏函数 `toPublicUser`；② `Record<UserRole, string>` 全覆盖字典与 `ReturnType<typeof buildUserSummary>`；③ 手写 3 行 `MyPick` 与强约束 `MyOmit`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解工具类型与泛型约束如何帮我们守住线上安全底线。

### 实验 1：在 `Record<UserRole, string>` 映射表中故意漏写一个角色
1. **改动位置**：打开 `src/index.ts` 第 `69` 行
2. **临时修改**：删除 `viewer: "只读成员",` 这一行
3. **执行命令**：`pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(66,7): error TS2741: Property 'viewer' is missing in type '{ admin: string; member: string; }' but required in type 'Record<UserRole, string>'.
   ```
5. **背后原理**：当 `Record<K, V>` 的键 `K` 是一个字面量联合（`UserRole = "admin" | "member" | "viewer"`）时，TS 要求对象必须写齐联合中的每一个键。未来新增角色时，所有 `Record<UserRole, ...>` 映射表都会在编译期立刻亮红灯提醒补齐。
6. **还原代码**：补回 `viewer: "只读成员",`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：在强约束 `MyOmit` 中故意把敏感字段名拼错
1. **改动位置**：打开 `src/index.ts` 第 `101` 行
2. **临时修改**：将 `type SafePublicUser = MyOmit<UserAccount, "passwordHash">;` 改为 `type SafePublicUser = MyOmit<UserAccount, "passwordHsh">;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(101,43): error TS2344: Type '"passwordHsh"' does not satisfy the constraint 'keyof UserAccount'.
   src/index.ts(107,7): error TS2741: Property 'passwordHash' is missing in type '{ id: string; username: string; email: string; role: UserRole; }' but required in type 'SafePublicUser'.
   ```
5. **背后原理**：因为我们给 `MyOmit<T, K extends keyof T>` 加上了 `K extends keyof T` 约束，所以键名一拼错就在第 `101` 行类型定义处瞬间触发 `TS2344`！作为对照，TypeScript 官方内置 `Omit` 的约束是宽松的 `keyof any`，如果你把第 `33` 行的 `Omit<UserAccount, "passwordHash">` 拼错成 `"passwordHsh"`，第 `33` 行**完全不会报错**，极其隐蔽。
6. **还原代码**：将 `"passwordHsh"` 改回 `"passwordHash"`，再次运行 `typecheck` 确认恢复无报错。

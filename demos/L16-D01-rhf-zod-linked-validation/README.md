# 最小化独立 Demo：`L16-D01` — 受控 vs React Hook Form 渲染对照与 Zod 联动校验

- **关联课程**：[L16 - 复杂表单工程：React Hook Form + Zod 强类型校验](../../lessons/phase-02-modern-frontend/L16-complex-forms-rhf-and-zod/02-lesson.md)
- **包名**：`@ts-expert/demo-l16-d01-rhf-zod-linked-validation`
- **单一教学目标**：剥离样式、路由与网络请求噪音，用 `jsdom` + React 19 确定性对比“传统受控 `useState` 表单每击键全量重渲染”与“React Hook Form 非受控 `register` 零多余重渲染”，并验证 `zodResolver` 单一真相源、`valueAsNumber` 数字边界、`.superRefine` 跨字段联动与无障碍属性绑定。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：连续击键 5 次的渲染增量对照（受控 useState vs 非受控 RHF） ===
受控表单击键期间新增渲染: 5 次（累计 6 次）
RHF 表单击键期间新增渲染: 0 次（累计 2 次，零多余重渲染）

=== 实验 2：单字段拦截 -> 跨字段 .superRefine 联动与无障碍绑定 ===
第 1 次拦截（单字段规则）-> err-nickname: 昵称至少 2 个字符 | err-goal: 每周目标必须填写有效数字
第 2 次拦截（跨字段联动）-> err-confirm: 两次输入的密码不一致
confirmPassword 无障碍绑定 -> aria-invalid=true, aria-describedby=err-confirm

=== 实验 3：修正输入后一次通过并输出强类型数据 ===
提交结果 -> {"nickname":"林晓","weeklyGoal":6,"password":"Secret123","confirmPassword":"Secret123"}
运行时类型核验 -> typeof weeklyGoal = "number"（由 valueAsNumber + Zod 守住）
```

---

## 3. 代码结构说明

- `src/setup-dom.ts`：在导入 `react-hook-form` 之前搭建 `jsdom` 浏览器全局环境（防止 RHF 模块加载期误判为非浏览器环境），并提供无非空断言 `!` 的 DOM 输入与查询工具。
- `src/index.tsx`：包含 `registerSchema`（单字段 + 数字整数 + `.superRefine` 密码一致）、`ControlledMiniForm`、`RhfZodRegisterForm` 及 3 段确定性对比实验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript / 运行时底层究竟在保护什么。

### 实验 1：故意拼错 `register(...)` 中的字段名（触发编译期路径拦截）
1. **改动位置**：打开 `src/index.tsx` 第 `63` 行
2. **临时修改**：将 `{...register("confirmPassword")}` 改为 `{...register("confirmPwd")}`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(63,182): error TS2345: Argument of type '"confirmPwd"' is not assignable to parameter of type '"nickname" | "weeklyGoal" | "password" | "confirmPassword"'.
   ```
5. **背后原理**：`useForm<RegisterFormValues>` 会通过 `Path<RegisterFormValues>` 将 `register` 接受的键名严格锁死在 Zod Schema（`z.infer`）推导出的字段白名单内。一旦拼错字段名，编译期立刻拦截，绝不会等到线上提交时才发现字段丢数据。
6. **还原代码**：改回 `"confirmPassword"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：删掉 `.superRefine(...)` 跨字段联动校验（观察不一致密码被放行）
1. **改动位置**：打开 `src/index.tsx` 第 `20–24` 行
2. **临时修改**：将第 `19` 行的 `})` 改为 `});`，并临时注释掉第 `20–24` 行的 `.superRefine(...)` 代码块
3. **执行命令**：`pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run start`
4. **预期观察到的输出变化**：
   ```text
   第 2 次拦截（跨字段联动）-> 
   confirmPassword 无障碍绑定 -> aria-invalid=false, aria-describedby=null
   ...
   提交结果 -> {"nickname":"林晓","weeklyGoal":6,"password":"Secret123","confirmPassword":"Other999"}
   ```
5. **背后原理**：单个字段校验（如 `password` 至少 6 位、`confirmPassword` 非空）各自都合法，但两个字段之间的业务不变量（必须相等）单字段规则根本管不到；一旦缺少 `.superRefine`，不一致的密码就会在第二次提交时直接溜进业务逻辑。
6. **还原代码**：取消注释恢复 `.superRefine(...)`，重新运行 `start` 确认恢复拦截。

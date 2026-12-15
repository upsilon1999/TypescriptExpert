# 最小化独立 Demo：`L16-D02` — `useFieldArray` 动态字段数组与 `key={field.id}` 防错位实验

- **关联课程**：[L16 - 复杂表单工程：React Hook Form + Zod 强类型校验](../../lessons/phase-02-modern-frontend/L16-complex-forms-rhf-and-zod/02-lesson.md)
- **包名**：`@ts-expert/demo-l16-d02-dynamic-field-array`
- **单一教学目标**：剥离无关业务字段，聚焦演示 `useFieldArray` 动态增删对象数组项时，错用 `key={index}` 引发的状态错位灾难 vs 正确使用 `key={field.id}` 的严丝合缝，以及基于 Zod `.superRefine` 的跨行去重校验。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：反例 key={index} — 删除第 0 行后，旧标签错贴在新行上！ ===
删第 0 行(07:30)后剩余 2 行 -> [入队标签#07:30 -> 输入框值="12:00"] | [入队标签#12:00 -> 输入框值="21:00"]

=== 实验 2：正解 key={field.id} — 删除第 0 行后严丝合缝 + 跨行查重校验 ===
删第 0 行(07:30)后剩余 2 行 -> [入队标签#12:00 -> 输入框值="12:00"] | [入队标签#21:00 -> 输入框值="21:00"]
填入重复 08:00 提交拦截 -> 时段 08:00 重复
修正为 20:30 后合法提交 -> {"reminders":[{"time":"08:00"},{"time":"20:30"}]}
```

---

## 3. 代码结构说明

- `src/setup-dom.ts`：在导入 `react-hook-form` 前初始化 `jsdom` 全局环境并提供 DOM 工具函数。
- `src/index.tsx`（共 114 行）：定义 `reminderListSchema`（`HH:MM` 格式 + 1~3 条限制 + `.superRefine` 查重）、带局部状态的 `ReminderRow` 及 `ReminderArrayForm`，分别以 `keyStrategy="index"` 和 `keyStrategy="fieldId"` 跑通同一组“新增→删第 0 行→重复提交→修正提交”流程。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript / 运行时底层究竟在保护什么。

### 实验 1：给 `append(...)` 传入拼错键名的对象（验证数组项强类型契约）
1. **改动位置**：打开 `src/index.tsx` 第 `72` 行
2. **临时修改**：将 `append({ time: "21:00" })` 改为 `append({ hour: "21:00" })`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(72,69): error TS2353: Object literal may only specify known properties, and 'hour' does not exist in type '{ time: string; } | { time: string; }[]'.
   ```
5. **背后原理**：`useFieldArray({ control, name: "reminders" })` 自动继承了 `useForm<ReminderFormValues>` 的数组元素类型 `{ time: string }`，任何拼错字段名或漏传必填字段的 `append` 都会在编译期当场拦截。
6. **还原代码**：改回 `append({ time: "21:00" })`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：删掉数组 `.superRefine(...)` 查重逻辑（观察重复时段被静默放行）
1. **改动位置**：打开 `src/index.tsx` 第 `14–23` 行
2. **临时修改**：在第 `14` 行 `.max(3, "最多设置 3 个提醒时段")` 末尾加上逗号 `,`，并临时注释掉第 `15–23` 行的 `.superRefine(...)` 查重代码块
3. **执行命令**：`pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run start`
4. **预期观察到的输出变化**：
   ```text
   填入重复 08:00 提交拦截 -> 
   修正为 20:30 后合法提交 -> {"reminders":[{"time":"08:00"},{"time":"08:00"}]}
   ```
5. **背后原理**：每行单独校验都符合 `HH:MM` 格式且总条数在 `1~3` 之间，但集合级不变量（不能出现两个相同的提醒时间）必须靠 `.superRefine` 配合 `Set` 遍历并在 `path: [idx, "time"]` 上精准标红重复行。
6. **还原代码**：删掉第 `14` 行末尾临时逗号并取消注释恢复 `.superRefine(...)`，重新运行 `start` 确认恢复拦截。

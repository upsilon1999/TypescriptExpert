# 最小化独立 Demo：`L33-D02` — 强类型表驱动有限状态机（FSM）

- **关联课程**：[L33 - 复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM）](../../lessons/phase-05-fullstack-monorepo/L33-lightweight-ddd-and-fsm/02-lesson.md)
- **包名**：`@ts-expert/demo-l33-d02-table-driven-fsm`
- **单一教学目标**：剥离数据库与业务实体噪音，专注演示 TypeScript 强类型转移表如何在编译期捕获漏配状态行、在运行期 `O(1)` 拒绝非法跳转与终态复活，并自动派生当前状态允许执行的动作清单。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run typecheck

# 2. 运行 3 条自动化单元测试
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：合法 6 态完整流转路径与自动派生可用动作 ===
[todo] (可执行: START_WORK, ARCHIVE) --START_WORK--> [in_progress]
[in_progress] (可执行: SUBMIT_REVIEW, BLOCK, ARCHIVE) --BLOCK--> [blocked]
[blocked] (可执行: UNBLOCK, ARCHIVE) --UNBLOCK--> [in_progress]
[in_progress] (可执行: SUBMIT_REVIEW, BLOCK, ARCHIVE) --SUBMIT_REVIEW--> [in_review]
[in_review] (可执行: COMPLETE, REQUEST_CHANGES, BLOCK) --COMPLETE--> [done]
[done] (可执行: REOPEN, ARCHIVE) --ARCHIVE--> [archived]

=== 实验 2：非法跳转、守卫拦截与终态锁定 ===
1) todo 直接 COMPLETE: {"ok":false,"errorCode":"ILLEGAL_TRANSITION","message":"状态 \"todo\" 不允许执行动作 \"COMPLETE\"（允许动作: START_WORK, ARCHIVE）","allowedActions":["START_WORK","ARCHIVE"]}
2) in_progress 漏填原因 BLOCK: {"ok":false,"errorCode":"GUARD_REJECTED","message":"执行 BLOCK 动作必须提供至少 2 个非空字符的阻塞原因","allowedActions":["SUBMIT_REVIEW","BLOCK","ARCHIVE"]}
3) archived 终态强行 REOPEN: {"ok":false,"errorCode":"ILLEGAL_TRANSITION","message":"状态 \"archived\" 不允许执行动作 \"REOPEN\"（允许动作: 无/终态已锁定）","allowedActions":[]}
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `TaskState`、`TaskAction`、强类型 `TRANSITION_TABLE`、`getAllowedActions()` 与 `transitionTaskState()` 纯函数引擎（101 行）。
- `src/index.test.ts`：3 条 Vitest 单元测试，覆盖 6 态主链路、非法跳转/终态锁定与 `BLOCK` 守卫条件。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1：新增一个状态却忘记登记转移表（编译期穷尽拦截）
1. **改动位置**：打开 `src/index.ts` 第 `4` 行：
   ```ts
   export type TaskState = "todo" | "in_progress" | "in_review" | "blocked" | "done" | "archived";
   ```
2. **临时修改**：在联合类型末尾追加 `| "cancelled"`，但不修改 `TRANSITION_TABLE`。
3. **执行命令**：`pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   error TS2741: Property 'cancelled' is missing in type '{ todo: ... }' but required in type 'Readonly<Record<TaskState, Readonly<Partial<Record<TaskAction, TaskState>>>>>'.
   ```
5. **背后原理**：外层 `Record<TaskState, ...>` 要求联合类型里的每一个状态都必须在转移表中拥有明确的一行配置，漏掉任何一个状态都会在编译期当场亮红灯。
6. **还原代码**：删掉 `| "cancelled"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：在运行期对初始工单直接派发 `COMPLETE`（运行期查表拦截）
1. **改动位置**：打开 `src/index.ts`，将 `runDemo()` 中 `steps` 数组第一项 `{ action: "START_WORK" }` 临时改为 `{ action: "COMPLETE" }`。
2. **执行命令**：`pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run start`
3. **预期观察到的报错关键词**：
   ```text
   流转失败: 状态 "todo" 不允许执行动作 "COMPLETE"（允许动作: START_WORK, ARCHIVE）
   ```
4. **背后原理**：状态机直接查表 `TRANSITION_TABLE["todo"]["COMPLETE"]` 得到 `undefined`，立刻拒绝流转并把合法动作白名单返回给调用方。
5. **还原代码**：改回 `{ action: "START_WORK" }`，再运行 `start` 与 `test` 确认全绿。

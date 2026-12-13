# 最小化独立 Demo：`L10-D01` — 事件循环三层顺序与 Promise 并发控制实验室

- **关联课程**：[L10 - 异步编程与运行时边界：Promise、`async/await` 与 Zod 校验](../../lessons/phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)
- **包名**：`@ts-expert/demo-l10-d01-event-loop-and-promise-concurrency`
- **单一教学目标**：剥离网络请求与文件读写噪音，用 100% 本地确定性实验亲眼验证“同步调用栈 → 微任务队列 → 宏任务队列”的执行顺序，以及串行 `await`（约 150ms）vs `Promise.all`（仅 80ms、乱序完成但保序返回、快速失败）vs `Promise.allSettled`（失败隔离）的行为差异。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：事件循环三层排队顺序（同步 → 微任务 → 宏任务） ===
  1. [同步] 调用栈开始执行
  2. [同步] 调用栈同步代码执行完毕（接下来清空微任务队列）
  3. [微任务] queueMicrotask 抢在 setTimeout(0) 之前执行
  4. [微任务] Promise.then 同样抢在 setTimeout(0) 之前执行
  5. [宏任务] setTimeout(..., 0) 等微任务全部清完才轮到

=== 实验 2：串行 await 瀑布流 vs Promise.all 并发执行 ===
  [模式 A：串行 await（3 项各 50ms，依次排队约 150ms）]
    -> [TS基础] 异步查询完成，得分：92
    -> [异步边界] 异步查询完成，得分：88
    -> [工程实战] 异步查询完成，得分：95
  串行总分：275 分（3 项任务严格排队，依次完成）
  [模式 B：Promise.all 并发（80ms / 50ms / 20ms 同时出发，总等待仅约 80ms）]
    -> [工程实战] 异步查询完成，得分：95
    -> [异步边界] 异步查询完成，得分：88
    -> [TS基础] 异步查询完成，得分：92
  解构保序验证：TS基础=92, 异步边界=88, 工程实战=95（虽倒序完成，返回数组仍按传入顺序排列）
  并发总分：275 分（仅等最慢一项 80ms，远快于串行 150ms）

=== 实验 3：单任务失败时 Promise.all vs Promise.allSettled ===
  [Promise.all 快速失败] 任一项出错即整体中止：账单汇总数据源响应超时（其余 2 项成功结果一并丢失）
  [Promise.allSettled 成功项] 用户档案加载成功
  [Promise.allSettled 失败项] 已隔离错误：账单汇总数据源响应超时
  [Promise.allSettled 成功项] 通知角标加载成功
  [汇总] 共 2 项成功、1 项失败，失败项未拖垮整批结果
```

---

## 3. 代码结构说明

- `src/index.ts`（116 行）：包含 3 组递进式异步实验：
  1. `runEventLoopOrderLab`：同步代码、`queueMicrotask`、`Promise.resolve().then` 与 `setTimeout(..., 0)` 的执行先后对照；
  2. `runConcurrencyLab`：3 个独立异步任务串行 `await` 瀑布流（`50+50+50=150ms`）vs `Promise.all` 并发出发（`80/50/20ms` 倒序完成但按传入顺序保序解构，总计仅约 `80ms`）；
  3. `runFailureIsolationLab`：第 2 项任务触发 `reject` 时，`Promise.all` 整体快速失败 vs `Promise.allSettled` 逐项隔离汇报对照。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 对 `Promise` 和 `async/await` 究竟在保护什么。

### 实验 1：故意漏写 `await`，把“取餐号牌”当真数字相加
1. **改动位置**：打开 `src/index.ts` 第 `56` 行
2. **临时修改**：将 `const scoreA = await fetchMockScore("TS基础", 92, 50);` 改为 `const scoreA = fetchMockScore("TS基础", 92, 50);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(59,23): error TS2365: Operator '+' cannot be applied to types 'Promise<number>' and 'number'.
   ```
5. **背后原理**：`fetchMockScore` 返回的是异步“取餐号牌” `Promise<number>`，而不是数字 `number`。漏写 `await` 时，如果是在纯 JS 里会把 `[object Promise]` 拼成字符串且不报错；TS 严格编译器在起飞前直接拦住这种错把号牌当数值的 Bug。
6. **还原代码**：把 `await` 加回第 `56` 行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：故意删掉函数头的 `async`，尝试在普通同步函数里写 `await`
1. **改动位置**：打开 `src/index.ts` 第 `52` 行
2. **临时修改**：将 `async function runConcurrencyLab(): Promise<void> {` 改为 `function runConcurrencyLab(): Promise<void> {`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(52,31): error TS2355: A function whose declared type is neither 'undefined', 'void', nor 'any' must return a value.
   src/index.ts(56,18): error TS1308: 'await' expressions are only allowed within async functions and at the top levels of modules.
   ```
5. **背后原理**：`await` 的底层是把函数剩余代码挂到微任务队列里等待恢复，绝不能卡死一个普通同步函数，因此语法上强制要求外层函数必须标记 `async`（或者位于 ESM 模块最顶层）；同时删掉 `async` 后函数不再自动包装返回值，也会一并触发 `TS2355`。
6. **还原代码**：把 `async ` 加回第 `52` 行，再次运行 `typecheck` 确认恢复全绿。

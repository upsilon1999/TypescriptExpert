# 最小化独立 Demo：`L36-D01` — `Idempotency-Key` 幂等防重发与 `ETag`/`If-Match` 乐观锁实验室

- **关联课程**：[L36 - 并发冲突、幂等性设计与实时协同（SSE）](../../lessons/phase-05-fullstack-monorepo/L36-concurrency-idempotency-and-sse/02-lesson.md)
- **包名**：`@ts-expert/demo-l36-d01-idempotency-and-optimistic-lock`
- **单一教学目标**：剥离 HTTP 框架与数据库噪音，用 ~120 行纯 TypeScript 同屏演示“弱网重试双倍建单 vs `Idempotency-Key` 精准重放/异参 `422`/在途 `409`”以及“无锁覆盖丢失更新 vs `ETag`/`If-Match` 乐观锁 `409` 冲突快照”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run typecheck

# 2. 运行 3 条 Vitest 单元测试
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：弱网重试 — 无幂等键 vs Idempotency-Key ===
[反例] 无幂等键重发 2 次 -> 创建了 2 张重复工单: TF-0001, TF-0002
[正解] 首次创建: TF-0003 (replayed=false)
[正解] 同键重放: TF-0003 (replayed=true, ID完全一致=true)
[防误用] 同键异参 -> HTTP 422 IDEMPOTENCY_PAYLOAD_MISMATCH

=== 实验 2：多人并发编辑 — 无锁覆盖 vs ETag/If-Match 乐观锁 ===
[Alice 提交] If-Match="v1" -> HTTP 200, 新状态=in_progress, 新 ETag="v2"
[Bob 并发提交] If-Match="v1" -> HTTP 409 VERSION_CONFLICT, 服务端最新状态=in_progress ("v2")
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `ConcurrencyLabService`（对比无幂等 `createTaskUnsafe` 与完整 `createTaskIdempotent`、对比无锁 `updateStatusUnsafe` 与 `updateStatusWithIfMatch` 乐观锁）及 `runDemo()` 演示入口。
- `src/index.test.ts`：3 条确定性 Vitest 单元测试，覆盖同键重放/异参 `422`、在途 `409`/多租户键隔离、`ETag`/`If-Match` 并发冲突。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解幂等校验与乐观锁究竟在保护什么。

### 实验 1：跳过请求载荷指纹校验（触发“张冠李戴”误重放）
1. **改动位置**：打开 `src/index.ts` 第 57–63 行
2. **临时修改**：注释掉 `if (existing.payloadHash !== payloadHash) { ... }` 分支
3. **执行命令**：`pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L36-D01 Idempotency-Key 与 ETag/If-Match 乐观锁实验 > 同键同参精准重放同一工单，同键异参返回 422 防止张冠李戴
   AssertionError: expected 201 to be 422 // Object.is equality
   ```
5. **背后原理**：如果不校验请求体指纹，客户端不小心复用了旧 `Idempotency-Key` 去提交一份完全不同的业务参数时，服务端会静默返回 `201` 并把旧工单塞回给用户，造成极难排查的“张冠李戴”故障。
6. **还原代码**：取消注释恢复原样，再次运行 `test` 确认 3 条全绿。

### 实验 2：关闭 `If-Match` 乐观锁校验（复现静默丢失更新）
1. **改动位置**：打开 `src/index.ts` 第 104–106 行
2. **临时修改**：注释掉 `if (current.etag !== ifMatch) { return { status: 409, code: "VERSION_CONFLICT", latest: current }; }`（并用 `void ifMatch;` 避免未用参数报错）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L36-D01 Idempotency-Key 与 ETag/If-Match 乐观锁实验 > 两人基于旧 ETag 并发修改时，后者触发 409 VERSION_CONFLICT 并获知最新快照
   AssertionError: expected 200 to be 409 // Object.is equality
   ```
5. **背后原理**：没有版本比对时，Bob 基于过期的 `"v1"` 提交直接返回 `200` 并把 Alice 刚保存的 `"v2"` 悄无声息覆盖掉（Lost Update）。
6. **还原代码**：恢复原样，再次运行 `test` 确认全绿。

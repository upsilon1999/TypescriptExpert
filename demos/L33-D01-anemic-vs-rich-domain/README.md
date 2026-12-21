# 最小化独立 Demo：`L33-D01` — 贫血模型脏状态 vs 充血领域实体与不变量守护

- **关联课程**：[L33 - 复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM）](../../lessons/phase-05-fullstack-monorepo/L33-lightweight-ddd-and-fsm/02-lesson.md)
- **包名**：`@ts-expert/demo-l33-d01-anemic-vs-rich-domain`
- **单一教学目标**：剥离 HTTP、数据库与 Monorepo 噪音，直观对比“贫血模型随意改字段制造精神分裂数据”与“充血领域实体通过私有状态 + 值对象 + 受控业务动词锁死不变量”的本质差异。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run typecheck

# 2. 运行 3 条自动化单元测试
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：贫血模型（直接改属性）制造“精神分裂”数据 ===
贫血模型脏状态: {"id":"TF-1001","title":"接入支付回调验签","status":"done","blockedReason":"等待运维配证书","completedAt":null,"version":1}

=== 实验 2：充血领域实体（不变量守护 + 受控业务方法） ===
拦截空白阻塞原因: 阻塞原因至少需要 2 个非空字符
阻塞态快照: {"id":"TF-1002","title":"接入支付回调验签","status":"blocked","blockedReason":"等待网关证书","completedAt":null,"version":3}
完工态快照: {"id":"TF-1002","title":"接入支付回调验签","status":"done","blockedReason":null,"completedAt":"2026-12-21T10:00:00.000Z","version":5}
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `AnemicTask` 贫血反例、`DomainInvariantError`、`NonEmptyReason` 值对象与 `RichTaskEntity` 充血领域实体（116 行精简实现）。
- `src/index.test.ts`：3 条 Vitest 单元测试，验证合法流转不变量、纯空格阻塞原因拦截与待办直接完工拦截。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1：尝试在外部直接篡改充血实体的 `status`
1. **改动位置**：打开 `src/index.ts`，在 `runDemo()` 中 `richTask.startWork();`（第 `105` 行）的下一行临时插入：
   ```ts
   richTask.status = "done";
   ```
2. **执行命令**：`pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run typecheck`
3. **预期观察到的报错关键词**：
   ```text
   error TS2540: Cannot assign to 'status' because it is a read-only property.
   ```
4. **背后原理**：`RichTaskEntity` 把底层状态 `_status` 声明为 `private`，对外只提供只读 `getter`，编译器在保存代码时就彻底堵死了“绕过业务方法偷偷改字段”的后门。
5. **还原代码**：删除临时插入的赋值行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：向 `richTask.block(...)` 传入纯空格测试值对象不变量
1. **改动位置**：把 `src/index.ts` 中 `richTask.block("等待网关证书");` 临时改成 `richTask.block("   ");`（不套 `try/catch`）。
2. **执行命令**：`pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run start`
3. **预期观察到的报错关键词**：
   ```text
   DomainInvariantError: 阻塞原因至少需要 2 个非空字符
   ```
4. **背后原理**：`NonEmptyReason.create(...)` 在状态变更前就拒绝非法值，保证实体永远不会落入“已阻塞却没有阻塞原因”的半残状态。
5. **还原代码**：改回 `richTask.block("等待网关证书");`，再运行 `start` 与 `test` 确认全绿。

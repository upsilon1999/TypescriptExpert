# 最小化独立 Demo：`L32-D01` — 共享契约包防漂移实验室

- **关联课程**：[L32 - pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包](../../lessons/phase-05-fullstack-monorepo/L32-pnpm-monorepo-and-shared-contracts/02-lesson.md)
- **包名**：`@ts-expert/demo-l32-d01-shared-contract-drift`
- **单一教学目标**：剥离 HTTP、数据库与 UI 噪音，直接对比“前后端手抄两份类型导致运行期白屏崩溃”与“共用 Zod 单一真相源（`z.infer`）把字段改名拦截在编译期 0.5 秒内”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run typecheck

# 2. 运行单元测试（3 条自动化断言）
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1（反例）：前后端各抄一份类型，后端改字段名后前端编译全绿但运行期崩溃 ===
后端实际返回 JSON: {"id":"TASK-101","title":"修复多租户导出超时","ownerName":"lin-wei","priority":"high"}
前端运行期直接崩溃: TypeError: Cannot read properties of undefined (reading 'toUpperCase')

=== 实验 2（正例）：共用 Zod 契约源（z.infer），前后端字段与类型强绑定 ===
共享契约出参: {"id":"TASK-101","title":"修复多租户导出超时","assigneeName":"lin-wei","priority":"high"}
前端安全渲染: [HIGH] 修复多租户导出超时 @LIN-WEI

=== 实验 3：运行时边界防御——共享 Schema 精准拦截漂移脏数据 ===
校验是否通过: false
拦截明细: assigneeName: Required | (root): Unrecognized key(s) in object: 'ownerName'
```

---

## 3. 代码结构说明

- `src/contracts.ts`：模拟 `packages/shared-contracts`，定义 `TaskSummarySchema` 与 `z.infer` 单一真相源。
- `src/api-producer.ts`：模拟后端出参（包含 Polyrepo 擅自改字段的反例与遵守契约的正例）。
- `src/web-consumer.ts`：模拟前端渲染（包含手抄过期接口反例与共享契约正例）。
- `src/index.ts`：依次运行 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化测试。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解共享契约包如何把线上事故提前消灭在编译期。

### 实验 1：在共享契约中改名字段，观察前后端编译期同时亮红灯
1. **改动位置**：打开 `src/contracts.ts` 第 `12` 行
2. **临时修改**：将 `assigneeName: z.string().min(1),` 改为 `ownerName: z.string().min(1),`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/api-producer.ts(24,5): error TS2353: Object literal may only specify known properties, and 'assigneeName' does not exist in type '{ id: string; title: string; ownerName: string; priority: "low" | "medium" | "high"; }'.
   src/web-consumer.ts(23,66): error TS2339: Property 'assigneeName' does not exist on type '{ id: string; title: string; ownerName: string; priority: "low" | "medium" | "high"; }'.
   ```
5. **背后原理**：当后端与前端共用同一份 `TaskSummary` 类型时，任何破坏性字段改动都会在本地 `tsc --noEmit` 阶段同时点名后端生产者和前端消费者（`TS2353` 与 `TS2339`），根本没有机会溜进生产环境导致白屏。
6. **还原代码**：改回 `assigneeName: z.string().min(1),`，再次运行 `typecheck` 确认恢复无报错。

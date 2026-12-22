# 最小化独立 Demo：`L42-D01` — 企业级 ADR 正反样例门禁与技术选型权衡矩阵

- **关联课程**：[L42 - 资深全栈架构师结业综合验收：技术选型、架构评审与系统演进思维](../../lessons/phase-06-quality-ops-and-ai-engineering/L42-architecture-review-adr-and-p6-acceptance/02-lesson.md)
- **包名**：`@ts-expert/demo-l42-d01-adr-and-tradeoff-matrix`
- **单一教学目标**：用零依赖可执行代码对照“拍脑袋反例 ADR”与“企业级标准 ADR”的自动化结构门禁，并演示带权重与硬性否决项（Kill Criteria）的技术选型矩阵。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run typecheck

# 2. 运行 Vitest 单元测试
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 企业级 ADR 正反样例自动化门禁对照 ===
[反例 ADR-BAD] 违规数=5: ADR_CONTEXT_TOO_SHORT, ADR_INSUFFICIENT_OPTIONS, ADR_MISSING_DECISION, ADR_MISSING_NEGATIVE_CONSEQUENCES, ADR_MISSING_REVIEW_TRIGGERS
[正例 ADR-001] 违规数=0: 通过全部架构决策门禁

=== [实验 2] 技术选型加权矩阵 + 硬性否决项 (Kill Criteria) ===
- 共享库共享表 + RLS | 加权分=8.8 | 状态=通过
- 单库多 Schema 隔离 | 加权分=6.8 | 状态=一票淘汰(opsSimplicity (5 < 6))
- 每租户独立物理库 | 加权分=6.8 | 状态=一票淘汰(opsSimplicity (3 < 6))
=> 最终推荐方案：共享库共享表 + RLS (8.8 分)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `auditAdrRecord()` 企业级 ADR 7 项必填结构审计器、`evaluateTradeoffMatrix()` 加权选型与硬性否决项评估器，以及 `BAD_ADR` / `GOOD_ADR` / `TENANCY_OPTIONS` 对照实验。
- `src/index.test.ts`：3 条 Vitest 单元测试，锁定正反 ADR 校验、隐瞒代价/`Superseded` 缺目标拦截与否决项一票淘汰行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手破坏 ADR 结构或触碰选型底线，直观感受架构门禁为何能防止“只报喜不报忧”和“唯总分论”决策事故。

### 实验 1：故意隐瞒架构方案的负面代价
1. **改动位置**：打开 `src/index.ts` 第 `86` 行
2. **临时修改**：将 `GOOD_ADR.consequences.negative` 的数组内容清空，改为 `negative: [],`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run start`
4. **预期观察到的输出关键词**：
   ```text
   [正例 ADR-001] 违规数=1: ADR_MISSING_NEGATIVE_CONSEQUENCES
   ```
5. **背后原理**：软件架构没有银弹。任何只写“优点”却回避“维护代价、边界限制与迁移风险”的方案都不是工程决策，而是盲目推销；自动化门禁强迫作者在落笔前先诚实盘点代价。
6. **还原代码**：改回原样，运行 `test` 确认 3 条测试全部恢复通过。

### 实验 2：触碰硬性否决项（Kill Criteria）底线
1. **改动位置**：打开 `src/index.ts` 第 `98` 行
2. **临时修改**：将 `shared-table-rls` 的 `tenantIsolation: 9` 改为 `tenantIsolation: 4`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run start`
4. **预期观察到的输出关键词**：
   ```text
   - 共享库共享表 + RLS | 加权分=7.05 | 状态=一票淘汰(tenantIsolation (4 < 7))
   => 最终推荐方案：无合格方案
   ```
5. **背后原理**：尽管 `shared-table-rls` 凭借运维和开发效率拿到了全场最高的 `7.05` 加权分，但租户隔离低于安全底线 `7`，被硬性否决项一票淘汰——安全、合规与预算红线绝不能被其他维度的平均分稀释掩盖。
6. **还原代码**：改回 `tenantIsolation: 9`，重新运行 `pnpm run verify:lesson -- L42` 确认全绿。

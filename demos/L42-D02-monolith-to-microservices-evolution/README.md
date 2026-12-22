# 最小化独立 Demo：`L42-D02` — 单体到微服务演进门槛与分布式运维税模拟器

- **关联课程**：[L42 - 资深全栈架构师结业综合验收：技术选型、架构评审与系统演进思维](../../lessons/phase-06-quality-ops-and-ai-engineering/L42-architecture-review-adr-and-p6-acceptance/02-lesson.md)
- **包名**：`@ts-expert/demo-l42-d02-monolith-to-microservices-evolution`
- **单一教学目标**：用四维量化演进模型（团队规模、专职运维人数、发布冲突率、热点流量倍率）对照“模块化单体渐进演进”与“5 人团队强上微服务的简历驱动开发反模式”，揭示分布式运维税与绞杀者模式的真实触发门槛。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run typecheck

# 2. 运行 Vitest 单元测试
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 理性渐进演进：初创期 vs 成长期 ===
- 阶段 A：5 人初创全栈团队 | 计划=modular-monolith | 推荐=modular-monolith | 跨模块耗时=0.1ms | 运维税=5% | 告警=无
- 阶段 B：16 人成长团队（报表导出流量 10x 峰值） | 计划=strangler-extract-subdomain | 推荐=strangler-extract-subdomain | 跨模块耗时=4.5ms | 运维税=14% | 告警=无

=== [实验 2] 简历驱动开发反例诊断：5 人团队强上微服务 ===
- 反例：5 人初创团队强上 8 个微服务（简历驱动开发）
  推荐=modular-monolith | 跨模块耗时=18ms | 分布式运维税=70%
  触发告警=PREMATURE_MICROSERVICES_TAX | 整改建议=立即叫停盲目微服务拆分，退回 pnpm Monorepo 模块化单体并补齐边界门禁
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `recommendArchitecture()` 演进门槛评估、`diagnoseEvolution()` 错配诊断与分布式运维税量化函数，以及初创/成长/反例三组团队画像。
- `src/index.test.ts`：3 条 Vitest 单元测试，覆盖初创模块化单体、过早微服务化告警、成长期绞杀者模式抽离与大团队大泥球发布冲突告警。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手把初创团队或成长团队的计划架构改成错配选项，观察量化指标与演进告警的变化。

### 实验 1：让 5 人初创团队强行上微服务
1. **改动位置**：打开 `src/index.ts` 第 `86` 行（`STARTUP_PROFILE` 内）
2. **临时修改**：将 `plannedArchitecture: "modular-monolith",` 改为 `plannedArchitecture: "microservices",`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run start`
4. **预期观察到的输出关键词**：
   ```text
   - 阶段 A：5 人初创全栈团队 | 计划=microservices | 推荐=modular-monolith | 跨模块耗时=18ms | 运维税=70% | 告警=PREMATURE_MICROSERVICES_TAX
   ```
5. **背后原理**：在人数不足 20 且缺少专职 SRE 时强拆微服务，进程内 `0.1ms` 的函数调用变成 `18ms` 跨网络调用，团队高达 `70%` 精力被多仓联调、链路排障与分布式事务吞噬。
6. **还原代码**：改回 `plannedArchitecture: "modular-monolith",`。

### 实验 2：让 16 人成长团队在热点 10x 流量下死守单体不抽离
1. **改动位置**：打开 `src/index.ts` 第 `92` 行（`GROWTH_PROFILE` 内）
2. **临时修改**：将 `plannedArchitecture: "strangler-extract-subdomain",` 改为 `plannedArchitecture: "modular-monolith",`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run start`
4. **预期观察到的输出关键词**：
   ```text
   - 阶段 B：16 人成长团队（报表导出流量 10x 峰值） | 计划=modular-monolith | 推荐=strangler-extract-subdomain | 跨模块耗时=0.1ms | 运维税=5% | 告警=EXTRACT_BOUNDED_CONTEXT
   ```
5. **背后原理**：当单个热点子域（如大报表导出）流量达到主业务 `10x` 时，继续绑在同一个进程里会让热点资源尖峰拖垮核心交易；此时也不需要推倒重写成全套微服务，只需用**绞杀者模式**把这一个限界上下文独立抽离扩容即可。
6. **还原代码**：改回 `plannedArchitecture: "strangler-extract-subdomain",`，重新运行 `pnpm run verify:lesson -- L42` 确认全绿。

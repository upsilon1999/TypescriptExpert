# 功能规格说明书（Spec）：多租户 SLA 超时预警规则引擎 (`SLA Alert Engine`)

> **文档状态**：`APPROVED` | **所属项目**：`projects/p6-ai-spec-ops-platform` | **对应课程**：`L41`
> **遵循宪法**：[../AGENTS.md](../AGENTS.md)

---

## 1. 业务背景与目标

在企业研发运维工作台中，不同租户对工单响应与完结的**服务等级协议（SLA）**要求不同（例如某租户要求 4 小时完结、提前 80% 预警）。本模块旨在为 `P6` 工作台新增确定性、多租户隔离的 SLA 超时预警规则引擎与 HTTP 接口。

## 2. 边界与权限契约（Scope & Security Boundaries）

1. **多租户强隔离**：每个租户（`acme-eng` / `beta-labs`）独立维护自己的 SLA 策略与告警历史；任何接口调用只能读取或修改 `actor.tenantSlug` 名下的数据，严禁信任请求体传入的 `tenantSlug`。
2. **RBAC 权限控制**：
   - `GET /api/v1/sla/alerts`：已登录的 `owner` / `member` / `viewer` 均可查看**当前租户**工单的 SLA 预警摘要；未登录返回 `401`。
   - `PUT /api/v1/sla/policy`：仅 `owner` 可修改当前租户的 SLA 策略；`member` 与 `viewer` 必须返回 `403 INSUFFICIENT_WORKSPACE_ROLE`。
3. **非功能底线**：
   - 告警历史缓冲区必须**有界**（默认上限 `200` 条），严禁无界增长引发内存泄漏（遵循 `AGENTS.md` 第 2 节）。
   - 严禁使用 `any`、`as unknown as` 或 `@ts-ignore`；所有外部策略入参必须经过 `Zod .strict()` 校验。

## 3. 数据契约（Zod Schema）

- `SlaPolicyInputSchema`（`.strict()`）：
  - `targetMinutes`: 整数，范围 `[5, 10080]`（5 分钟 ~ 7 天）
  - `warningRatio`: 有限浮点数，闭区间 `[0.1, 0.99]`（即 `>= 0.1` 且 `<= 0.99`）
- `SlaAlertLevel`: `"on_track" | "at_risk" | "breached" | "exempt"`

## 4. 核心判定规则（Deterministic Rules）

给定工单 `task`、当前时间 `nowMs` 与租户策略 `policy`：
1. **R1（终态豁免）**：若 `task.status === "done"` 或 `task.status === "archived"`，必须返回 `level: "exempt"`、`remainingMinutes: 0`（永不触发预警或超时）。
2. **R2（时间单调防抖）**：`elapsedMinutes = Math.max(0, Math.floor((nowMs - task.createdAtMs) / 60_000))`。
3. **R3（超时线闭区间 `>=`）**：若 `elapsedMinutes >= policy.targetMinutes`，返回 `level: "breached"`、`remainingMinutes: 0`。
4. **R4（预警线闭区间 `>=`）**：若 `elapsedMinutes >= policy.targetMinutes * policy.warningRatio`，返回 `level: "at_risk"`、`remainingMinutes: policy.targetMinutes - elapsedMinutes`。
5. **R5（正常跟踪）**：其余情况返回 `level: "on_track"`、`remainingMinutes: policy.targetMinutes - elapsedMinutes`。

## 5. 验收测试矩阵（Acceptance Matrix）

| 用例编号 | 场景描述 | 预期结果 |
| :---: | :--- | :--- |
| `SLA-AC-01` | 进行中工单已耗时 30 分钟，目标 120 分钟，预警比 0.75 | `on_track`，剩余 `90` 分钟 |
| `SLA-AC-02` | 进行中工单已耗时 90 分钟（恰好踩中 `120 * 0.75`） | `at_risk`，剩余 `30` 分钟 |
| `SLA-AC-03` | 待办工单已耗时 120 分钟（恰好踩中目标值） | `breached`，剩余 `0` 分钟 |
| `SLA-AC-04` | 已完成（`done`）或已归档（`archived`）工单耗时 999 分钟 | `exempt`，剩余 `0` 分钟 |
| `SLA-AC-05` | `beta-labs` 修改自身 SLA 策略不影响 `acme-eng` 策略 | 租户策略 100% 隔离 |
| `SLA-AC-06` | `member`/`viewer` 调用 `PUT /api/v1/sla/policy` | 返回 `403 INSUFFICIENT_WORKSPACE_ROLE` |
| `SLA-AC-07` | 连续记录超过缓冲上限的告警事件 | 历史条数恒定封顶 `maxHistoryEntries` |

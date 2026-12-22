# 最小化独立 Demo：`L39-D02` — 数据库连接池耗尽排查与前端 Core Web Vitals 诊断实验室

- **关联课程**：[L39 - 全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析](../../lessons/phase-06-quality-ops-and-ai-engineering/L39-fullstack-performance-troubleshooting/02-lesson.md)
- **包名**：`@ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals`
- **单一教学目标**：用零外部依赖的确定性模拟器，实证复现 PostgreSQL 连接池因漏写 `finally` 归还导致的 `POOL_EXHAUSTED` 故障与修复对照，以及前端 Core Web Vitals（LCP / INP / CLS）的量化评级与根因诊断。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run start

# 3. 运行 3 条自动化单元测试
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run test
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] PostgreSQL 连接池耗尽复现 vs try/finally 修复 ===
[反例·漏写 finally] 第 3 次请求失败 -> 数据库连接池耗尽：最大连接数 2 已全被占用，等待 40ms 超时
[反例·池状态] { max: 2, active: 2, idle: 0, waiting: 0 }
[正例·finally 必归还] 4 并发请求完成（成功 3 / 业务异常 1）
[正例·池状态] { max: 2, active: 0, idle: 2, waiting: 0 }

=== [实验 2] 前端 Core Web Vitals 诊断对照 ===
[优化前] 综合评级: poor | LCP=poor, INP=poor, CLS=poor
  - 诊断建议: LCP=4200ms 偏慢：检查首屏大图压缩、预加载与接口 TTFB
  - 诊断建议: INP=560ms 卡顿：排查主线程 >50ms Long Task 与大列表重渲染
  - 诊断建议: CLS=0.28 抖动：为图片/卡片/骨架屏补齐固定宽高或 aspect-ratio
[优化后] 综合评级: good | LCP=good, INP=good, CLS=good
```

---

## 3. 代码结构说明

- `src/index.ts`：
  - 第 3–112 行：`PoolExhaustedError`、`ConnectionPoolSimulator` 连接池状态机、`runQueryWithLeak`（反例）与 `runQuerySafely`（`try/finally` 正例）；
  - 第 114–161 行：`evaluateWebVitals` 前端 Core Web Vitals（LCP / INP / CLS）官方阈值评级与根因诊断器。
- `src/index.test.ts`：3 条 Vitest 确定性单元测试。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手破坏资源释放与布局稳定性，直观体验连接池耗尽与 CLS 恶化是如何被自动化检测拦截的。

### 实验 1：移除 `finally` 块，观察单次查询抛错如何永久偷走数据库连接
1. **改动位置**：打开 `src/index.ts` 第 `103–111` 行（`runQuerySafely` 函数内）
2. **临时修改**：删掉 `try { ... } finally { pool.release(connId); }`，把 `pool.release(connId);` 直接写在 `return` 之前
3. **执行命令**：`pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L39-D02 连接池耗尽排查与前端 Core Web Vitals 诊断实验 > 使用 try/finally 无条件归还连接时，即使有异常查询也不会耗尽连接池
   AssertionError: expected { max: 2, active: 1, idle: 1, …(1) } to deeply equal { max: 2, active: +0, idle: 2, …(1) }
   ```
5. **背后原理**：一旦查询因 SQL 约束或超时抛出异常，写在 `return` 前的 `pool.release()` 永远不会执行，导致 `active` 永久多占 1 条连接；在线上只要异常发生 `max` 次，整个服务就会彻底无连接可用。
6. **还原代码**：恢复 `try/finally` 结构，重新运行 `test` 确认恢复全绿。

### 实验 2：模拟首屏图片漏写尺寸占位，触发 CLS 布局偏移劣化
1. **改动位置**：打开 `src/index.test.ts` 第 `41` 行
2. **临时修改**：将 `const after = evaluateWebVitals({ lcpMs: 1450, inpMs: 85, cls: 0.02 });` 中的 `cls: 0.02` 改为 `cls: 0.28`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L39-D02 连接池耗尽排查与前端 Core Web Vitals 诊断实验 > Core Web Vitals 诊断器可准确识别优化前 Poor 与优化后 Good
   AssertionError: expected 'poor' to be 'good' // Object.is equality
   ```
5. **背后原理**：即便 LCP 和 INP 都已经达标，只要图片、异步横幅或骨架屏未预留宽高导致页面元素剧烈跳动（CLS > 0.25），整体 Core Web Vitals 仍会被一票否决为 `poor`。
6. **还原代码**：改回 `cls: 0.02`，重新运行 `test` 确认恢复全绿。

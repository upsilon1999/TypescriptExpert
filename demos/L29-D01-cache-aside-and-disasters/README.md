# 最小化独立 Demo：`L29-D01` — Cache-Aside 旁路缓存与穿透/击穿/雪崩防护实验室

- **关联课程**：[L29 - 性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列](../../lessons/phase-04-enterprise-nestjs/L29-redis-cache-and-bullmq-queues/02-lesson.md)
- **包名**：`@ts-expert/demo-l29-d01-cache-aside-and-disasters`
- **单一教学目标**：剥离外部 Redis 网络依赖，用带查询计数的模拟数据库直观量化演示 Cache-Aside 读写失效，以及缓存穿透（空值短 TTL）、缓存击穿（Singleflight 互斥合并）与缓存雪崩（TTL 随机抖动）三种故障的防护效果。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run typecheck

# 2. 运行确定性单元测试
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] Cache-Aside 读回填与写后删缓存 ===
第 1 次冷查库存: 10 | 第 2 次命中库存: 10 | 更新删缓存后库存: 8
统计 -> dbQueries=2, cacheHits=1, cacheMisses=2

=== [实验 2] 缓存穿透：无防护 vs 空值短 TTL 缓存 ===
无防护（穿透漏洞）: 查询不存在 SKU 10 次 -> dbQueries=10, cacheHits=0
已开启空值短 TTL 缓存: 查询不存在 SKU 10 次 -> dbQueries=1, cacheHits=9

=== [实验 3] 缓存击穿：10 并发查同一过期热点 SKU ===
无互斥合并（击穿踩踏）: 10 并发冷启动 -> dbQueries=10
已开启 Singleflight 合并: 10 并发冷启动 -> dbQueries=1

=== [实验 4] 缓存雪崩：固定 TTL vs TTL 随机抖动 ===
固定 TTL 到期时间戳: [70000, 70000, 70000, 70000, 70000]（全部挤在同一毫秒！）
随机抖动到期时间戳: [71800, 76750, 81700, 74650, 84100]（已分散在 15 秒窗口内）
```

---

## 3. 代码结构说明

- `src/cache-lab.ts`：包含 `MiniRedisCache`（TTL 过期、随机抖动、`NULL_SENTINEL` 空值缓存、Singleflight `inFlight` 合并）与带 `queryCount` 的 `MockDatabase`。
- `src/index.ts`：依次运行 4 组对照实验，量化对比有无防护的数据库压力差异。
- `src/cache-lab.test.ts`：3 条确定性 Vitest 单元测试，锁定 Cache-Aside、防穿透、防击穿行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1：更新数据库后忘记删除缓存（脏缓存）
1. **改动位置**：打开 `src/index.ts` 第 19 行
2. **临时修改**：注释掉 `cache.del(key);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run start`
4. **实测观察到的输出**：
   ```text
   === [实验 1] Cache-Aside 读回填与写后删缓存 ===
   第 1 次冷查库存: 10 | 第 2 次命中库存: 10 | 更新删缓存后库存: 10
   统计 -> dbQueries=1, cacheHits=2, cacheMisses=1
   ```
5. **背后原理**：数据库库存明明已经改成 `8`，但因为漏删旧缓存，客户端一直命中旧值 `10`，直到 TTL 到期前都会卖超或展示错误信息。
6. **还原代码**：取消注释 `cache.del(key);`，重新运行确认恢复为 `8`。

### 实验 2：关闭空值缓存与 Singleflight 互斥合并
- 实验 2 与实验 3 已在正常输出中并排打印了关闭开关后的对照结果：
  - 关闭空值缓存时，查询不存在键 10 次，`dbQueries` 从 `1` 暴涨至 `10`（穿透）；
  - 关闭 Singleflight 时，10 并发冷查同一热点键，`dbQueries` 从 `1` 暴涨至 `10`（击穿）。

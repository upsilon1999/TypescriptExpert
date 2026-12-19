# 最小化独立 Demo：`L24-D01` — OpenAPI 3.1 单一真相源与契约漂移检测实验室

- **关联课程**：[L24 - OpenAPI 契约文档与后端集成测试闭环（P3 验收）](../../lessons/phase-03-backend-foundations/L24-openapi-and-integration-testing/02-lesson.md)
- **包名**：`@ts-expert/demo-l24-d01-openapi-contract-and-drift`
- **单一教学目标**：剥离数据库、密码哈希与分页噪音，只证明两件事：① 以同一份 Zod Schema 作为单一真相源自动编译出 OpenAPI 3.1.0 文档；② 用自动化契约校验当场抓出“实现偷偷删字段/改类型”导致的契约漂移（Contract Drift）。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run typecheck

# 2. 运行本 Demo 查看 OpenAPI 3.1 自动生成与契约漂移对照输出
pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：从 Zod 单一真相源自动编译 OpenAPI 3.1 契约文档 ===
OpenAPI 版本: 3.1.0
安全方案: [ 'bearerAuth' ]
POST /notes 摘要: 创建一条笔记
自动生成的 requestBody Schema: {"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","minLength":1,"maxLength":80},"tags":{"type":"array","items":{"type":"string","minLength":1},"maxItems":5,"default":[]}},"required":["title"],"additionalProperties":false}}}}

=== 实验 2：自动化契约一致性检测（正常端点 vs 漂移端点） ===
[正常端点 POST /notes] 契约校验: PASS
[漂移端点 POST /notes-drifted] 契约校验: FAIL
  - 违规字段 id: Expected string, received number
  - 违规字段 createdAt: Required
```

---

## 3. 代码结构说明

- `src/index.ts`（124 行）：
  - 第 7–16 行：定义运行时校验与 OpenAPI 文档共享的 `createNoteBodySchema`、`noteResponseSchema`；
  - 第 18–39 行：定义 `RouteOpenApiMeta`、扩展 Fastify `FastifyContextConfig` 类型与 `zodToJsonSchema` 转换器；
  - 第 41–97 行：注册 `@fastify/swagger`（OpenAPI `3.1.0` + `bearerAuth` + `transform` 钩子）并挂载正常端点 `POST /notes` 与故意漂移的反例端点 `POST /notes-drifted`；
  - 第 99–121 行：调用 `await app.ready()` 后打印自动编译出的 OpenAPI 3.1 片段，并用 `noteResponseSchema.safeParse` 执行契约漂移对比检测。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手改动单一真相源与响应体，亲眼验证“文档自动同步”与“漂移自动红牌”两道防线。

### 实验 1：改动 Zod 单一真相源，验证 OpenAPI 3.1 自动同步且拦截旧调用
1. **改动位置**：打开 `src/index.ts` 第 7–10 行
2. **临时修改**：在 `createNoteBodySchema` 中新增一行必填字段 `priority: z.enum(["low", "high"]),`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run start`
4. **预期观察到的输出关键词**：
   ```text
   自动生成的 requestBody Schema: {"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","minLength":1,"maxLength":80},"priority":{"type":"string","enum":["low","high"]},"tags":{"type":"array","items":{"type":"string","minLength":1},"maxItems":5,"default":[]}},"required":["title","priority"],"additionalProperties":false}}}}
   [正常端点 POST /notes] 契约校验: FAIL
   ```
5. **背后原理**：我们没有手写或修改任何一行 OpenAPI JSON，只改了 Zod Schema，生成的 OpenAPI 文档立刻多了 `"priority":{"type":"string","enum":["low","high"]}` 并自动放进 `"required"`；同时未传 `priority` 的旧测试请求立刻在运行时失败，彻底杜绝文档与代码两张皮。
6. **还原代码**：删掉临时新增的 `priority` 行，重新运行 `start` 确认恢复 `PASS`。

### 实验 2：故意让正常端点漏返回 `createdAt`，验证契约门禁当场抓包
1. **改动位置**：打开 `src/index.ts` 第 84–89 行（删除第 88 行）
2. **临时修改**：删除 `POST /notes` 响应对象里的 `createdAt: "2026-12-19T00:00:00.000Z",`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run start`
4. **预期观察到的输出关键词**：
   ```text
   [正常端点 POST /notes] 契约校验: FAIL
   ```
5. **背后原理**：如果后端重构时不小心删掉了承诺返回给前端的字段，仅靠人工肉眼很难发现；在集成测试中用出参契约 Schema 对真实响应做断言，能在代码合并前 1 秒抓出破坏性变更。
6. **还原代码**：补回 `createdAt` 行，重新运行 `typecheck` 和 `start` 确认恢复全绿。

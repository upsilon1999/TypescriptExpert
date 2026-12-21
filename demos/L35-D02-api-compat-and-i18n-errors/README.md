# 最小化独立 Demo：`L35-D02` — API 向后兼容演进与多语言错误目录实验室

- **关联课程**：[L35 - 全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容](../../lessons/phase-05-fullstack-monorepo/L35-openapi-sdk-and-contract-evolution/02-lesson.md)
- **包名**：`@ts-expert/demo-l35-d02-api-compat-and-i18n-errors`
- **单一教学目标**：用零外部依赖的纯 TypeScript 演示 API 向后兼容静态比对器（Breaking vs Non-Breaking）、Expand-Contract 三步安全字段改名，以及统一错误码的多语言友好提示与未知错误码兜底。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run typecheck

# 2. 运行 Vitest 自动化测试（3 条用例）
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：API 契约演进门禁 — 破坏性变更（BREAKING）被瞬间拦截 ===
变更判定: BREAKING (2 处违例)
  - [REQUEST_REQUIRED_ADDED] 禁止新增必填入参 "departmentId"（应设为可选或提供默认值）
  - [RESPONSE_FIELD_REMOVED] 禁止一步删除响应字段 "assigneeName"（请走 Expand-Contract 并存迁移）

=== 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===
变更判定: COMPATIBLE
响应弃用通知头: Deprecation=true, Sunset=Wed, 31 Dec 2027 23:59:59 GMT

=== 实验 3：统一错误码多语言友好提示与未知错误码向前兼容兜底 ===
[zh-CN] 该工单已被同事修改，请刷新最新内容后重试。 (code=TEAMFLOW_VERSION_CONFLICT)
[en-US] This task was updated by a teammate. Refresh and try again. (code=TEAMFLOW_VERSION_CONFLICT)
[zh-CN] 服务暂时无法完成操作，请稍后重试或联系支持。 (code=TEAMFLOW_RATE_LIMIT_EXCEEDED)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `checkBackwardCompatibility` 契约兼容性静态比对器、`ERROR_I18N_CATALOG` 穷尽中英文错误字典、`formatErrorForUser` 向前兼容兜底函数，以及基线/破坏性变更/Expand-Contract 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 单元测试，验证破坏性变更拦截、Expand-Contract 兼容放行与中英文/未知错误码兜底。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手把多语言字典删漏一条或跳过 Expand-Contract 并存期，观察编译器与兼容性门禁如何联手护航。

### 实验 1：在英文错误字典中故意漏掉一个共享错误码
1. **改动位置**：打开 `src/index.ts` 第 `63` 行
2. **临时修改**：删除 `TEAMFLOW_VERSION_CONFLICT: "This task was updated by a teammate. Refresh and try again.",` 这一行
3. **执行命令**：`pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(60,3): error TS2741: Property 'TEAMFLOW_VERSION_CONFLICT' is missing in type '{ TEAMFLOW_VALIDATION_FAILED: string; TEAMFLOW_TASK_NOT_FOUND: string; }' but required in type 'Readonly<Record<KnownErrorCode, string>>'.
   ```
5. **背后原理**：`ERROR_I18N_CATALOG` 使用 `Record<SupportedLocale, Readonly<Record<KnownErrorCode, string>>>` 强制编译期穷尽覆盖，任何后端新增错误码只要漏翻任意一种语言，构建就会直接红灯。
6. **还原代码**：恢复第 `63` 行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：跳过 Expand-Contract 并存期，直接删除旧响应字段 `assigneeName`
1. **改动位置**：打开 `src/index.ts` 第 `94` 行
2. **临时修改**：删除 `assigneeName: { type: "string", required: true, deprecated: true },` 这一行
3. **执行命令**：`pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run start`
4. **预期观察到的输出变化**：
   ```text
   === 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===
   变更判定: BREAKING
   ```
5. **背后原理**：滚动发布期间旧版前端仍在读取 `assigneeName`，跳过并存期直接删除会立刻把在线用户打崩；兼容性门禁能在合并前自动把这类高危变更拦截为 `BREAKING`。
6. **还原代码**：恢复第 `94` 行，再次运行 `start` 与 `test` 确认恢复全绿。

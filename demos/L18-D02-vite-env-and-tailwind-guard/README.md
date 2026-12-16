# 最小化独立 Demo：`L18-D02` — Vite 环境变量边界与 Tailwind 静态扫描实验室

- **关联课程**：[L18 - 前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收）](../../lessons/phase-02-modern-frontend/L18-testing-library-styles-and-build/02-lesson.md)
- **包名**：`@ts-expert/demo-l18-d02-vite-env-and-tailwind-guard`
- **单一教学目标**：用零浏览器噪音的纯 TypeScript 实验室，直观证明 **Vite `VITE_` 环境变量白名单 + Zod 启动校验防线**、**Tailwind CSS 静态类名扫描陷阱（动态拼串丢样式 vs `Record` 静态映射）** 与 **生产分包首屏体积预算检查**。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run typecheck

# 2. 运行本 Demo 查看三组实验对照输出
pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Vite 环境变量安全边界与 Zod 启动校验 ===
合法配置解析结果: {"ok":true,"env":{"VITE_APP_TITLE":"HabitFlow 习惯追踪面板","VITE_API_BASE_URL":"https://api.habitflow.example/v1","VITE_DEFAULT_DELAY_MS":120},"strippedKeys":["DATABASE_URL","JWT_SECRET"]}
非法配置启动拦截: {"ok":false,"errors":["VITE_APP_TITLE: VITE_APP_TITLE 不能为空","VITE_API_BASE_URL: VITE_API_BASE_URL 必须是合法的 http/https 地址","VITE_DEFAULT_DELAY_MS: VITE_DEFAULT_DELAY_MS 必须是 0~5000 的整数毫秒"],"strippedKeys":[]}

=== 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 查表 ===
反例（动态拼串源码）可被 Tailwind 扫描生成的背景类: []
正例（Record 静态表）可被 Tailwind 扫描生成的背景类: ["bg-emerald-500","bg-amber-500","bg-slate-200"]

=== 实验 3：生产打包分包与首屏体积预算体检 ===
未拆包单主包 -> 首屏加载=235KB (预算<=180KB) | 懒加载=0KB | 判定=OVER_BUDGET
manualChunks + React.lazy 拆包 -> 首屏加载=134KB (预算<=180KB) | 懒加载=18KB | 判定=PASS
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组对照实验（实验 1：`VITE_` 前缀白名单过滤非公开密钥 + Zod 校验；实验 2：动态拼串 ``bg-${tone}-500`` 扫描丢失 vs `Record<BadgeTone, string>` 静态查表全命中；实验 3：单主包超预算 vs `manualChunks` + `React.lazy` 首屏瘦身达标）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解启动校验与静态映射表如何保护生产构建。

### 实验 1：故意把前端接口地址环境变量写错，观察 Zod 启动即拦截
1. **改动位置**：打开 `src/index.ts` 第 `53` 行
2. **临时修改**：将 `VITE_API_BASE_URL: "https://api.habitflow.example/v1",` 改为 `VITE_API_BASE_URL: "javascript:alert(1)",`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run start`
4. **预期观察到的输出关键词**：
   ```text
   合法配置解析结果: {"ok":false,"errors":["VITE_API_BASE_URL: VITE_API_BASE_URL 必须是合法的 http/https 地址"],"strippedKeys":["DATABASE_URL","JWT_SECRET"]}
   ```
5. **背后原理**：环境变量本质上是外部不可信字符串输入；通过启动期 Zod `.url()` 叠加 `http:`/`https:` 协议白名单校验，能把拼错的域名、缺失的 `VITE_` 字段或危险协议（如 `javascript:`）在应用启动第 0 秒就拦下，绝不拖到用户点按钮时才发错请求或引入 XSS 风险。
6. **还原代码**：改回 `"https://api.habitflow.example/v1"`，重跑 `start` 确认恢复 `"ok":true`。

### 实验 2：给徽章色调联合新增 `"danger"` 却漏改静态样式映射表
1. **改动位置**：打开 `src/index.ts` 第 `68` 行
2. **临时修改**：将 `type BadgeTone = "success" | "warning" | "neutral";` 改为 `type BadgeTone = "success" | "warning" | "neutral" | "danger";`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(70,7): error TS2741: Property 'danger' is missing in type '{ success: string; warning: string; neutral: string; }' but required in type 'Readonly<Record<BadgeTone, string>>'.
   ```
5. **背后原理**：使用 `Readonly<Record<BadgeTone, string>>` 静态映射表替代字符串动态拼接，一方面保证 Tailwind 静态扫描器能 100% 把完整类名编译进最终 CSS，另一方面让 TypeScript 在编译期替你盯住“新增状态却忘配样式”的低级疏漏。
6. **还原代码**：删回 `"danger"`，重跑 `typecheck` 确认恢复零报错。

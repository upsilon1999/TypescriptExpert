# 最小化独立 Demo：`L18-D01` — Testing Library 面向用户行为组件测试实验室

- **关联课程**：[L18 - 前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收）](../../lessons/phase-02-modern-frontend/L18-testing-library-styles-and-build/02-lesson.md)
- **包名**：`@ts-expert/demo-l18-d01-testing-library-user-behavior`
- **单一教学目标**：剥离路由、样式与复杂状态，仅用 1 个极简习惯打卡表单演练 **Testing Library 语义查询优先级（`getByRole` / `getByLabelText` / `queryByRole` / `findByRole`）+ `userEvent` 真实用户交互 + 异步 Mock 成败闭环（零 `sleep`）**。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run typecheck

# 2. 运行本 Demo 的 Testing Library 面向用户行为测试套件
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test

# 3. 查看查询优先级与三大家族速查输出
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run start
```

---

## 2. 预期输出

运行 `test` 时，你的终端应看到 3 条用例全部通过：

```text
 ✓ src/check-in-form.test.tsx (3 tests)

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

运行 `start` 时，你的终端应输出与下面完全一致的结果：

```text
=== L18-D01：Testing Library 查询优先级与三大家族速查 ===
查询优先级（从高到低）：getByRole > getByLabelText > getByText > getByTestId
- getBy* | 同步 | 找不到时：立即抛错 | 场景：断言元素此刻必在屏幕上
- queryBy* | 同步 | 找不到时：返回 null | 场景：配合 .not.toBeInTheDocument() 断言不存在
- findBy* | 异步 Promise | 找不到时：超时抛错 | 场景：等待异步请求完成后元素出现（取代 sleep）
提示：本 Demo 的 3 条完整用户行为组件测试位于 src/check-in-form.test.tsx，执行 test 脚本即可实测。
```

---

## 3. 代码结构说明

- `src/check-in-form.tsx`：约 80 行极简打卡表单组件，严格使用 `<label htmlFor>`、原生 `<button>`、`role="alert"` 与 `role="status"`，通过 `onSubmitCheckIn` 依赖注入异步接口。
- `src/check-in-form.test.tsx`：3 条面向真实用户行为的 Vitest + Testing Library + `userEvent` 自动化测试（空标题拦截、请求在途防重与异步成功回执、500 故障保留输入与重试恢复）。
- `src/index.ts`：命令行查询决策速查输出脚本。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，开启 `jsx: "react-jsx"` 并保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 Testing Library 究竟在守护什么。

### 实验 1：故意删掉 `<label>` 的 `htmlFor`，看面向用户测试如何当场抓出无障碍退化
1. **改动位置**：打开 `src/check-in-form.tsx` 第 `58` 行
2. **临时修改**：将 `<label htmlFor="habit-title-input">习惯名称</label>` 改为 `<label>习惯名称</label>`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test`
4. **预期观察到的报错关键词**：
   ```text
   TestingLibraryElementError: Found a label with the text of: 习惯名称, however no form control was found associated to that label. Make sure you're using the "for" attribute or "aria-labelledby" attribute correctly.
   ```
5. **背后原理**：如果测试用 `querySelector("#habit-title-input")` 找输入框，删掉 `htmlFor` 测试依然会假绿灯；而 `getByLabelText("习惯名称")` 模拟真实用户与屏幕阅读器的定位方式，顺手把无障碍连线断裂挡在了上线前。
6. **还原代码**：改回 `<label htmlFor="habit-title-input">习惯名称</label>`，重跑 `test` 确认恢复 3 条全绿。

### 实验 2：把异步查询 `await screen.findByRole` 错写成同步 `screen.getByRole`
1. **改动位置**：打开 `src/check-in-form.test.tsx` 第 `68` 行
2. **临时修改**：将 `expect(await screen.findByRole("status")).toHaveTextContent(` 改为 `expect(screen.getByRole("status")).toHaveTextContent(`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test`
4. **预期观察到的报错关键词**：
   ```text
   TestingLibraryElementError: Unable to find an accessible element with the role "status"
   ...
     button:
     Name "提交中...":
     <button disabled="" type="submit" />
   ```
5. **背后原理**：`deferred.resolve()` 刚触发时，React 异步 `try/finally` 状态更新还排在微任务队列中尚未提交到 DOM；同步 `getByRole` 立刻查找必然扑空并暴露此刻按钮仍停在“提交中...”。`await findByRole` 会自动轮询等待直到元素出现，彻底告别脆弱的 `sleep`。
6. **还原代码**：改回 `expect(await screen.findByRole("status")).toHaveTextContent(`，重跑 `test` 确认恢复全绿。

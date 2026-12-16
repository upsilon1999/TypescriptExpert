/**
 * L18-D01 命令行入口：输出 Testing Library 核心查询决策速查表。
 * 真实组件交互测试请运行 `pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test`。
 */
const QUERY_MATRIX = [
  { family: "getBy*", timing: "同步", missing: "立即抛错", usage: "断言元素此刻必在屏幕上" },
  { family: "queryBy*", timing: "同步", missing: "返回 null", usage: "配合 .not.toBeInTheDocument() 断言不存在" },
  { family: "findBy*", timing: "异步 Promise", missing: "超时抛错", usage: "等待异步请求完成后元素出现（取代 sleep）" },
] as const;

console.log("=== L18-D01：Testing Library 查询优先级与三大家族速查 ===");
console.log("查询优先级（从高到低）：getByRole > getByLabelText > getByText > getByTestId");
for (const row of QUERY_MATRIX) {
  console.log(`- ${row.family} | ${row.timing} | 找不到时：${row.missing} | 场景：${row.usage}`);
}
console.log("提示：本 Demo 的 3 条完整用户行为组件测试位于 src/check-in-form.test.tsx，执行 test 脚本即可实测。");

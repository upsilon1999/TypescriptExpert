# 最小化独立 Demo：`L17-D02` — TanStack Query 请求去重、乐观更新与失败自动回滚实验室

- **关联课程**：[L17 - 路由架构与服务端状态：React Router v7 + TanStack Query](../../lessons/phase-02-modern-frontend/L17-routing-and-server-state/02-lesson.md)
- **包名**：`@ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback`
- **单一教学目标**：基于零外网的确定性本地异步 Mock API，只用 116 行代码验证“双组件共享同一 `queryKey` 自动请求去重、点击打卡 0ms 乐观更新，以及后端模拟 500 失败时 `onError` 自动回滚旧快照防止幽灵成功”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：双组件订阅同一 queryKey（请求去重 + 共享缓存） ===
[挂载瞬间] 徽章=加载中... | 主面板=首次加载中... | 报错=无 | 后端真实连胜=4天
[加载完成] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=4天
累计发起 fetchHabitApi 次数: 1（2 个组件共享 1 次请求）

=== 实验 2：乐观更新成功路径（0ms 秒变 → 后端确认校准） ===
[点击后 5ms（接口仍在途）] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=无 | 后端真实连胜=4天
[后端确认并校准后] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=无 | 后端真实连胜=5天

=== 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===
[点击后 5ms（乐观预览）] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=5天
[后端抛 500 回滚后] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=错误提示: 500 模拟网络繁忙，保存失败 | 后端真实连胜=5天
```

---

## 3. 代码结构说明

- `src/index.tsx`（116 行）：
  - 第 1–12 行：初始化 `jsdom` 虚拟浏览器环境并加载 `@tanstack/react-query` v5；
  - 第 14–48 行：定义 `habitKeys` 查询键工厂与确定性延迟本地 Mock 后端（支持 `shouldFailNext` 精准注入 500 故障）；
  - 第 50–80 行：`HeaderBadge` 与 `HabitPanel` 双组件共享同一 `habitKeys.all`，`HabitPanel` 用 `useMutation` 实现标准三步乐观更新（`onMutate` 取消在途查询+保存快照+乐观改缓存、`onError` 失败回滚、`onSettled` `invalidateQueries` 最终校准）；
  - 第 82–116 行：依次跑完请求去重、乐观成功与 500 自动回滚 3 组对照实验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察结果，才能真正记住乐观更新和 Provider 护栏为什么缺一不可。

### 实验 1：注释掉 `onError` 回滚与 `onSettled` 刷新，亲眼目睹“幽灵打卡”撕裂惨案
1. **改动位置**：打开 `src/index.tsx` 第 `66–69` 行
2. **临时修改**：注释掉 `onError` 与 `onSettled` 两个回调：
   ```ts
   // onError: (_err, _vars, context) => {
   //   if (context?.previous !== undefined) queryClient.setQueryData(habitKeys.all, context.previous);
   // },
   // onSettled: () => void queryClient.invalidateQueries({ queryKey: habitKeys.all }),
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run start`
4. **预期观察到的异常输出关键词**：
   ```text
   === 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===
   [点击后 5ms（乐观预览）] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=5天
   [后端抛 500 回滚后] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=错误提示: 500 模拟网络繁忙，保存失败 | 后端真实连胜=5天
   ```
5. **背后原理**：后端明明已经抛错 `500` 拒绝保存（`后端真实连胜=5天`），但前端缓存却死死停留在乐观修改后的假值（`未完成 | 连胜: 4 天`），导致界面与数据库长期撕裂！没有 `onError` 回滚快照与 `onSettled` 对齐的乐观更新是高危数据一致性缺陷。
6. **还原代码**：取消第 `66–69` 行注释恢复原样，再次运行 `start` 确认回滚恢复正常。

### 实验 2：摘掉 `<QueryClientProvider>` 外壳，观察上下文哨兵拦截
1. **改动位置**：打开 `src/index.tsx` 第 `93` 行
2. **临时修改**：将 `act(() => root.render(<QueryClientProvider client={queryClient}><HeaderBadge /><HabitPanel /></QueryClientProvider>));` 改为 `act(() => root.render(<><HeaderBadge /><HabitPanel /></>));`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run start`
4. **预期观察到的报错关键词**：
   ```text
   Error: No QueryClient set, use QueryClientProvider to set one
   ```
5. **背后原理**：TanStack Query 底层依赖 React Context（`L15`）向整棵树分发统一的 `QueryClient` 缓存实例。只要忘记包裹 `QueryClientProvider`（尤其是在写组件单元测试时），任意 `useQuery`/`useMutation` 都会立刻被哨兵报错拦下。
6. **还原代码**：改回 `<QueryClientProvider client={queryClient}>...</QueryClientProvider>`，重新运行 `typecheck` 与 `start` 确认全绿。

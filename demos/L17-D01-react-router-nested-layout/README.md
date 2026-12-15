# 最小化独立 Demo：`L17-D01` — React Router v7 嵌套布局、动态参数与 404 兜底实验室

- **关联课程**：[L17 - 路由架构与服务端状态：React Router v7 + TanStack Query](../../lessons/phase-02-modern-frontend/L17-routing-and-server-state/02-lesson.md)
- **包名**：`@ts-expert/demo-l17-d01-react-router-nested-layout`
- **单一教学目标**：剥离网络请求与业务样式噪音，只用 120 行确定性代码证明“嵌套 Layout 通过 `<Outlet />` 切换子路由时外壳不重新挂载、`<NavLink>` 自动追踪高亮态、`useParams` 动态参数安全收窄以及通配 `*` 404 兜底”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text

=== 实验 1：初始命中根路由 /（共享 Layout 首次挂载） ===
当前路径: /
高亮导航: 今日看板
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 看板列表（共 2 项）：晨跑 30 分钟 / 精读 TS 文档

=== 实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活） ===
当前路径: /habits/h-1
高亮导航: 晨跑详情
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 习惯详情：晨跑 30 分钟（已连续 12 天）

=== 实验 3：访问不存在的 /habits/h-999（动态参数空态兜底） ===
当前路径: /habits/h-999
高亮导航: 无效详情
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 未找到编号为 h-999 的习惯 | 返回看板

=== 实验 4：访问未知路径 /unknown-page（通配路由 * 404 兜底） ===
当前路径: /unknown-page
高亮导航: 未知路径
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 404 页面走丢了 | 回到首页

=== 实验 5：点击编程式导航 useNavigate('/') 返回首页 ===
当前路径: /
高亮导航: 今日看板
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 看板列表（共 2 项）：晨跑 30 分钟 / 精读 TS 文档
```

---

## 3. 代码结构说明

- `src/index.tsx`（120 行）：
  - 第 1–12 行：搭建确定性 `jsdom` 虚拟浏览器环境并按需加载 `react-router` v7；
  - 第 14–44 行：定义 `HABITS` 内存清单与共享外壳 `AppLayout`（含 `layoutMountCount` 挂载计数、`<NavLink>` 高亮逻辑与 `<Outlet />` 子路由出口）；
  - 第 46–71 行：定义 `BoardPage`（索引页）、`HabitDetailPage`（动态参数 `:habitId` + 判空降级）与 `NotFoundPage`（`*` 404 兜底）；
  - 第 73–120 行：以 `MemoryRouter` 挂载嵌套路由树，依次模拟 5 次无刷新导航并打印快照。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错或异常，才能真正理解 React Router 嵌套路由与动态参数的运行边界。

### 实验 1：删掉父布局里的 `<Outlet />`，观察子页面“人间蒸发”
1. **改动位置**：打开 `src/index.tsx` 第 `40` 行
2. **临时修改**：将 `<Outlet />` 注释掉改为 `{/* <Outlet /> */}`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start`
4. **预期观察到的现象与报错关键词**：
   ```text
   === 实验 1：初始命中根路由 /（共享 Layout 首次挂载） ===
   当前路径: /
   高亮导航: 今日看板
   Layout 累计挂载次数: 1
   子路由内容 (<Outlet />): 
   ...
   Error: 未找到元素: [data-back]
   ```
5. **背后原理**：`<Outlet />` 是父级布局路由留给匹配子路由的渲染插槽。漏写 `<Outlet />` 时 TypeScript 不会报错、地址栏和导航栏也都照常工作，但所有子页面都会静默消失变成一片空白，后续依赖子页面按钮的交互也会直接找不到节点。
6. **还原代码**：取消第 `40` 行注释恢复 `<Outlet />`，再次运行 `typecheck` 和 `start` 确认恢复正常。

### 实验 2：把动态路由占位符 `:habitId` 错写成 `:id`，体会参数名错位陷阱
1. **改动位置**：打开 `src/index.tsx` 第 `101` 行
2. **临时修改**：将 `<Route path="habits/:habitId" element={<HabitDetailPage />} />` 改为 `<Route path="habits/:id" element={<HabitDetailPage />} />`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start`
4. **预期观察到的异常输出关键词**：
   ```text
   === 实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活） ===
   当前路径: /habits/h-1
   高亮导航: 晨跑详情
   Layout 累计挂载次数: 1
   子路由内容 (<Outlet />): 未找到编号为 (空) 的习惯 | 返回看板
   ```
5. **背后原理**：`useParams<{ habitId: string }>()` 的泛型仅提供编译期字段名提示，并不会校验路由表里 `path` 字符串是不是真叫 `:habitId`；一旦两处拼写不一致，运行时 `habitId` 就会变成 `undefined`。正因为组件对 `habitId === undefined` 做了严格收窄兜底，界面才没有直接崩溃白屏。
6. **还原代码**：将第 `101` 行改回 `path="habits/:habitId"`，再次运行 `start` 确认恢复正常。

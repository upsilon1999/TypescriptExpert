# Step 1 单课深度分析文档：`L15` - `企业级组件架构：泛型组件、组合模式与 Context 边界`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L15` / `lessons/phase-02-modern-frontend/L15-enterprise-component-architecture/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p2-habit-dashboard-web` |
| **前序依赖课程** | `L08`（泛型函数、泛型接口、`extends` 约束、`keyof` 与索引访问类型 `T[K]`）、`L12`（React 函数组件、强类型 `Props`、`ReactNode` 与 `children` 插槽、唯一 `key`）、`L13`（状态提升与回调上行、`Object.is` 引用比较、派生状态 vs 冗余状态）、`L14`（`useEffect` 副作用边界、`useCallback`、自定义 Hook 如 `useKeyboardShortcut`） |
| **本课明确不讲（Scope Out）** | 1. **复杂表单校验与动态字段数组**（React Hook Form + Zod）：留给 `L16` 专项攻克，本课只落地通用的 `Modal` 弹窗底座与强类型 `Select<T>` 原语，不提前塞入新建/编辑习惯表单；<br/>2. **前端多页路由与服务端请求缓存**（React Router v7 + TanStack Query）：留给 `L17` 展开，本课严禁把远程接口拉取硬塞进 `Context` 当异步缓存库；<br/>3. **Testing Library 高层组件测试与样式系统工程化**（`@testing-library/react` / MSW）：留给 `L18` 系统讲解，本课继续沿用 `L13`/`L14` 已建立的 `jsdom` + React 19 `createRoot` + `act` 确定性测试方式；<br/>4. **外部全局状态库（Zustand / Redux）与虚拟滚动/React Profiler 深度治理**：留给 `L37` 中大型前端工作台架构专题，本课只建立清晰的状态分层与 `Context` 性能边界直觉；<br/>5. **高阶组件（HOC）与类组件继承**：已属 React 历史过渡模式，本课只一笔点出为何“组合优于继承”，绝不展开过时写法。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能说出组件拆分的“黄金边界”并落地组合模式**：判断一个组件何时陷入“Props 布尔开关爆炸（上帝组件）”，并用 `children` 与命名插槽（如 `header`/`footer`）将弹窗、卡片改造成灵活的组合式 UI 原语；
2. **能从零编写强类型泛型组件**：独立实现类似 `DataTable<T>` 和 `Select<T extends string>` 的泛型 React 组件（零 `any`、零 `as` 裸转），解释 TSX 中泛型箭头函数为什么需要 `<T,>` 逗号防歧义，并根据编译器报错快速修复列字段与渲染函数不匹配问题；
3. **能正确使用 React Context 并避开全树重渲染陷阱**：区分何时该用 Props/组合、何时该用 Context，能手写“空值守卫自定义消费 Hook + 按频率拆包（State Context 与 Actions Context 分离）+ `useMemo` + `React.memo`”，并通过渲染计数器亲眼验证无关子组件零多余重渲染；
4. **能在实战项目 `P2` 中完成组件架构升级与回归验证**：抽离 `Card`、`Select<T>`、`Modal`、`DataTable<T>` 通用 UI 原语与 `DashboardPreferencesContext`，实现卡片/表格双视图、舒适/紧凑密度切换与习惯详情弹窗，并通过 `typecheck`、全部 Vitest 测试与 `vite build`。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：组件拆分粒度与组合模式<br/>告别 Props 爆炸，用 children 与命名插槽组合 UI 原语"]
  K2["核心点 2：强类型泛型组件设计<br/>DataTable&lt;T&gt; / Select&lt;T&gt; 与 ColumnDef&lt;T&gt; 零 any 契约"]
  K3["核心点 3：React Context 本质与安全消费<br/>解决深层 Prop Drilling，用自定义 Hook 守卫 Provider 缺失"]
  K4["核心点 4：Context 性能边界与拆包架构<br/>按更新频率拆包 + useMemo + React.memo 防全树无辜重渲染"]
  K5["核心点 5：P2 企业级组件重构落地<br/>抽离 UI 原语 + DashboardPreferencesContext 实战集成"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 组件拆分粒度、组合优于继承与插槽模式（`children` + 命名插槽 `header`/`footer`） | `L1 基础事实` → `L2 抽象模型` | 痛点反例（15 个布尔开关的 `SuperCard`）+ 乐高底板与模块类比 + 架构对比图 + P2 `Card`/`Modal` 落地 | 否（在正文通过短反例讲清并在 P2 实测落地） |
| 2 | 强类型泛型组件（`DataTable<T>`、`ColumnDef<T>`、Render Prop 渲染回调、TSX `<T,>` 语法歧义） | `L3 反直觉陷阱` | 活页账本模板类比 + Mermaid 类型流转图 + 独立 Demo + 2 组改错实验 | **是（`L15-D01`）** |
| 3 | React Context 基础（`createContext`、Provider、`useContext`、哨兵空值自定义消费 Hook）与 Prop Drilling 边界 | `L2 抽象模型` | 大楼中央广播/直达电梯 vs 逐层递纸条类比 + Mermaid 组件树传值对照图 | **是（并入 `L15-D02`）** |
| 4 | Context 全树重渲染陷阱与拆包优化（读写分离 / 按频拆包 + `useMemo` + `React.memo`） | `L3 反直觉陷阱` | 微信全员大群 vs 部门分群类比 + Mermaid 重渲染传播对比图 + 独立 Demo 渲染计数实证 + 2 组改错实验 | **是（`L15-D02`）** |
| 5 | `P2` UI 原语抽离（`Card`/`Select<T>`/`Modal`/`DataTable<T>`）与低频偏好 `Context` 边界集成 | `L2 抽象模型` | 文件分层拓扑图 + 渐进式代码解析 + Vitest 与 `vite build` 验收 | 否（实战项目集成） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把“组件复用”误解成“疯狂加 Props 布尔开关”（Props 爆炸陷阱）
- **错误直觉**：觉得组件越万能越好，往一个 `Card` 或 `Modal` 上不断塞 `showHeader`、`hasConfirmButton`、`confirmButtonColor`、`isFooterCentered`、`subtitleIcon` 等 15 个配置项，结果每次新增一个微小样式需求都要去改通用组件内部的一堆 `if/else`。
- **高频卡壳场景**：遇到需要在一个弹窗里放表单、在另一个弹窗里放进度条+双按钮时，发现原来的配置属性根本拼不出来，被迫复制粘贴一份 `ModalV2.tsx`。
- **生活化类比**：就像买餐盒——“配置地狱”是要求工厂生产 100 种固定菜品印在盒盖上的死板盒饭；而**组合模式（Composition）**是只给你一个干净保温的分格餐盒（`Card` / `Modal`），里头装红烧肉还是沙拉（`children`、`footer`），由点餐的父组件自由组合装进去。
- **类比边界提醒**：餐盒本身不管食材味道，但企业 UI 原语（如 `Modal`）并非完全空白壳子——它依然要统一封装**无障碍语义（`role="dialog"`、`aria-modal`）**、**键盘 `Esc` 关闭**、**遮罩层点击关闭**与**视觉间距规范**，这样调用方只需关心内容，不必每次重造轮子。

### 盲区 2：以为泛型只能在纯工具函数里写，一进 `.tsx` 就写错尖括号或退回 `any`
- **错误直觉**：看到要写一个“既能展示习惯列表、又能展示员工列表”的通用表格 `DataTable`，下意识把行数据类型写成 `rows: any[]` 或 `Record<string, string>`，或者在 `.tsx` 里写 `const DataTable = <T>(...)` 遭遇诡异语法报错后直接放弃泛型。
- **高频卡壳场景**：
  1. 在 `.tsx` 文件中写 `const Table = <T>(props: ...)` 时，编译器误把 `<T>` 当成 JSX 起始标签 `<T>`，抛出让人一头雾水的 `TS17008`（JSX 元素没有闭合标签）或语法错误；
  2. 想在列配置里既支持直接填字段名（如 `key: "title"`），又支持自定义单元格渲染（如 `render: (row: T) => ReactNode`），不知道如何让 `T` 自动流进 `render` 参数里，导致回调里 `row` 变成隐式 `any`。
- **生活化类比**：泛型组件就像**标准化快递面单打印机**：机器只管排版边框、行号和表头样式（结构骨架），但你把“生鲜订单模板”放进去它就只能填重量和冷链温度，把“图书订单模板”放进去它就只能填书名和 ISBN，填错栏位打印机当场报警拒打。
- **类比边界提醒**：打印机在运行期间能肉眼看到纸张上的字，而 TypeScript 泛型 `<T>` 在浏览器运行前已被彻底**类型擦除**；因此像原生 HTML `<select>` 的 `event.target.value` 在运行时永远只是普通 `string`，不能靠泛型魔法自动变窄，必须像 `L15` 的 `Select<T>` 一样用 `options.find(...)` 做运行时白名单比对来还原安全的 `T`！

### 盲区 3：把 `Context` 当成“防传 Props 偷懒神器”或“全局万金油数据库”
- **错误直觉**：刚学完 `createContext` 和 `useContext`，觉得“传两层 Props 好麻烦，干脆把页面里的 `habits`、`searchQuery`、弹窗状态、主题全塞进一个 `AppContext`，所有子组件随手 `useContext` 取用多爽！”
- **高频卡壳场景**：
  1. 在搜索框里每敲一个字母，整个页面几十个根本不关心搜索词的组件（顶栏、页脚、按钮、图表）全跟着一起疯狂重渲染，界面肉眼可见地卡顿；
  2. 忘记在测试文件或某条路由外层包 `<MyProvider>`，结果 `useContext` 默默返回了创建时填的空默认值 `undefined`，等到点击按钮时才在深处爆出难以定位的 `Cannot read properties of undefined`。
- **生活化类比**：把所有状态混塞进一个大 `Context`，就像把全公司 500 人拉进同一个“全员广播微信大群”——财务每次报销审批都 `@所有人`，结果保洁、前台、研发全都手机狂震；而**Context 拆包**就是按频率和职责建“公司公告群（低频主题/视图偏好）”“操作指令群（稳定不变的 dispatch/actions）”，至于“输入框搜索词”这种私密高频草稿，根本不该发到公司群里！
- **类比边界提醒**：微信分群后，群成员只要不进那个群就绝不收消息；但在 React 中，**即使拆了 Context，只要父组件自己重渲染，默认情况下它的所有普通子组件依然会跟着重渲染**！想真正跳过无关子组件重渲染，除了拆分 Context，还必须理解两条机制：① 利用 `children` 插槽（由更外层传入的元素引用未变）或用 **`React.memo`** 守住子组件入口；② 用 **`useMemo`** 稳住 Provider 传入的 `value` 对象引用，否则每次渲染 `{ theme, toggle }` 都是新对象（`Object.is` 判定不相等），照样触发全员刷新！

### 盲区 4：以为调用 `useContext` 时“只解构其中一个字段”就能免于重渲染
- **错误直觉**：写下 `const { theme } = useAppContext()` 后，以为 React 很聪明，知道我只解构了 `theme`、没用 `searchCount`，所以 `searchCount` 变了的时候不会重渲染我这个组件。
- **高频卡壳场景**：写完代码后觉得性能已经很好，实际加上渲染计数器一测，发现 `searchCount` 从 `0` 变 `1` 时，只读 `theme` 的 `ThemeBadge` 渲染次数也跟着 `+1`，完全懵圈。
- **生活化类比**：这就像你订阅了一整本每日综合报纸（一个大 Context 对象），哪怕你每天只看体育版（解构出 `theme`），只要娱乐版（`searchCount`）重印了一份新版报纸，邮递员依然得把整份新报纸重新塞进你家信箱、把你叫醒一次。
- **类比边界提醒**：某些第三方状态库（如后续可了解的 Zustand Selector）通过外部订阅选择器实现了“只按字段唤醒”，但原生 React `useContext` 只对整个 Context 的 `value` 做单次 `Object.is` 比较，**没有内建的字段级订阅**——所以原生 Context 防无效重渲染的正道就是**按职责/更新频率拆包**。

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。两个 Demo 均采用 `jsdom` + React 19 `createRoot` + `act`（沿用 `L13`/`L14` 已验证的零浏览器依赖确定性运行范式）。

### Demo 1：`demos/L15-D01-generic-data-table/`
- **包名**：`@ts-expert/demo-l15-d01-generic-data-table`
- **单一教学目标**：用一份零 `any` 的强类型泛型表格组件 `DataTable<T>` 同时渲染两种截然不同的业务数据（习惯汇总与员工花名册），直观展示 `ColumnDef<T>`、泛型类型实参自动推导与 Render Prop 自定义单元格的编译期保护力。
- **剥离的噪音与预计规模**：剥离路由、Tailwind 样式、本地存储与状态管理，仅保留 `ColumnDef<T>`、`DataTable<T>` 与 2 组最小样本数据渲染验证；核心源码 `src/index.tsx` 预计约 **105–118 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L15`
- **预期输出结构**：
  - `=== 实验 1：同一份 DataTable<T> 渲染“习惯追踪”数据（自动推导 T = HabitRow） ===`（打印表头与每一行真实 DOM 渲染文本，含自定义 `render` 徽章格式化）
  - `=== 实验 2：零改动复用同一份 DataTable<T> 渲染“员工花名册”（自动推导 T = EmployeeRow） ===`（打印表头与行内容，含空态 `emptyText` 兜底展示）
  - `=== 实验 3：空数据数组触发友好空状态插槽（不渲染空白残缺表格） ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（动作）**：在 `habitColumns` 中把某列自定义的 `render` 函数改成访问不存在的字段 `row.salary`（或把 `render` 返回值传错）；
    - **预期触发**：运行 `typecheck` 立即报 `TS2339`（`Property 'salary' does not exist on type 'HabitRow'`）；
    - **教学领悟**：切身体会泛型 `<T>` 如何从 `rows={habitRows}` 自动一路流进 `columns` 回调参数里，不靠 `any` 也能精准锁死每列字段。
  - **实验 2（动作）**：把传给 `DataTable` 的 `columns` 故意错配——把 `employeeColumns` 传给 `rows={habitRows}`；
    - **预期触发**：运行 `typecheck` 立即报 `TS2322`（`Type 'ColumnDef<EmployeeRow>' is not assignable to type 'ColumnDef<HabitRow>'`）；
    - **教学领悟**：明白泛型组件不仅能“复用骨架”，还能把“数据与列定义配套一致”的契约锁死在编译期，杜绝张冠李戴渲染出满屏 `undefined`。

### Demo 2：`demos/L15-D02-context-split-and-rerender/`
- **包名**：`@ts-expert/demo-l15-d02-context-split-and-rerender`
- **单一教学目标**：在同一套确定性渲染计数实验台里，正面对比“大杂烩 Monolithic Context”与“按职责/更新频率拆包（`ThemeContext` + `CountStateContext` + `CountActionsContext`）+ `useMemo` + `React.memo`”，用精确渲染次数证明 Context 性能边界与缺失 Provider 哨兵守卫。
- **剥离的噪音与预计规模**：剥离一切业务表单、CSS 与副作用，仅保留 3 个极简子组件（`ThemeBadge`、`CountDisplay`、`IncrementButton`）和渲染计数记录器；核心源码 `src/index.tsx` 预计约 **110–120 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L15`
- **预期输出结构**：
  - `=== 实验 1（反例）：大杂烩 Context — 只点 +1 时，只读 theme 的徽章与按钮也被无辜牵连重渲染 ===`（打印点击 +1 前后的精确渲染次数：`ThemeBadge 1 -> 2`，`CountDisplay 1 -> 2`，`IncrementButton 1 -> 2`）
  - `=== 实验 2（正解）：按职责拆包 + useMemo + React.memo — 点 +1 时，仅 CountDisplay 重渲染 ===`（打印点击 +1 前后的精确渲染次数：`ThemeBadge 1 -> 1`，`CountDisplay 1 -> 2`，`IncrementButton 1 -> 1`；切换主题时仅 `ThemeBadge 1 -> 2`，其余不动！）
  - `=== 实验 3：Provider 缺失哨兵护栏 — 在 Provider 外调用消费 Hook 立即抛出可读中文错误 ===`（捕获并打印明确错误消息）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（动作）**：把正解中 `SplitProvider` 里包裹 `ThemeContext` 的 `useMemo` 删掉，直接传内联对象字面量 `value={{ theme, toggleTheme }}`，然后再次运行 `start`；
    - **预期触发**：虽然 `typecheck` 通过，但点击 `+1` 后输出立刻变回 `ThemeBadge` 渲染次数 `1 -> 2`（优化彻底失效！）；
    - **教学领悟**：彻底击穿盲区 3——拆了 Context 还不算完，因为父 Provider 每次重渲染都会 `new` 一个新对象引用，必须用 `useMemo` 锁住引用稳定，`Object.is` 才会放行！
  - **实验 2（动作）**：在正解的 `ThemeContext` 创建语句中，把 `useTheme()` 自定义消费 Hook 里的 `if (ctx === null) throw ...` 守卫删掉，直接 `return useContext(ThemeContext)`；
    - **预期触发**：运行 `typecheck` 立即在调用 `theme.toUpperCase()` 或解构 `const { theme } = useTheme()` 处报 `TS2339`（`Property 'theme' does not exist on type 'ThemeContextValue | null'`）；
    - **教学领悟**：理解为什么企业级 Context 永远采用 `createContext<T | null>(null)` + 哨兵自定义 Hook 的成对范式：既不需要编造假默认函数，又能靠严格空值检查守住边界。

---

## 6. 实战项目增量规划（Phase 2 · `projects/p2-habit-dashboard-web`）

- **目标项目**：`projects/p2-habit-dashboard-web/`
- **架构演进边界**：
  - 本课正式在 `src/components/ui/` 下建立 **P2 通用 UI 原语层**，在 `src/context/` 下建立 **低频全局界面偏好 Context 边界**；
  - 明确**不改变** `L12`/`L13`/`L14` 已有 30 条测试所依赖的所有 DOM 选择器、文本契约与直接操作（例如 `[data-action="reset-storage"]` 仍立即重置本地存档，`[data-filter-category]`/`[data-action="toggle-check-in"]` 均 100% 向后兼容）；
  - 明确**不提前引入** `L16` 的 React Hook Form + Zod 创建/编辑表单，本课用 `Modal` 承载“习惯详情速览弹窗（支持在弹窗内直接打卡/暂停与 `Esc` 关闭）”，为 `L16` 的表单弹窗提前铺平底座。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/ui/Card.tsx` — 组合式通用卡片原语（`Card`、`CardHeader`、`CardBody`、`CardFooter`，支持 `children` 插槽、`padding` 紧凑/舒适密度与 `tone` 扩展），彻底消灭各业务组件手抄边框阴影样式。
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/ui/Select.tsx` — 强类型泛型 `Select<T extends string>` 选择器原语（接收 `options: readonly SelectOption<T>[]`、`value: T`、`onChange: (next: T) => void`；变更时用 `options.find(...)` 做运行时白名单比对还原强类型 `T`，**零 `as` 断言**）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/ui/Modal.tsx` — 组合式通用弹窗原语（`isOpen`/`onClose`/`title`/`children`/`footer`，带 `useId()` 生成唯一 `aria-labelledby`、`role="dialog"`、`aria-modal="true"`、遮罩点击关闭、`stopPropagation()` 防内部误关，并复用 `L14` `useKeyboardShortcut` 实现打开时按 `Escape` 关闭）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/ui/DataTable.tsx` — 强类型泛型 `DataTable<T>` 通用表格原语（`columns: readonly DataTableColumn<T>[]`、`rows: readonly T[]`、`getRowKey: (row: T) => string`、`emptyContent?: ReactNode`、`compact?: boolean`）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/context/DashboardPreferencesContext.tsx` — 体现 Context 拆包边界的实战模块：拆分 `DashboardPreferencesStateContext`（保存低频 `viewMode: "cards" | "table"` 与 `density: "comfortable" | "compact"`）与 `DashboardPreferencesActionsContext`（保存稳定 `setViewMode` / `setDensity` 回调），配严格哨兵守卫 Hook `useDashboardPreferencesState()` 与 `useDashboardPreferencesActions()`；严禁将高频 `searchQuery` 混入全局 Context。
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/SummaryCard.tsx` — 基于 `ui/Card` 重构统计卡片原语，支持可选 `footer` 插槽与紧凑密度，100% 兼容原有 Props。
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` — 基于 `ui/Card` 重构，支持紧凑密度展示与可选 `onInspect?: (habitId: string) => void`（“查看详情”按钮），完整保留原有交互契约。
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` — 新增可选 `disableEscapeShortcut?: boolean`（当 `Modal` 打开时暂停筛选栏 `Escape` 清空逻辑，防止关闭弹窗时误清空用户筛选条件！）。
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 更新阶段标识至 `L15`，新增可选 `actions?: ReactNode` 组合插槽（用于放置视图切换/密度偏好工具栏而不硬编码耦合）。
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` — 接入 `DashboardPreferencesProvider`，在顶栏与清单工具栏集成“卡片视图 / 表格视图”切换、泛型 `Select<LayoutDensity>` 密度选择器、泛型 `DataTable<HabitItem>` 表格视图，以及基于 `inspectedHabitId` 派生数据的 `Modal` 习惯详情弹窗。
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/ui/ui-primitives.test.tsx` — 专项覆盖 `Card`、`Select<T>`（含无效值忽略不裸转）、`Modal`（遮罩关闭、点击面板内部不关闭、`Esc` 关闭、无障碍属性）、`DataTable<T>`（多类型泛型复用与空态）单元测试。
  - `[新增]` `projects/p2-habit-dashboard-web/src/context/DashboardPreferencesContext.test.tsx` — 专项覆盖 Context 拆包（仅变状态时不重渲染只消费 Actions 的子组件）与 Provider 缺失哨兵抛错测试。
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — 完整保留 L12–L14 全部已有回归测试，新增 L15 集成测试套件（卡片/表格双视图切换与表内打卡同步、泛型 `Select` 密度切换、点击“查看详情”打开 `Modal` 并验证按 `Esc` 只关弹窗不误清筛选条件）。
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 更新目录说明与 L15 新增架构能力清单。
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L15`（两个 Demo 的结构、any 红线、typecheck、start 全部退出码 0）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck`（0 报错）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test`（全部测试套通过，预计 40+ 条测试全绿）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build`（Vite 生产构建成功输出 `dist/`）
  - `pnpm run verify:all`（全仓库所有 Demo 与 P1/P2 回归全绿）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 以下清单已对照当前 `docs/glossary.md`（累计 222 项，覆盖至 `L14`）逐条去重核查。

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 组件拆分粒度、上帝组件与 Props 爆炸（Component Granularity / God Component / Props Explosion） | 第 2 节 / 第 3.1 节 | 组件切分大小的尺度假称拆分粒度；把所有功能和几十个配置开关全塞进一个巨型组件里导致难以维护的现象称上帝组件与 Props 爆炸 |
| 组合模式、组合优于继承与插槽（Composition Pattern / Composition over Inheritance / Slot Composition / UI Primitive） | 第 3.1 节 | 通过把小组件像乐高积木一样经由 `children` 或命名 `ReactNode` 插槽拼装出复杂界面的方式称组合模式（优先于层层类继承）；剥离业务逻辑的可复用基础零件叫 UI 原语 |
| 泛型组件与 TSX 尖括号逗号防歧义（Generic Component / `<T,>` Trailing Comma in TSX） | 第 3.2 节 | 像泛型函数一样接收类型参数 `<T>` 以安全复用同一套界面骨架的 React 组件；在 `.tsx` 中写箭头泛型组件时需写成 `<T,>` 或 `<T extends ...>` 防止编译器误判为 JSX 标签 |
| 渲染属性模式与列定义契约（Render Prop / `ColumnDef<T>`） | 第 3.2 节 | 把“如何渲染某块局部界面”写成回调函数（如 `render: (row: T) => ReactNode`）经 Props 交给通用组件按需调用的模式；表格中描述每列标题与渲染规则的泛型蓝图常称列定义 |
| 属性逐层透传（Prop Drilling） | 第 3.3 节 | 外层数据为了送到最深层子组件，被迫穿过中间三四层完全用不到它的“传话筒”组件层层传递 Props 的繁琐现象 |
| React 上下文、`createContext`、`Provider` 与 `useContext`（React Context / `createContext` / Context Provider / `useContext`） | 第 3.3 节 | React 提供的跨层级直达数据通道：`createContext` 创建频道，外层通过 `<Ctx value={...}>`（或 `<Ctx.Provider>`）广播，任意深层子组件用 `useContext(Ctx)` 直接接收 |
| Context 拆包与读写分离（Context Splitting / State-Actions Separation） | 第 3.4 节 | 把变化频率不同的数据或“常变的状态 State”与“永不变化的动作函数 Actions”分别装进不同 Context，防止局部改动牵连无关组件重渲染的架构手法 |
| 记忆化值与组件记忆化（`useMemo` / `React.memo` / Referential Stability） | 第 3.4 节 | `useMemo` 在依赖未变时复用上次算出的对象引用（保持引用稳定性），`React.memo` 让纯展示子组件在 Props 浅比较未变时跳过重渲染 |
| 模态弹窗、遮罩层、事件冒泡阻断与唯一标识钩子（Modal / Backdrop / `event.stopPropagation()` / `useId` / `role="dialog"` / `aria-modal` / `aria-labelledby`） | 第 6 节 | 浮在主页面上方要求用户先处理的对话窗口称模态弹窗，背后半透明幕布称遮罩层；`stopPropagation` 阻止点击事件继续向上冒泡误关弹窗；`useId` 生成 SSR/多实例安全唯一 ID 供 `aria-labelledby` 关联标题 |
| 原生选择框与语义化表格标签（`<select>` / `<option>` / `HTMLSelectElement` / `<table>` / `<thead>` / `<tbody>` / `<tr>` / `<th>` / `<td>` / `scope="col"`） | 第 4 节 / 第 6 节 | 浏览器原生下拉选择菜单与选项元素，以及表达二维数据表结构（表头区、表身区、行、列头单元格、数据单元格与列作用域属性）的标准 HTML 语义标签 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid）**：
  1. `flowchart TD`（第 3.1 节）：对比“Props 配置爆炸的上帝卡片” vs “`Card` + `children`/命名插槽组合架构”结构图；
  2. `flowchart LR`（第 3.2 节）：展示泛型 `DataTable<T>` 中类型实参 `T` 如何从 `rows: readonly T[]` 自动推导并流向 `getRowKey(row: T)` 与 `columns[i].render(row: T)` 的静态类型流转图；
  3. `flowchart TD`（第 3.4 节）：左右对照“单一大杂烩 Context（改 `count` 牵连全树变红重渲染）” vs “拆包 `ThemeContext` + `CountStateContext` + `CountActionsContext`（改 `count` 仅目标叶节点重渲染）”的传播边界图。
- **高频报错 FAQ 预判（4 条）**：
  1. `.tsx` 中写箭头泛型组件 `const DataTable = <T>(...) => ...` 报 `TS17008`（JSX 标签未闭合）→ 原因与 `<T,>` 或 `export function DataTable<T>(...)` 修复法；
  2. 原生 `<select onChange={(e) => onChange(e.target.value)}>` 报 `TS2345`（`string` 不能赋给字面量联合 `T`）→ 为什么严禁写 `as T` 裸转，如何用 `options.find((opt) => opt.value === e.target.value)` 安全收窄；
  3. 在单元测试或新页面直接渲染使用了 `useDashboardPreferencesState()` 的组件抛出 `必须放在 DashboardPreferencesProvider 内部使用` → 根因解析与测试包装修复法；
  4. 拆了 Context 也加了 `React.memo`，为什么改状态时 `ThemeBadge` 依然跟着重渲染？→ 逐项排查 Provider `value` 漏写 `useMemo`、回调未稳定或传了内联对象 Props 三大元凶。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 判断 4 个业务状态（主题配色、搜索框输入文字、登录用户信息、表格某行展开态）哪些适合进 Context、哪些应留在局部/URL/服务端缓存；② 辨析“用了 `children` 插槽”和“包了 `React.memo`”各自如何阻断无辜重渲染。
  - 排错/读代码题（2 题）：① 找出一段泛型 `<List>` 组件里的 2 处错误（`.tsx` 泛型箭头函数缺少逗号 + 用 `as T` 强转 `<select>` 值漏掉运行时边界校验）并改写；② 找出一段 `AppContextProvider` 里导致全树重渲染的 3 处隐患（高频+低频混包 + `value` 未 `useMemo` + 缺失哨兵检查直接设伪造空默认值）并拆分重构。
  - 动手拓展题（1 题）：基于本课组合模式与泛型思想，设计一个强类型泛型标签页原语 `Tabs<T extends string>`（含 `items: readonly TabItem<T>[]`、`activeId: T`、`onChange: (next: T) => void` 与 `role="tablist"`/`role="tab"`/`aria-selected` 无障碍属性），并写出 Vitest 切换验证测试。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期：主控设计与审查）：
  - **绿灯做法**：先由学员自己画出“组件分层边界 + 哪些状态留局部、哪些低频进 Context + 泛型原语 Props 契约接口”，再让 AI 生成 Tailwind 样板与边界测试用例；用“AI 组件架构审查 4 连问 Prompt”排查 AI 写出的 Props 爆炸组件、隐式 `as T` 断言和巨型全能 Context；
  - **红灯禁令**：严禁直接对 AI 说“帮我写个通用表格和全局 Context”而不给类型契约（AI 极爱顺手塞 `Record<string, any>` 和把所有 state 塞进一个 `AppContext`）；严禁放任 AI 用 `event.target.value as T` 绕过编译器。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点（泛型组件、Context 拆包与性能边界）均规划了最小化独立 Demo 与共 4 组动手改错实验
- [x] 实战项目 P2 增量文件清单、兼容性约束与验收命令明确，未越界透支 L16/L17
- [x] 本文件仅做分析设计，未越权编写正文或源码

# `L15`：企业级组件架构：泛型组件、组合模式与 Context 边界

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L08 泛型与工具类型](../../phase-01-ts-core/L08-generics-constraints-and-utility-types/02-lesson.md) · [L12 React 第一性原理](../../phase-02-modern-frontend/L12-browser-and-react-first-principles/02-lesson.md) · [L13 状态心智模型](../../phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/02-lesson.md) · [L14 副作用与自定义 Hook](../../phase-02-modern-frontend/L14-effects-and-custom-hooks/02-lesson.md)
> **关联 Demo**：`demos/L15-D01-generic-data-table` · `demos/L15-D02-context-split-and-rerender` | **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 一眼识别并拆解陷入“Props 开关爆炸”的臃肿组件，用 **`children` 与命名插槽组合模式** 设计高复用的通用 UI 原语（`Card`、`Modal`）；
- [ ] 从零编写**零 `any`、零 `as` 强转**的强类型泛型 React 组件（`DataTable<T>` 与 `Select<T extends string>`），并能解释 TSX 箭头泛型为何需要 `<T,>` 逗号防歧义；
- [ ] 正确使用 React 19 `Context`（`createContext` + `<Ctx value={...}>` + `useContext` + 空值哨兵 Hook），并能通过**按职责/频率拆包 + `useMemo` + `React.memo`** 彻底阻断全树无辜重渲染；
- [ ] 在实战项目 `projects/p2-habit-dashboard-web` 中完成通用 UI 原语抽离与低频偏好 `Context` 接入，实现卡片/表格双视图、舒适/紧凑密度切换与习惯详情弹窗，并跑通全部类型检查、单元测试与生产构建。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认工具链与上一课（`L14`）的 `P2` 项目底座正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
```

预期结果：Node.js 版本 `>= v22.14.0`，pnpm 版本 `>= 10.0.0`，且 `p2-habit-dashboard-web` 类型检查 0 报错通过。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上完 `L14` 后，你的 `HabitFlow` 看板已经能实时打卡、筛选、本地自动存盘，甚至能按 `/` 和 `Esc` 盲操快捷键。此时产品经理兴冲冲走过来提了三个在企业日常里再普通不过的新需求：

1. “习惯一多，卡片占地方，咱们加一个**表格视图**，让用户能在卡片和表格之间切换吧！顺便再加个**紧凑/舒适显示密度**切换，以后订单页、统计页也要复用这套表格和卡片。”
2. “点每条习惯的‘详情’按钮，弹出一个**模态窗口**展示完整说明和快捷打卡，按 `Esc` 就能关掉；下周我们还要在弹窗里放新建习惯表单。”
3. “这个‘视图模式’和‘显示密度’在顶部工具栏改，但底下统计卡片、习惯卡片、表格全都要用到，你传一下吧！”

如果你只靠前几课学到的基础写法硬上，很快就会撞上中大型前端工程里的**三大经典泥潭**：
- **泥潭 1（Props 爆炸的上帝组件）**：为了复用卡片和弹窗，不断往里加 `showFooter`、`confirmText`、`confirmColor`、`hasBorder`、`titleIcon`……很快一个组件背着 18 个布尔配置项，牵一发动全身；
- **泥潭 2（表格复制粘贴或退回 `any`）**：写完 `HabitTable` 下周又要写 `EmployeeTable`，想合并成通用表格却不知道怎么给不同数据结构写类型，心一横写下 `rows: any[]`，类型安全瞬间归零；
- **泥潭 3（滥用全局 Context 导致全页卡顿）**：嫌逐层传 Props 麻烦，干脆把 `theme`、`density`、`habits`、`searchQuery` 全塞进一个巨型 `AppContext`——结果用户在搜索框里每敲一个字母，顶栏、统计卡片和十几个无关按钮全都跟着狂闪重渲染！

今天这节课，我们就用三把企业级架构利器——**组合模式**、**泛型组件**、**Context 性能边界与拆包**——一次性把这三大泥潭连根拔起。

---

## 3. 核心概念精讲

### 3.1 组件拆分粒度与组合模式：告别“Props 爆炸”

> **新术语解释**：
> - **组件拆分粒度 / 上帝组件 / Props 爆炸（Component Granularity / God Component / Props Explosion）**——一个组件该切多大才合适叫“拆分粒度”；把大量不相关逻辑和十几个配置开关硬塞进单个巨型组件里导致极难修改，就叫“上帝组件”与“Props 爆炸”。
> - **组合模式 / 组合优于继承 / 插槽组合 / UI 原语（Composition Pattern / Composition over Inheritance / Slot Composition / UI Primitive）**——不像传统面向对象那样靠“父类 → 子类 → 孙子类”层层继承，而是把剥离了具体业务的通用基础零件（如 `Card`、`Modal`，称为 **UI 原语**）留出 `children` 与命名 `ReactNode` 插槽（如 `header`/`footer`），像拼乐高一样由父组件按需拼装出千变万化的界面。

先看一个新手最容易写出来的“配置爆炸反例”——假设你想做一个既能放文字、又能放按钮、有时带警告条、有时带进度条的弹窗：

```tsx
// ❌ 反例：配置开关爆炸的“死板盒饭”弹窗
interface BadModalProps {
  readonly isOpen: boolean;
  readonly title: string;
  readonly description?: string;
  readonly showWarningBanner?: boolean;
  readonly warningText?: string;
  readonly primaryButtonText?: string;
  readonly primaryButtonDanger?: boolean;
  readonly onPrimaryClick?: () => void;
  readonly showSecondaryButton?: boolean;
  readonly secondaryButtonText?: string;
  readonly onSecondaryClick?: () => void;
}
```

如果明天产品说：“我要在弹窗底部放三个按钮，或者在中间放一张进度条卡片”，你就得继续往 `BadModalProps` 里塞第 12、13、14 个开关，最后谁也不敢删里面的一行 `if`。

现在换个思路，用**生活化类比**来理解**组合模式**：
- “Props 配置地狱”就像让盒饭工厂把所有菜品搭配写死在菜单上（“1 号套餐：宫保鸡丁+不要花生+加卤蛋+配紫菜汤”），只要顾客想换个菜，工厂就得重印整条产线；
- **组合模式**就像工厂只负责生产一个**保温性能一流、盒盖严实的分格餐盒（UI 原语）**——主格叫 `children`，小菜格叫 `footer`，里面究竟装什么菜，完全由点餐的调用方自己放进去！

```mermaid
flowchart TD
  subgraph BAD["反例：Props 爆炸的上帝组件"]
    BM["SuperModal<br/>15+ 布尔与文案开关"]
    BM --> B1["if showWarning 渲染警告"]
    BM --> B2["if primaryDanger 换红按钮"]
    BM --> B3["新需求来了只能继续加 if"]
  end

  subgraph GOOD["正解：组合式 UI 原语 + 插槽"]
    GM["Modal 原语<br/>只管遮罩 / Esc关闭 / 无障碍骨架"]
    GM --> S1["children 主内容插槽<br/>父组件自由塞入详情、表单或列表"]
    GM --> S2["footer 底部插槽 (ReactNode)<br/>父组件自由放 0 / 1 / 2 个按钮"]
  end
```

对比一下改造成组合模式后的 `ModalProps`，瞬间干净到只有 5 个核心属性：

```tsx
// ✅ 正解：用 children 与 footer 命名插槽解放无限组合能力
export interface ModalProps {
  readonly isOpen: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}
```

同样，如果一个组件被拆得**过碎**（例如把只用过一次的一行 `<p>日期</p>` 也单独建一个 `DateText.tsx` 文件），读代码时来回跳转十几个文件同样是灾难。企业里判断**组件拆分粒度**有 3 条接地气的标尺：
1. **看复用边界**：在 2 处及以上出现相同视觉容器或交互壳子（卡片、弹窗、表格、下拉框）→ 抽成不含业务逻辑的 **UI 原语**（放 `src/components/ui/`）；
2. **看职责单一**：组件超过 ~150 行、或同时管理完全不相关的两块交互时 → 按视觉/业务块拆出子组件；
3. **优先组合插槽**：当通用组件开始出现第 4 个“控制内部长相的布尔开关（`showXxx` / `hideYyy`）”时，立刻停手，改用 `children` 或命名 `ReactNode` 插槽！

> **类比边界提醒**：分格餐盒只管物理隔断，但企业级 React UI 原语（如 `Modal`）**绝不是只套一层空 `<div>` 的摆设**——它把所有重复且容易遗漏的**底层交互与无障碍规范**（如告诉读屏软件“这是模态对话窗”的 `role="dialog"` 与 `aria-modal="true"`、点击弹窗背后半透明背景幕布即**遮罩层**关闭、按 `Esc` 键关闭、唯一标题关联 ID，第 6 节源码拆解中会逐一详解）集中封装在一处，业务调用方既能自由组合内容，又不会每次都忘写无障碍或键盘关闭逻辑。

---

### 3.2 强类型泛型组件：一份骨架安全复用百种数据

> **新术语解释**：
> - **泛型组件与 TSX 尖括号逗号防歧义（Generic Component / `<T,>` Trailing Comma in TSX）**——就像我们在 `L08` 学过的泛型函数一样，把类型占位符 `<T>` 写到 React 函数组件上，让同一套界面骨架根据传入的数据自动锁定精确类型；在 `.tsx` 文件中，如果把泛型组件写成箭头函数 `const Comp = <T>(...)`，编译器会把 `<T>` 误认成 JSX 标签报错，必须写成 `<T,>`（加尾随逗号）或直接用标准 `function Comp<T>(...)` 声明。
> - **渲染属性模式与列定义契约（Render Prop / `ColumnDef<T>`）**——把“这一格到底怎么画成界面”写成回调函数（如 `renderCell: (row: T) => ReactNode`）当成属性交给通用组件调用，就叫渲染属性模式；在表格组件里，用来描述每一列“唯一标识、列标题、如何把一行 `T` 数据渲染成单元格”的泛型接口，常称为列定义契约 `ColumnDef<T>`。

在 `L08` 我们已经知道泛型是“带占位符的模具”。如果现在要写一个全公司通用的数据表格 `DataTable`，既要展示 `HabitRow`（有 `title`、`streakDays`），又要展示 `EmployeeRow`（有 `empNo`、`department`），怎么做到**零重复代码、又零 `any`**？

用**生活化类比**来想：泛型表格就像一台**标准化快递面单打印机**。机器自己只管画表格线、对齐表头、处理空列表提示（这是不变的骨架）；当你把“生鲜订单数据模板（`T = FreshOrder`）”塞进机器，每一栏打印规则 `renderCell(row)` 就自动只能读取重量和冷链温度；换塞“图书订单模板（`T = BookOrder`）”时，每一栏就自动只能读馆藏号和书名——如果你手滑把生鲜的打印模板错配给图书数据，打印机在开机前（编译期）就会直接响警报拒打！

看看类型参数 `T` 是如何在 `<DataTable>` 中自动流动的：

```mermaid
flowchart LR
  R["rows: readonly HabitRow[]<br/>传入具体业务数组"] --> INFER["TS 编译器自动绑定<br/>类型参数 T = HabitRow"]
  C["columns: readonly ColumnDef(HabitRow)[]<br/>列定义契约"] --> INFER
  INFER --> K["getRowKey(row: HabitRow) => string<br/>自动提示 id / title / streakDays"]
  INFER --> RC["col.renderCell(row: HabitRow) => ReactNode<br/>写错字段名立刻报 TS2339"]
```

写成 React + TypeScript 代码只有短短几行核心签名（注意：优先使用 `export function DataTable<T>(...)` 声明，天然避开 TSX 箭头函数 `<T>` 标签歧义！）：

```tsx
// 语义清晰、天然避开 TSX <T> 歧义的企业推荐类型契约（完整函数体见第 4.1 节 Demo 1）：
export interface ColumnDef<T> {
  readonly id: string;
  readonly header: string;
  readonly renderCell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly ColumnDef<T>[];
  readonly getRowKey: (row: T) => string;
}

// 用标准 function 声明泛型组件，调用方无需手写 <T>，TS 自动从 rows 与 columns 推导
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
}: DataTableProps<T>): ReactElement {
  return (
    <table>
      <tbody>
        {rows.map((row) => (
          <tr key={getRowKey(row)}>
            {columns.map((col) => (
              <td key={col.id}>{col.renderCell(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

如果你在团队代码中见到有人把泛型组件写成箭头函数，一定记住 TSX 的特殊语法规矩：

```tsx
// ❌ 在 .tsx 文件中报错 TS17008：编译器把 <T> 误判成没闭合的 JSX 起始标签 <T>
// const BadBox = <T>(props: { readonly value: T }) => <div>{String(props.value)}</div>;

// ✅ 写法 1（有 extends 约束时不会歧义）
const SafeSelect = <T extends string>(props: { readonly value: T }) => <span>{props.value}</span>;

// ✅ 写法 2（无约束的箭头泛型在 .tsx 里加一个尾随逗号 <T,> 即可消除歧义）
const SafeBox = <T,>(props: { readonly value: T }) => <div>{String(props.value)}</div>;
```

> **类比边界提醒**：真实快递打印机在运行期间能肉眼扫描纸面文字，但 TypeScript 泛型 `<T>` 在编译成 JavaScript 运行到浏览器前会被**100% 类型擦除**！因此遇到像浏览器原生下拉选择菜单 **`<select>`**（第 6 节 `Select<T>` 源码中会完整拆解）的 `event.target.value` 这种**浏览器运行时永远只给宽泛 `string`** 的边界输入时，绝不能偷懒写 `onChange(event.target.value as T)` 欺骗编译器——正确做法是在泛型 `Select<T extends string>` 内部用 `options.find((opt) => opt.value === event.target.value)` 做一次**运行时白名单比对**，匹配到了再把强类型 `matched.value`（类型天然就是 `T`！）传给 `onChange`，既零 `as` 断言又能挡住被篡改的非法选项值！

---

### 3.3 React Context 本质与安全消费：解决深层 Prop Drilling

> **新术语解释**：
> - **属性逐层透传（Prop Drilling）**——顶层组件有一份数据（如当前界面主题或显示密度），只有第 4 层的某个子按钮需要它，但为了送过去，中间第 2 层、第 3 层完全用不到这份数据的组件被迫都要在 Props 里收下再往下转交，像一串“传话筒”。
> - **React 上下文 / `createContext` / `Provider` / `useContext`（React Context / `createContext` / Context Provider / `useContext`）**——React 内置的“跨层级直达通道”：先用 `createContext` 建一个频道，在需要共享数据的子树外层用 `<MyContext value={...}>`（React 19 简化新语法；老版本或旧代码中常见等价写法 `<MyContext.Provider value={...}>`）作为广播站（Provider）往频道里放数据，子树里任意深度的组件调用 `useContext(MyContext)` 就能跳过中间所有层直接读取。

用**生活化类比**来建立直觉：
- **正常 Props 传递**像在办公室里相邻工位递文件（传 1–2 层最清晰直观，一眼能看出数据从哪来）；
- **Prop Drilling** 像为了把一封信从 1 楼送到 5 楼，硬要 2 楼、3 楼、4 楼素不相干的同事每人转手签收一遍；
- **React Context** 就像大楼的**直达电梯 / 内部广播频道**：1 楼发进频道，5 楼直接接，中间 2、3、4 楼完全不用操心。

不过，写企业级 TypeScript Context 有一个极关键的安全习惯——**永远用 `null` 作默认哨兵值，再配一个自定义消费 Hook 拦截缺失 Provider 的错误**：

```tsx
interface ThemeContextValue {
  readonly theme: "light" | "dark";
  readonly toggleTheme: () => void;
}

// 1. 默认值设为 null：绝不编造“空壳假函数 () => {}”蒙混过关
const ThemeContext = createContext<ThemeContextValue | null>(null);

// 2. 封装自定义消费 Hook：在 Provider 外部误用时立刻抛可读中文错，同时把类型安全收窄为非空 ThemeContextValue
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx === null) {
    throw new Error("useTheme 必须在 ThemeProvider 内部使用");
  }
  return ctx;
}
```

为什么要多写这 4 行 `if (ctx === null) throw ...`？设想你在写单元测试或者新建一个页面时，忘了在最外层包 `<ThemeProvider>`：
- 如果当初图省事写了假默认值 `{ theme: "light", toggleTheme: () => {} }`，页面不会报错，但用户点“切换主题”按钮毫无反应，你排查半小时都不知道为什么点不动；
- 用了 `null` 哨兵 + 自定义消费 Hook，运行第一毫秒就会大声报错 `useTheme 必须在 ThemeProvider 内部使用`，一秒定位根因！

> **类比边界提醒**：直达电梯听起来很爽，但**并不是每一层传 Props 都要改用 Context**！如果你只是父传子、或者隔 1 层传 Props，直接传 Props（或者用第 3.1 节的 `children` 组合把子组件提前在顶层拼好插进去）永远比建一个 Context 更透明、更易独立复用组件。只有真正属于“某片子树大范围共享的低频全局偏好或环境信息”（如主题、语言、布局密度、当前登录态）才该进 Context。

---

### 3.4 Context 性能边界与拆包架构：拒绝“全员大群轰炸”

> **新术语解释**：
> - **Context 拆包与读写分离（Context Splitting / State-Actions Separation）**——把不同更新频率的数据（例如低频 `theme` 与高频 `count`）拆进各自独立的 Context，并把“会变的状态（State）”和“引用永恒不变的操作函数（Actions / Dispatch）”拆成两个 Context，让只发指令不读状态的按钮组件彻底免疫重渲染。
> - **记忆化值 / 组件记忆化 / 引用稳定性 / 浅比较（`useMemo` / `React.memo` / Referential Stability / Shallow Comparison）**——`useMemo(() => obj, [deps])` 在依赖没变时直接返回上一次缓存的同一个堆对象引用（维持**引用稳定性**）；`React.memo(Comp)` 给纯展示子组件装上一道安检门，父组件重渲染时对子组件的每个 Props 逐项做 `Object.is` **浅比较**，如果都没变就直接复用旧画面、跳过重跑子组件函数。

这是弱基础学员（甚至不少工作两年的开发者）最容易踩中的 **Context 隐形性能陷阱**：

假设你把 `theme`（很少变）、`count`（经常变）和 `increment`（永不变）全塞进了同一个 `AppContext` 对象里。然后在子组件里这样写：

```tsx
function ThemeBadge() {
  const { theme } = useAppContext(); // 误以为“我只解构了 theme，count 变了不会连累我”
  return <span>{theme}</span>;
}
```

**残酷的真相是：只要 `count` 从 `0` 变成 `1`，`ThemeBadge` 依然会被迫重渲染！**

为什么？用**生活化类比**一秒打通：
- 把所有数据混塞进一个大 `AppContext`，就像把全公司拉进同一个**“全员综合大群”**（或者订阅同一份**每日综合报纸**）。哪怕你每天只关心体育版（`theme`），只要娱乐版（`count`）改了一个字重新印刷发版，整个新对象 `{ theme, count, increment }` 的堆内存门牌号就换了新地址，React 用 `Object.is(旧value, 新value)` 一比发现不相等，就会把订阅了这个频道的**每一个组件**全都叫醒重渲染一次！

看看拆包前后的重渲染传播范围对比图：

```mermaid
flowchart TD
  subgraph BAD["反例：单一大杂烩 Context (改 count 触发)"]
    MP["MonolithicProvider<br/>value = theme + count + increment"]
    MP -- "新对象引用 -> 全员唤醒" --> B1["BadThemeBadge<br/>(无辜重渲染!)"]
    MP -- "新对象引用 -> 全员唤醒" --> B2["BadCountDisplay<br/>(需要重渲染)"]
    MP -- "新对象引用 -> 全员唤醒" --> B3["BadIncrementBtn<br/>(无辜重渲染!)"]
  end

  subgraph GOOD["正解：按频拆包 + useMemo + React.memo (改 count 触发)"]
    SP["SplitProvider"]
    SP --> TCTX["ThemeContext (useMemo 引用未变)"]
    SP --> ACTX["CountActionsContext (useCallback 引用未变)"]
    SP --> SCTX["CountStateContext (0 -> 1 仅此变化)"]
    TCTX -- "Object.is 相等 + memo 跳过" --> G1["GoodThemeBadge<br/>(0 多余渲染)"]
    ACTX -- "Object.is 相等 + memo 跳过" --> G3["GoodIncrementBtn<br/>(0 多余渲染)"]
    SCTX -- "仅唤醒订阅者" --> G2["GoodCountDisplay<br/>(精准重渲染)"]
  end
```

要让上图右侧的“零多余重渲染”真正生效，记住这套 **企业级 Context 防卡顿三件套**：
1. **按更新频率与读写拆包**：低频外观偏好（`Theme` / `Density`）与高频业务状态分频道；常变 `State` 与永不变的 `Actions` 分频道；
2. **`useMemo` / `useCallback` 锁住 Provider 引用稳定性**：不要直接把内联对象 `value={{ theme, toggleTheme }}` 裸写进 JSX，否则每次 Provider 重渲染都会 `new` 一个新对象让拆包功亏一篑；
3. **配合 `children` 插槽或 `React.memo` 守住子组件入口**：当子组件是由外层通过 `<SplitProvider>{children}</SplitProvider>` 传进来时，`children` 本身的 ReactElement 引用在 `SplitProvider` 内部状态更新时并未改变，React 天然就能跳过无关子树；若子组件直接写在 Provider 内部，则需配合 `React.memo` 拦截来自父级的连带重渲染。

最后送你一张企业前端团队常用的 **“状态该放哪一层？”架构决策速查表**：

| 状态类型 | 典型例子 | 推荐归属位置 | 为什么？ |
| :--- | :--- | :--- | :--- |
| **局部瞬时 UI 状态** | 弹窗开关、输入框草稿、悬浮提示 | 组件内部 `useState` | 影响范围极小，放全局徒增噪音与重渲染 |
| **临近兄弟共享业务状态** | 习惯清单、筛选条件（`P2` 的 `boardState`） | 共同父组件 `useReducer` + Props / 组合 | 数据流一目了然，搜索框高频输入不惊动无关区域 |
| **跨多层低频全局偏好** | 主题深浅色、语言、视图模式、布局密度 | **拆包后的 React Context**（如本课 `DashboardPreferencesContext`） | 变更频率极低、影响面广，Context 最省心干净 |
| **服务端异步远程数据** | 接口返回的列表、详情、分页缓存 | 专用异步状态库（`L17` 的 **TanStack Query**） | 涉及缓存失效、重试、竞态与乐观更新，绝不能手搓塞进 Context |

> **类比边界提醒**：并不是说任何代码都要提前到处套满 `React.memo` 和 `useMemo`！过早给渲染只需 0.05 毫秒的极简小组件乱套 `memo`，反而增加浅比较开销和代码心智负担。**优先把高频状态隔离在局部组件、按职责拆好 Context 边界**，对 Context 的 `value` 对象加上 `useMemo` 是性价比最高的默认好习惯；`React.memo` 则重点用在消费稳定 Context 或渲染成本较高的子树入口处。

---

## 4. 最小化独立 Demo 演练

> 为了剥离业务和样式干扰，我们准备了 2 个基于 `jsdom` + React 19 `createRoot`/`act` 的 100% 确定性独立 Demo。请先亲手跑通、逐段读懂，再做完全部 4 组“动手改错实验”。

### 4.1 Demo 1：强类型泛型表格组件 `DataTable<T>`

- **所在目录**：`demos/L15-D01-generic-data-table/`
- **本 Demo 只讲透一件事**：同一份零 `any` 的泛型组件 `DataTable<T>`，如何靠 `ColumnDef<T>` 安全渲染完全不同的业务数据结构，并在编译期拦住字段拼错与跨表错配。

> **新术语解释**：本 Demo 会用到浏览器标准**语义化表格标签**——`<table>`（整张数据表）、`<thead>`（表头区）、`<tbody>`（表身数据区）、`<tr>`（表格一行）、`<th scope="col">`（列标题单元格，其中 `scope="col"` 告诉屏幕阅读器“我是这一整列的表头”）、`<td>`（普通数据单元格）；以及 3 个常用 JS/DOM 辅助方法：**`querySelectorAll`**（按选择器查找全部匹配的 DOM 节点列表）、**`Array.from(...)`**（把类似数组的节点列表转成真正的标准数组以便调用 `.map()`）和 **`arr.entries()`**（把数组转成 `[下标, 元素]` 二元组序列供 `for...of` 同时拿到行号和节点）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck
pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：同一份 DataTable<T> 渲染“习惯清单”（TS 自动推导 T = HabitRow） ===
表头 -> | 习惯名称 | 连续坚持 | 今日状态 |
第 1 行 -> | 晨跑 30 分钟 | 14 天 | [已打卡] |
第 2 行 -> | TS 实战精读 | 9 天 | [待打卡] |

=== 实验 2：零改动复用同一份 DataTable<T> 渲染“员工花名册”（TS 自动推导 T = EmployeeRow） ===
表头 -> | 工号 | 姓名 | 部门与职级 |
第 1 行 -> | E-101 | 林晓 | 平台架构部 (P7) |
第 2 行 -> | E-102 | 陈默 | 研发效能组 (P6) |

=== 实验 3：空数组自动切换为友好空态提示（不渲染残缺空表） ===
空态提示 -> 当前没有可展示的习惯记录
```

#### 第 2 步：逐段拆解完整源码（零跳步）
打开 `demos/L15-D01-generic-data-table/src/index.tsx`（共 116 行，完整对照如下）：

```tsx
// demos/L15-D01-generic-data-table/src/index.tsx
import { JSDOM } from "jsdom";
import { act, type ReactElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

// 在 Node.js 中搭建最小 DOM 环境，确定性检查泛型表格渲染出的真实语义结构
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

// 1. 泛型列定义契约：每一列知道自己如何安全地渲染一行 T 类型数据
interface ColumnDef<T> {
  readonly id: string;
  readonly header: string;
  readonly renderCell: (row: T) => ReactNode;
}
interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly ColumnDef<T>[];
  readonly getRowKey: (row: T) => string;
  readonly emptyText: string;
}

// 2. 强类型泛型组件：用 function DataTable<T> 规避 TSX 箭头函数 <T> 标签歧义，零 any
function DataTable<T>({ rows, columns, getRowKey, emptyText }: DataTableProps<T>): ReactElement {
  if (rows.length === 0) {
    return <p data-empty="true">{emptyText}</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.id} scope="col">{col.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={getRowKey(row)}>
            {columns.map((col) => (
              <td key={col.id}>{col.renderCell(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// 3. 两种截然不同的业务数据结构
interface HabitRow {
  readonly id: string;
  readonly title: string;
  readonly streakDays: number;
  readonly doneToday: boolean;
}
interface EmployeeRow {
  readonly empNo: string;
  readonly name: string;
  readonly department: string;
  readonly level: "P5" | "P6" | "P7";
}

const habitRows: readonly HabitRow[] = [
  { id: "h-1", title: "晨跑 30 分钟", streakDays: 14, doneToday: true },
  { id: "h-2", title: "TS 实战精读", streakDays: 9, doneToday: false },
];
const habitColumns: readonly ColumnDef<HabitRow>[] = [
  { id: "title", header: "习惯名称", renderCell: (row) => row.title },
  { id: "streak", header: "连续坚持", renderCell: (row) => `${row.streakDays} 天` },
  { id: "status", header: "今日状态", renderCell: (row) => (row.doneToday ? "[已打卡]" : "[待打卡]") },
];

const employeeRows: readonly EmployeeRow[] = [
  { empNo: "E-101", name: "林晓", department: "平台架构部", level: "P7" },
  { empNo: "E-102", name: "陈默", department: "研发效能组", level: "P6" },
];
const employeeColumns: readonly ColumnDef<EmployeeRow>[] = [
  { id: "empNo", header: "工号", renderCell: (row) => row.empNo },
  { id: "name", header: "姓名", renderCell: (row) => row.name },
  { id: "dept", header: "部门与职级", renderCell: (row) => `${row.department} (${row.level})` },
];

function renderAndPrint(title: string, element: ReactElement): void {
  console.log(`\n=== ${title} ===`);
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => { root.render(element); });
  const emptyEl = container.querySelector("[data-empty]");
  if (emptyEl !== null) {
    console.log(`空态提示 -> ${emptyEl.textContent}`);
  } else {
    const headers = Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent);
    console.log(`表头 -> | ${headers.join(" | ")} |`);
    const bodyRows = Array.from(container.querySelectorAll("tbody tr"));
    for (const [idx, tr] of bodyRows.entries()) {
      const cells = Array.from(tr.querySelectorAll("td")).map((td) => td.textContent);
      console.log(`第 ${idx + 1} 行 -> | ${cells.join(" | ")} |`);
    }
  }
  act(() => { root.unmount(); });
}

renderAndPrint(
  "实验 1：同一份 DataTable<T> 渲染“习惯清单”（TS 自动推导 T = HabitRow）",
  <DataTable rows={habitRows} columns={habitColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,
);
renderAndPrint(
  "实验 2：零改动复用同一份 DataTable<T> 渲染“员工花名册”（TS 自动推导 T = EmployeeRow）",
  <DataTable rows={employeeRows} columns={employeeColumns} getRowKey={(r) => r.empNo} emptyText="暂无员工" />,
);
renderAndPrint(
  "实验 3：空数组自动切换为友好空态提示（不渲染残缺空表）",
  <DataTable rows={[]} columns={habitColumns} getRowKey={(r) => r.id} emptyText="当前没有可展示的习惯记录" />,
);
```

- **第 12–22 行在做什么**：把表格最核心的两个抽象定死——`ColumnDef<T>` 定义每列的唯一 `id`、表头 `header` 和渲染回调 `renderCell: (row: T) => ReactNode`；`DataTableProps<T>` 要求 `rows`、`columns` 和 `getRowKey` 全部绑定同一个类型参数 `T`。为什么传 `getRowKey: (row: T) => string` 而不写死 `row.id`？因为有的业务主键叫 `id`（`HabitRow`），有的叫 `empNo`（`EmployeeRow`），通过回调抽离让组件真正零侵入复用！
- **第 25–49 行在做什么**：`DataTable<T>` 本身完全不认识“习惯”或“员工”。空数组时提前返回空态 `<p>`；有数据时按列渲染语义化 `<table>`，行 `key` 用 `getRowKey(row)`、列 `key` 用 `col.id`，单元格内容交由 `col.renderCell(row)` 灵活决定。
- **第 105–116 行值得细看**：调用 `<DataTable rows={habitRows} ... />` 时你甚至**不用手动敲尖括号 `<DataTable<HabitRow>>`**！TypeScript 会从 `rows` 和 `columns` 自动推导出 `T`，连 `(r) => r.id` 里的 `r` 都自带完整代码提示！连第 115 行 `rows={[]}` 传空数组时，编译器也能顺着 `columns={habitColumns}` 自动推导出 `T = HabitRow`！

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1：在 `renderCell` 回调里误写不存在的字段**
1. 打开 `demos/L15-D01-generic-data-table/src/index.tsx`，找到第 `71` 行：
   `{ id: "streak", header: "连续坚持", renderCell: (row) => \`${row.streakDays} 天\` },`
2. 把 `row.streakDays` 临时改成 `row.salary`：
   `{ id: "streak", header: "连续坚持", renderCell: (row) => \`${row.salary} 天\` },`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.tsx(71,63): error TS2339: Property 'salary' does not exist on type 'HabitRow'.
   ```
5. **人话翻译与启示**：正因为 `habitColumns` 使用了 `ColumnDef<HabitRow>[]`，回调参数 `row` 牢牢锁死了 `HabitRow` 的字段清单，写错字段当场标红，绝不会等到线上才打印出 `undefined 天`。
6. **还原代码**：改回 `row.streakDays`，重新跑 `typecheck` 恢复 0 报错。

**改错实验 2：把“员工花名册的列定义”错配给“习惯清单数据”**
1. 打开 `demos/L15-D01-generic-data-table/src/index.tsx`，找到第 `107` 行：
   `<DataTable rows={habitRows} columns={habitColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,`
2. 把 `columns={habitColumns}` 临时错写成 `columns={employeeColumns}`：
   `<DataTable rows={habitRows} columns={employeeColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.tsx(107,14): error TS2322: Type 'readonly HabitRow[]' is not assignable to type 'readonly EmployeeRow[]'.
     Type 'HabitRow' is missing the following properties from type 'EmployeeRow': empNo, name, department, level
   src/index.tsx(107,77): error TS2339: Property 'id' does not exist on type 'EmployeeRow'.
   ```
5. **人话翻译与启示**：编译器把 `columns` 里的 `EmployeeRow` 和 `rows` 里的 `HabitRow` 一对账，立刻发现数据与列定义张冠李戴，同时标红 `rows`（`TS2322`）和 `getRowKey`（`TS2339`），彻底杜绝“拿错配置表把整页表格画崩”的经典事故。
6. **还原代码**：改回 `columns={habitColumns}`，重新跑 `typecheck` 确认全绿。

---

### 4.2 Demo 2：Context 拆包与避免全树重渲染对照实验

- **所在目录**：`demos/L15-D02-context-split-and-rerender/`
- **本 Demo 只讲透一件事**：用冷冰冰的精确渲染计数证明——为什么“大杂烩 Context”会让无关子组件反复无辜重渲染，而“按职责拆包 + `useMemo` + `React.memo`”能把它精准锁死在 1 次，并验证脱离 Provider 时哨兵 Hook 的立即报错机制。

> **新术语解释**：本 Demo 的实验 3 用到了 React 19 `createRoot` 的配置选项 **`onUncaughtError`**（未捕获错误回调钩子，用于在渲染期主动测试预期异常时接管处理、避免控制台刷屏重复报错栈，仅用于测试或全局错误上报边界）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run typecheck
pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1（反例）：大杂烩 Context — 点 +1 牵连无关子组件全部重渲染 ===
1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
2. 点击 +1 后 -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=2次（屏幕：计数:1）
3. 切主题后   -> ThemeBadge=3次 | CountDisplay=3次 | IncrementBtn=3次（屏幕：主题:dark）

=== 实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染 ===
1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
2. 点击 +1 后 -> ThemeBadge=1次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：计数:1）
3. 切主题后   -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：主题:dark）

=== 实验 3：Provider 缺失哨兵护栏 — 脱离 Provider 调用立刻抛出明确错误 ===
捕获到预期哨兵错误 -> useTheme 必须在 SplitProvider 内部使用
```

盯紧实验 1 和实验 2 的第 2 行与第 3 行数字对比：
- **大杂烩 Context**：点一次 `+1`，明明不关心 `count` 的 `ThemeBadge` 和只拿按钮回调的 `IncrementBtn` 全都从 `1次` 跳到 `2次`；切一次主题，所有 3 个组件又全都跳到 `3次`！
- **拆包 + `useMemo` + `memo`**：点 `+1`，**只有 `CountDisplay` 变成 `2次`**，`ThemeBadge` 和 `IncrementBtn` 稳稳停在 `1次`；切主题，**只有 `ThemeBadge` 变成 `2次`**，`CountDisplay` 停在 `2次`，`IncrementBtn` 自始至终永远只有 `1次`！

#### 第 2 步：逐段拆解完整源码（零跳步）
打开 `demos/L15-D02-context-split-and-rerender/src/index.tsx`（共 120 行，完整对照如下）：

```tsx
// demos/L15-D02-context-split-and-rerender/src/index.tsx
import { JSDOM } from "jsdom";
import { act, createContext, memo, useCallback, useContext, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

type Theme = "light" | "dark";
interface RenderStats { themeBadge: number; countDisplay: number; incrementBtn: number; }
interface StatsProps { readonly stats: RenderStats; }

// ============ 反例：把低频 theme、高频 count 与动作全塞进 1 个大杂烩 Context ============
interface MonolithicValue { readonly theme: Theme; readonly count: number; readonly increment: () => void; readonly toggleTheme: () => void; }
const MonolithicContext = createContext<MonolithicValue | null>(null);
function useMonolithic(): MonolithicValue {
  const ctx = useContext(MonolithicContext);
  if (ctx === null) throw new Error("useMonolithic 必须在 MonolithicProvider 内部使用");
  return ctx;
}
function MonolithicProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const [theme, setTheme] = useState<Theme>("light");
  const [count, setCount] = useState(0);
  const increment = useCallback(() => setCount((c) => c + 1), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);
  // 哪怕加了 useMemo，只要 count 变了，整份大对象引用照样换新，牵连所有消费者重渲染
  const value = useMemo(() => ({ theme, count, increment, toggleTheme }), [theme, count, increment, toggleTheme]);
  return <MonolithicContext value={value}>{children}</MonolithicContext>;
}
const BadThemeBadge = memo(function BadThemeBadge({ stats }: StatsProps) {
  stats.themeBadge += 1;
  const { theme, toggleTheme } = useMonolithic();
  return <button type="button" data-btn="theme" onClick={toggleTheme}>主题:{theme}</button>;
});
const BadCountDisplay = memo(function BadCountDisplay({ stats }: StatsProps) {
  stats.countDisplay += 1;
  const { count } = useMonolithic();
  return <span data-count="true">计数:{count}</span>;
});
const BadIncrementBtn = memo(function BadIncrementBtn({ stats }: StatsProps) {
  stats.incrementBtn += 1;
  const { increment } = useMonolithic();
  return <button type="button" data-btn="inc" onClick={increment}>+1</button>;
});

// ============ 正解：按职责/频率拆包 + useMemo 锁引用 + React.memo 守入口 ============
interface ThemeContextValue { readonly theme: Theme; readonly toggleTheme: () => void; }
const ThemeContext = createContext<ThemeContextValue | null>(null);
const CountStateContext = createContext<number | null>(null);
const CountActionsContext = createContext<(() => void) | null>(null);

function requireContext<T>(ctx: T | null, hookName: string): T {
  if (ctx === null) throw new Error(`${hookName} 必须在 SplitProvider 内部使用`);
  return ctx;
}
const useTheme = () => requireContext(useContext(ThemeContext), "useTheme");
const useCountState = () => requireContext(useContext(CountStateContext), "useCountState");
const useCountIncrement = () => requireContext(useContext(CountActionsContext), "useCountIncrement");

function SplitProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const [theme, setTheme] = useState<Theme>("light");
  const [count, setCount] = useState(0);
  const increment = useCallback(() => setCount((c) => c + 1), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);
  // 关键：themeValue 仅依赖 theme 与稳定 toggleTheme，修改 count 时它的引用纹丝不动
  const themeValue = useMemo<ThemeContextValue>(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return (
    <ThemeContext value={themeValue}>
      <CountActionsContext value={increment}>
        <CountStateContext value={count}>{children}</CountStateContext>
      </CountActionsContext>
    </ThemeContext>
  );
}
const GoodThemeBadge = memo(function GoodThemeBadge({ stats }: StatsProps) {
  stats.themeBadge += 1;
  const { theme, toggleTheme } = useTheme();
  return <button type="button" data-btn="theme" onClick={toggleTheme}>主题:{theme}</button>;
});
const GoodCountDisplay = memo(function GoodCountDisplay({ stats }: StatsProps) {
  stats.countDisplay += 1;
  const count = useCountState();
  return <span data-count="true">计数:{count}</span>;
});
const GoodIncrementBtn = memo(function GoodIncrementBtn({ stats }: StatsProps) {
  stats.incrementBtn += 1;
  const increment = useCountIncrement();
  return <button type="button" data-btn="inc" onClick={increment}>+1</button>;
});

function runExperiment(title: string, renderTree: (stats: RenderStats) => ReactElement): void {
  console.log(`\n=== ${title} ===`);
  const stats: RenderStats = { themeBadge: 0, countDisplay: 0, incrementBtn: 0 };
  const container = document.createElement("div");
  const root = createRoot(container);
  const fmt = () => `ThemeBadge=${stats.themeBadge}次 | CountDisplay=${stats.countDisplay}次 | IncrementBtn=${stats.incrementBtn}次`;
  act(() => { root.render(renderTree(stats)); });
  console.log(`1. 首次挂载后 -> ${fmt()}`);
  act(() => { container.querySelector<HTMLButtonElement>('[data-btn="inc"]')?.click(); });
  console.log(`2. 点击 +1 后 -> ${fmt()}（屏幕：${container.querySelector("[data-count]")?.textContent}）`);
  act(() => { container.querySelector<HTMLButtonElement>('[data-btn="theme"]')?.click(); });
  console.log(`3. 切主题后   -> ${fmt()}（屏幕：${container.querySelector('[data-btn="theme"]')?.textContent}）`);
  act(() => { root.unmount(); });
}

runExperiment("实验 1（反例）：大杂烩 Context — 点 +1 牵连无关子组件全部重渲染", (s) => (
  <MonolithicProvider><BadThemeBadge stats={s} /><BadCountDisplay stats={s} /><BadIncrementBtn stats={s} /></MonolithicProvider>
));
runExperiment("实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染", (s) => (
  <SplitProvider><GoodThemeBadge stats={s} /><GoodCountDisplay stats={s} /><GoodIncrementBtn stats={s} /></SplitProvider>
));
console.log("\n=== 实验 3：Provider 缺失哨兵护栏 — 脱离 Provider 调用立刻抛出明确错误 ===");
const guardRoot = createRoot(document.createElement("div"), { onUncaughtError: () => {} });
try {
  act(() => { guardRoot.render(<GoodThemeBadge stats={{ themeBadge: 0, countDisplay: 0, incrementBtn: 0 }} />); });
} catch (error: unknown) {
  console.log(`捕获到预期哨兵错误 -> ${error instanceof Error ? error.message : String(error)}`);
}
act(() => { guardRoot.unmount(); });
```

- **第 28 行为什么哪怕套了 `useMemo` 与 `memo` 也救不了反例？**：因为 `MonolithicProvider` 的 `useMemo` 依赖数组里包含 `count`，只要 `count` 变化，`value` 就一定是一个全新的堆对象；而 `BadThemeBadge` 虽然包了 `memo`（能挡住父级普通重渲染），但它自己内部调用了 `useContext(MonolithicContext)`，React 一检测到该频道 `value` 换新引用，就直接绕过 `memo` 强制唤醒所有订阅者！
- **第 49–59 行设计亮点**：把频道拆成 3 个（`ThemeContext`、`CountStateContext`、`CountActionsContext`），顺手用 4 行泛型小工具 `requireContext<T>` 复用空值哨兵检查，零重复代码且全严格类型收窄。
- **第 67–74 行核心防线**：`themeValue` 用 `useMemo` 锁死只依赖 `[theme, toggleTheme]`，`increment` 用 `useCallback(..., [])` 锁死永不变；点击 `+1` 时，3 个频道里只有 `CountStateContext` 的值从 `0` 变成 `1`，另外两个频道经 `Object.is` 核对引用完全未变！

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1：删掉 `useMemo`，亲眼看拆包优化瞬间破功**
1. 打开 `demos/L15-D02-context-split-and-rerender/src/index.tsx`，找到第 `67` 行：
   `const themeValue = useMemo<ThemeContextValue>(() => ({ theme, toggleTheme }), [theme, toggleTheme]);`
2. 把它临时改成普通对象字面量（去掉 `useMemo`）：
   `const themeValue: ThemeContextValue = { theme, toggleTheme };`
3. 重新运行 `start` 观察渲染计数：
   ```powershell
   pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run start
   ```
4. **你会观察到的真实输出变化（实验 2 片段）**：
   ```text
   === 实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染 ===
   1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
   2. 点击 +1 后 -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：计数:1）
   3. 切主题后   -> ThemeBadge=3次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：主题:dark）
   ```
5. **人话翻译与启示**：哪怕你把 `ThemeContext` 单独拆出来了，只要点击 `+1` 导致 `SplitProvider` 函数重新跑一遍，第 67 行就会重新造出一个新门牌号的 `{ theme, toggleTheme }` 堆对象！React 用 `Object.is` 一比觉得“新旧对象引用不同”，立刻把 `GoodThemeBadge` 叫醒重渲染（`1次 -> 2次`）。**记住：对象类型的 Context `value` 必须配 `useMemo` 稳住引用！**
6. **还原代码**：改回 `useMemo<ThemeContextValue>(...)`，再运行 `start` 确认 `ThemeBadge` 恢复 `1次 -> 1次 -> 2次`。

**改错实验 2：拆掉 `requireContext` 空值哨兵，感受严格模式的编译期兜底**
1. 打开 `demos/L15-D02-context-split-and-rerender/src/index.tsx`，找到第 `57` 行：
   `const useTheme = () => requireContext(useContext(ThemeContext), "useTheme");`
2. 临时去掉哨兵，改成直接返回原始 `useContext`：
   `const useTheme = () => useContext(ThemeContext);`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.tsx(78,11): error TS2339: Property 'theme' does not exist on type 'ThemeContextValue | null'.
   src/index.tsx(78,18): error TS2339: Property 'toggleTheme' does not exist on type 'ThemeContextValue | null'.
   ```
5. **人话翻译与启示**：因为我们在第 49 行把 `ThemeContext` 建为 `createContext<ThemeContextValue | null>(null)`，没有经过空值哨兵收窄前，TS 绝不允许你直接解构 `{ theme, toggleTheme }`。这就从编译期强迫团队统一走安全的自定义消费 Hook。
6. **还原代码**：改回 `requireContext(...)`，跑一次 `typecheck` 确认恢复 0 报错。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么刚才改错实验 2 里，TS 报错指向了 `rows` 而不是 `columns`？

细心的同学在跑 `L15-D01` 改错实验 2 时可能注意到一个很有意思的现象：我们把 `columns={employeeColumns}` 传给 `rows={habitRows}`，按直觉似乎应该报错在 `columns` 属性上，为什么 TS 却把 `T` 推导成了 `EmployeeRow` 并报在 `rows` 上？

这背后是 TypeScript 编译器在调用泛型组件时的**多位置统一推导规则**：
1. 在 `DataTableProps<T>` 中，`rows: readonly T[]` 把 `T` 放在了“提供数据”的位置，而 `columns: readonly ColumnDef<T>[]` 内部的 `renderCell: (row: T) => ReactNode` 把 `T` 放在了**函数参数位置**（我们在 `L09` 接触过的逆变位置）；
2. TypeScript 在收集同一个类型参数 `T` 的多个候选类型时，遇到冲突并不会随便选一个放过，而是必须确保 `rows`、`columns`、`getRowKey` 全部能统一成**同一个合法类型 `T`**；只要任意两处彼此不兼容，编译器就会果断标红拒绝编译；
3. 更关键的是，这套精细的泛型推演**只在编译期 `tsc` 运行时存在**。一旦 Vite 或 `tsx` 把 `.tsx` 擦除转译成纯 JavaScript 交给浏览器，`<DataTable>` 就退化成了一个普普通通的 `function DataTable({ rows, columns, getRowKey })` 函数。所以凡是来自组件内部的 TS 契约，编译器 100% 替你兜底；而凡是来自浏览器 DOM 的外部事件值（如 `<select>` 的 `event.target.value`），就必须用运行时校验（如 `options.find(...)`）把安全闸门焊死。

### 5.2 React Fiber 内部如何传播 Context 更新？`memo`、`useMemo`、`children` 三把锁的关系

在 `L13` 我们知道 React 内部用 **Fiber 节点树**来追踪每个组件实例。当一个 Provider（例如 `<CountStateContext value={count}>`）重新渲染时，React 在底层严格按下面 3 步干活：

1. **先做 `Object.is` 门牌号比对**：React 拿出上一帧旧的 `value` 和这一帧新的 `value`，执行 `Object.is(oldValue, newValue)`。如果返回 `true`（比如拆包后被 `useMemo` 稳住的 `themeValue`），React 直接认为“该频道没有新广播”，**根本不去打扰订阅这个频道的任何后代组件**！
2. **只有变化时才沿 Fiber 树定向广播**：一旦 `Object.is` 返回 `false`（比如 `count` 从 `0` 变 `1`），React 会沿着当前 Provider 下的 Fiber 子树向下扫描，找到所有登记过 `useContext(CountStateContext)` 的组件 Fiber，把它们标记为“必须重渲染”——**注意：这一步会直接穿透中间包裹的 `React.memo`**！所以把所有状态塞进一个大 Context 时，给子组件套 100 层 `React.memo` 也无济于事。
3. **普通父子重渲染靠 `children` 引用复用或 `React.memo` 截停**：刚才说的是“Context 频道广播路径”。除此之外，Provider 自己调用 `setState` 导致重渲染时，React 还会顺着常规父子组件路径往下检查子组件要不要重渲染：
   - 如果子组件是通过 `<SplitProvider>{children}</SplitProvider>` 从更外层传进来的，那么 `SplitProvider` 重跑时 `props.children` 这个 ReactElement 对象的引用根本没变，React 会直接跳过重渲染整棵 `children` 子树（这是**组合模式天然自带的免费性能优化**！）；
   - 如果子组件是直接写在 `SplitProvider` 的 `return (...)` 里面的，那每次 `SplitProvider` 重跑都会新建子组件的 ReactElement，此时就需要 `React.memo` 做 Props 浅比较来截停无关重渲染。

一句话串起三把锁：**Context 拆包 + `useMemo` 锁住“广播路径”，`children` 插槽或 `React.memo` 锁住“父子连带路径”**——两路全锁，无关组件才能做到绝对的零多余重渲染！

---

## 6. 实战项目集成（`projects/p2-habit-dashboard-web/`）

现在我们把今天学到的全部企业级组件架构落进 `HabitFlow` 习惯追踪面板！本课升级严格遵守**架构边界与向后兼容**：
- 在 `src/components/ui/` 建立领域无关的 **4 个通用 UI 原语**（`Card`、`Select<T>`、`Modal`、`DataTable<T>`）；
- 在 `src/context/` 落地**读写拆包的低频界面偏好 Context**（仅托管 `viewMode: "cards" | "table"` 与 `density: "comfortable" | "compact"`，绝不把高频搜索筛选状态混入全局 Context）；
- **100% 兼容 `L12`–`L14` 已有 30 条自动化测试**，并新增 9 条专项单测与集成测试（累计 6 套共 39 条测试全绿）。

> **新术语解释**：本节代码里会出现以下 4 组常见浏览器/React/测试工具词，先用大白话一次性认清：
> 1. **模态弹窗、遮罩层、冒泡阻断与 `useId`（Modal / Backdrop / `event.stopPropagation()` / `useId` / `role="dialog"` / `role="presentation"` / `aria-modal` / `aria-labelledby`）**：浮在页面上方要求先处理的窗口叫模态弹窗，背后半透明幕布叫遮罩层（`role="presentation"` 表示纯装饰背景）；点击弹窗内部时调用 `event.stopPropagation()` 阻止点击事件继续向上冒泡到遮罩层（否则点弹窗里的字也会把弹窗关掉！）；`useId()` 是 React 生成全局唯一 ID 字符串的官方 Hook，专门用来把弹窗标题 `id` 和对话框的 `aria-labelledby` 精准关联，配合 `role="dialog"` 与 `aria-modal="true"` 满足企业无障碍标准。
> 2. **原生选择框与变更事件（`<select>` / `<option>` / `HTMLSelectElement` / `ChangeEvent`）**：HTML 原生下拉菜单与选项标签；React 为它的 `onChange` 提供的合成事件类型写作 `ChangeEvent<HTMLSelectElement>`，从而让 `event.target.value` 拥有精确类型。
> 3. **React 片段、屏幕阅读器类与模板字面量属性键（Fragment `<>...</>` / `<caption>` / `sr-only` / `` `data-${string}` ``）**：`<>...</>` 叫 React Fragment（片段），用来把多个并列按钮包成一个返回节点而不在真实 DOM 里多塞无意义的 `<div>`；`<caption>` 是表格标题语义标签，配上 Tailwind 的 **`sr-only`**（Screen Reader Only，视觉隐藏但保留给读屏软件朗读）兼顾简洁界面与无障碍；TS 里的 `` `data-${string}` `` 约束自定义属性键必须以 `data-` 开头。
> 4. **Vitest 模拟函数与断言（`vi.fn` / `toHaveBeenCalledTimes` / `toHaveBeenCalledWith` / `toBeNull`）**：`vi.fn()` 创建一个“带记录本的假回调函数”，用来测试组件有没有按预期调用 `onChange` 或 `onClose`，再配合 `toHaveBeenCalledTimes(次数)`、`toHaveBeenCalledWith(参数)` 验证调用次数与入参，`toBeNull()` 断言某个 DOM 节点确实不存在（`null`）。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p2-habit-dashboard-web/src/components/ui/Card.tsx` | 组合式通用卡片原语（`Card`、`CardHeader`、`CardBody`、`CardFooter`） |
| `新增` | `projects/p2-habit-dashboard-web/src/components/ui/Select.tsx` | 强类型泛型下拉框 `Select<T extends string>`（运行时白名单收窄，零 `as T`） |
| `新增` | `projects/p2-habit-dashboard-web/src/components/ui/Modal.tsx` | 组合式无障碍弹窗原语（`useId` + 遮罩关闭 + `stopPropagation` + 复用 `useKeyboardShortcut` `Esc` 关闭） |
| `新增` | `projects/p2-habit-dashboard-web/src/components/ui/DataTable.tsx` | 强类型泛型数据表格原语 `DataTable<T>`（支持对齐、紧凑密度与空态插槽） |
| `新增` | `projects/p2-habit-dashboard-web/src/context/DashboardPreferencesContext.tsx` | 读写拆包的低频 UI 偏好 Context（`StateContext` + `ActionsContext` + 哨兵 Hook） |
| `修改` | `projects/p2-habit-dashboard-web/src/components/SummaryCard.tsx` | 基于 `ui/Card` 重构，新增 `compact` 密度与可选 `footer` 插槽 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` | 基于 `ui/Card` 重构，抽离 `computeWeeklyProgressPercent`，支持 `compact` 与“详情”按钮触发 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` | 新增可选 `disableShortcuts`，在弹窗打开期间同步暂停 `/` 与 `Esc` 快捷键防误拉焦点或误清筛选 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 更新阶段标识至 `L15`，新增右侧 `actions?: ReactNode` 组合插槽 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` | 接入 `DashboardPreferencesProvider`、卡片/表格双视图、泛型密度选择器与派生状态驱动的详情 `Modal` |
| `新增` | `projects/p2-habit-dashboard-web/src/components/ui/ui-primitives.test.tsx` | 4 套 UI 原语边界、白名单防伪值与无障碍单元测试（4 条） |
| `新增` | `projects/p2-habit-dashboard-web/src/context/DashboardPreferencesContext.test.tsx` | Context 拆包零多余重渲染与 Provider 缺失哨兵抛错单测（2 条） |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 保留 L12–L14 全部 14 条回归测试，新增 L15 双视图/密度/详情弹窗与 `Esc` 隔离集成测试（3 条） |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 同步更新目录结构与 Phase 2 演进清单 |

### 关键实现步骤与代码解析（零跳步）

#### 步骤 1：落地 4 个通用 UI 原语（`src/components/ui/`）

1. **`projects/p2-habit-dashboard-web/src/components/ui/Card.tsx`**（组合式通用卡片原语，用 `as` 支持语义化 `<article>`/`<section>`/`<div>`，并提供 `CardHeader`/`CardBody`/`CardFooter` 清晰分层，且在字符串拼接尾部用 `.trim()` 清理多余空格）：

```tsx
// projects/p2-habit-dashboard-web/src/components/ui/Card.tsx
import type { ReactElement, ReactNode } from "react";

export type CardPadding = "none" | "compact" | "comfortable";
export type CardTone = "default" | "dashed" | "warning";

export interface CardProps {
  readonly children: ReactNode;
  readonly as?: "div" | "article" | "section";
  readonly padding?: CardPadding;
  readonly tone?: CardTone;
  readonly className?: string;
  readonly role?: string;
  readonly ariaLabel?: string;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
}

const PADDING_STYLES: Readonly<Record<CardPadding, string>> = {
  none: "",
  compact: "p-3.5",
  comfortable: "p-5",
};

const TONE_STYLES: Readonly<Record<CardTone, string>> = {
  default: "border-slate-200 bg-white shadow-xs",
  dashed: "border-dashed border-slate-300 bg-white",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
};

/**
 * 组合式通用卡片原语：
 * - 只负责统一边框、圆角、内边距与语气底色，不硬编码具体业务字段；
 * - 内部结构完全通过 children 与 CardHeader / CardBody / CardFooter 自由组合。
 */
export function Card({
  children,
  as = "div",
  padding = "comfortable",
  tone = "default",
  className = "",
  role,
  ariaLabel,
  dataAttributes,
}: CardProps): ReactElement {
  const Component = as;
  const classes = [
    "rounded-xl border",
    TONE_STYLES[tone],
    PADDING_STYLES[padding],
    className,
  ]
    .filter((token) => token.length > 0)
    .join(" ");

  return (
    <Component
      role={role}
      aria-label={ariaLabel}
      className={classes}
      {...(dataAttributes ?? {})}
    >
      {children}
    </Component>
  );
}

export interface CardSlotProps {
  readonly children: ReactNode;
  readonly className?: string;
}

export function CardHeader({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`.trim()}>
      {children}
    </div>
  );
}

export function CardBody({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={className.length > 0 ? className : undefined}>
      {children}
    </div>
  );
}

export function CardFooter({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={`border-t border-slate-100 pt-3 ${className}`.trim()}>
      {children}
    </div>
  );
}
```

> **新语法即时拆解（`Card.tsx` 第 44 行与第 59 行）**：
> - **动态 JSX 标签变量（Dynamic JSX Tag，`const Component = as;`）**：为什么不直接写 `<as>...</as>` 而要先把小写的 `as` 赋给**首字母大写**的 `Component`？回忆 `L12` 的 JSX 编译规则：JSX 编译器靠标签首字母大小写判断它是原生 HTML 标签字符串还是 JS 变量——写成 `<as>` 会被直接编译成 `jsx("as", ...)`，在浏览器里画出一个根本不存在的 `<as>` 标签；赋给大写的 `Component` 后，才会被编译成 `jsx(Component, ...)`，在运行时按传入值渲染成真正的 `<div>`、`<article>` 或 `<section>`！
> - **JSX 属性展开（JSX Props Spread，`{...(dataAttributes ?? {})}`）**：把一个键值对象里的所有属性批量平铺贴到当前标签上（等价于逐一写 `data-habit-id="habit-1"`），配合第 14 行的 ``Readonly<Record<`data-${string}`, string>>``，既保持 `Card` 领域无关，又能把合法的 `data-*` 测试/业务标识干净透传到真实 DOM 节点。

2. **`projects/p2-habit-dashboard-web/src/components/ui/Select.tsx`**（重点看真实源码**第 30–37 行**的 `handleChange`，尤其是**第 31–36 行**用 `options.find(...)` 做运行时白名单比对，**彻底消灭 `event.target.value as T`**！）：

```tsx
// projects/p2-habit-dashboard-web/src/components/ui/Select.tsx
import type { ChangeEvent, ReactElement } from "react";

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SelectProps<T extends string> {
  readonly id: string;
  readonly label: string;
  readonly value: T;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (nextValue: T) => void;
  readonly className?: string;
}

/**
 * 强类型泛型下拉选择原语：
 * - 通过 <T extends string> 保留精确字面量联合类型（如 "comfortable" | "compact"）；
 * - 变更时通过 options.find 做运行时白名单比对，零 `as T` 类型断言裸奔。
 */
export function Select<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  className = "",
}: SelectProps<T>): ReactElement {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const matched = options.find(
      (option) => option.value === event.target.value,
    );
    if (matched !== undefined) {
      onChange(matched.value);
    }
  };

  return (
    <div className={`inline-flex items-center gap-2 ${className}`.trim()}>
      <label
        htmlFor={id}
        className="shrink-0 text-xs font-medium text-slate-600"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={handleChange}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
```

3. **`projects/p2-habit-dashboard-web/src/components/ui/Modal.tsx`**（无缝复用 `L14` 的 `useKeyboardShortcut`，用 `enabled: isOpen` 控制仅在弹窗打开时挂载 `Escape` 监听，用 `event.stopPropagation()` 防止点击弹窗内部误触发外层遮罩关闭，且第 71 行同时排除 `undefined`/`null`/`false` 避免条件渲染 `footer={canEdit && <Btn />}` 时画出空白灰条）：

```tsx
// projects/p2-habit-dashboard-web/src/components/ui/Modal.tsx
import { useId, type ReactElement, type ReactNode } from "react";
import { useKeyboardShortcut } from "../../hooks/use-keyboard-shortcut";

export interface ModalProps {
  readonly isOpen: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

/**
 * 组合式通用无障碍弹窗原语：
 * - 封装遮罩层点击关闭、Escape 快捷键关闭、role="dialog" / aria-modal / aria-labelledby；
 * - 主体内容与底部按钮区完全通过 children 与 footer 插槽由调用方自由组合。
 */
export function Modal({
  isOpen,
  title,
  onClose,
  children,
  footer,
}: ModalProps): ReactElement | null {
  const titleId = useId();

  useKeyboardShortcut({
    key: "Escape",
    enabled: isOpen,
    ignoreWhenTyping: false,
    onTrigger: () => {
      onClose();
    },
  });

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="presentation"
      data-modal-backdrop="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-modal-panel="true"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            data-action="close-modal"
            aria-label="关闭弹窗"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
          >
            关闭 (Esc)
          </button>
        </div>

        <div className="px-6 py-5">{children}</div>

        {footer !== undefined && footer !== null && footer !== false && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
```

4. **`projects/p2-habit-dashboard-web/src/components/ui/DataTable.tsx`**（将 `L15-D01` 升级为生产级 Tailwind 响应式泛型表格，新增列对齐 `align`、紧凑行距 `compact`、无障碍 `caption` 与可自定义 `emptyContent` 插槽）：

```tsx
// projects/p2-habit-dashboard-web/src/components/ui/DataTable.tsx
import type { ReactElement, ReactNode } from "react";

export type DataTableAlign = "left" | "center" | "right";

export interface DataTableColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly align?: DataTableAlign;
  readonly renderCell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly DataTableColumn<T>[];
  readonly getRowKey: (row: T) => string;
  readonly caption?: string;
  readonly emptyContent?: ReactNode;
  readonly compact?: boolean;
}

const ALIGN_STYLES: Readonly<Record<DataTableAlign, string>> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

/**
 * 强类型泛型数据表格原语：
 * - 任何领域行类型 T 均可通过 columns: DataTableColumn<T>[] 零 any 接入；
 * - 统一语义化 <table>/<thead>/<tbody>/<th scope="col"> 与紧凑密度控制。
 */
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  caption,
  emptyContent,
  compact = false,
}: DataTableProps<T>): ReactElement {
  if (rows.length === 0) {
    return (
      <div data-table-empty="true">
        {emptyContent ?? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            暂无数据
          </p>
        )}
      </div>
    );
  }

  const cellPadding = compact ? "px-3 py-2" : "px-4 py-3.5";

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        {caption !== undefined && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`${cellPadding} text-xs font-semibold text-slate-600 ${ALIGN_STYLES[column.align ?? "left"]}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => {
            const rowKey = getRowKey(row);
            return (
              <tr
                key={rowKey}
                data-row-key={rowKey}
                className="transition hover:bg-slate-50/70"
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={`${cellPadding} align-middle text-slate-700 ${ALIGN_STYLES[column.align ?? "left"]}`}
                  >
                    {column.renderCell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

#### 步骤 2：建立读写拆包的低频偏好 Context（`src/context/DashboardPreferencesContext.tsx`）

请特别留意这里严格践行了第 3.4 节的 **Context 边界原则**：
- 只把低频全局偏好（`viewMode` 和 `density`）放进 Context，高频变化的搜索词和业务列表依然由 `App` 局部托管；
- 将 `DashboardPreferencesStateContext` 与 `DashboardPreferencesActionsContext` 拆开，因为 React 保证 `useState` 返回的 `setViewMode` / `setDensity` 引用永不变更，所以 `actionsValue` 在整个应用生命周期内引用绝对稳定！

```tsx
// projects/p2-habit-dashboard-web/src/context/DashboardPreferencesContext.tsx
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

export type DashboardViewMode = "cards" | "table";
export type LayoutDensity = "comfortable" | "compact";

export interface DashboardPreferencesState {
  readonly viewMode: DashboardViewMode;
  readonly density: LayoutDensity;
}

export interface DashboardPreferencesActions {
  readonly setViewMode: (nextMode: DashboardViewMode) => void;
  readonly setDensity: (nextDensity: LayoutDensity) => void;
}

// 严格拆包：将“会变化的界面偏好状态”与“引用永恒稳定的修改动作”隔离在两个 Context 中
const DashboardPreferencesStateContext =
  createContext<DashboardPreferencesState | null>(null);
const DashboardPreferencesActionsContext =
  createContext<DashboardPreferencesActions | null>(null);

export interface DashboardPreferencesProviderProps {
  readonly children: ReactNode;
  readonly initialViewMode?: DashboardViewMode;
  readonly initialDensity?: LayoutDensity;
}

/**
 * 看板低频界面偏好 Provider：
 * - 仅托管低频全局 UI 偏好（视图切换与布局密度）；
 * - 高频变化的关键词搜索与局部筛选保持在业务状态层，绝不混入全局 Context。
 */
export function DashboardPreferencesProvider({
  children,
  initialViewMode = "cards",
  initialDensity = "comfortable",
}: DashboardPreferencesProviderProps): ReactElement {
  const [viewMode, setViewMode] = useState<DashboardViewMode>(initialViewMode);
  const [density, setDensity] = useState<LayoutDensity>(initialDensity);

  const stateValue = useMemo<DashboardPreferencesState>(
    () => ({ viewMode, density }),
    [viewMode, density],
  );

  // React 保证 useState 返回的 setter 引用在整个生命周期内绝对稳定，因此 actionsValue 永不变更
  const actionsValue = useMemo<DashboardPreferencesActions>(
    () => ({ setViewMode, setDensity }),
    [],
  );

  return (
    <DashboardPreferencesActionsContext value={actionsValue}>
      <DashboardPreferencesStateContext value={stateValue}>
        {children}
      </DashboardPreferencesStateContext>
    </DashboardPreferencesActionsContext>
  );
}

export function useDashboardPreferencesState(): DashboardPreferencesState {
  const ctx = useContext(DashboardPreferencesStateContext);
  if (ctx === null) {
    throw new Error(
      "useDashboardPreferencesState 必须在 DashboardPreferencesProvider 内部使用",
    );
  }
  return ctx;
}

export function useDashboardPreferencesActions(): DashboardPreferencesActions {
  const ctx = useContext(DashboardPreferencesActionsContext);
  if (ctx === null) {
    throw new Error(
      "useDashboardPreferencesActions 必须在 DashboardPreferencesProvider 内部使用",
    );
  }
  return ctx;
}
```

#### 步骤 3：改造业务组件与 `App.tsx` 的三个企业级协同细节

完成基础原语与 Context 后，我们将现有业务组件升级接入（完整源码均已落盘至 `projects/p2-habit-dashboard-web/src/` 中的 `SummaryCard.tsx`、`HabitCard.tsx`、`HabitFilterBar.tsx`、`DashboardHeader.tsx` 与 `App.tsx`；其中 `SummaryCard` 与 `HabitCard` 将最外层手写 `<article className="rounded-xl ...">` 替换为组合式 `<Card as="article" padding={compact ? "compact" : "comfortable"} ...>`）。下面逐一对照 3 处最核心的增量改造代码：

1. **顶栏组合插槽（`DashboardHeader.tsx` 新增 `actions` 插槽 + `App.tsx` 的 `PreferencesToolbar`）**：
   `DashboardHeader` 自身不直接耦合偏好 Context，而是留出 `readonly actions?: ReactNode` 组合插槽，由 `App.tsx` 把消费 Context 的 `PreferencesToolbar` 经由 `actions={<PreferencesToolbar />}` 组装进去：

```tsx
// projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx（核心 Props 与右侧插槽片段）
export interface DashboardHeaderProps {
  readonly appName: string;
  readonly snapshotDate: string;
  readonly completedTodayCount: number;
  readonly activeHabitsCount: number;
  /** 右侧组合插槽：调用方可按需放入视图切换、密度选择等工具条，不与顶栏硬耦合 */
  readonly actions?: ReactNode;
}
```

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 51–99 行：消费拆包 Context 与泛型 Select）
function PreferencesToolbar() {
  const { viewMode, density } = useDashboardPreferencesState();
  const { setViewMode, setDensity } = useDashboardPreferencesActions();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="切换列表展示视图"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
      >
        <button
          type="button"
          data-view-mode="cards"
          aria-pressed={viewMode === "cards"}
          onClick={() => setViewMode("cards")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "cards"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          卡片视图
        </button>
        <button
          type="button"
          data-view-mode="table"
          aria-pressed={viewMode === "table"}
          onClick={() => setViewMode("table")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "table"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          表格视图
        </button>
      </div>

      <Select<LayoutDensity>
        id="dashboard-density-select"
        label="密度"
        value={density}
        options={DENSITY_OPTIONS}
        onChange={setDensity}
      />
    </div>
  );
}
```

2. **跨组件快捷键优先级隔离（`HabitFilterBar.tsx` 同步暂停 `/` 与 `Escape`）**：
   回想 `L14` 我们给 `HabitFilterBar` 绑定了 `/` 聚焦搜索框和 `Escape` 清空筛选，而今天 `Modal` 打开时也要独占键盘交互！如果不做隔离，弹窗打开期间按 `/` 会把焦点强行拉回遮罩层后的搜索框，按 `Escape` 则会在关弹窗的同时把刚输好的筛选条件清空。我们在 `HabitFilterBar.tsx` 新增 `disableShortcuts?: boolean`（默认 `false`），在 `App.tsx` 传入 `disableShortcuts={inspectedHabit !== null}`：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx（第 58–81 行增量修改）
  // 快捷键 1：非输入状态下按 "/" 阻止默认字符输入并一键聚焦搜索框（弹窗打开时暂停）
  useKeyboardShortcut({
    key: "/",
    enabled: !disableShortcuts,
    preventDefault: true,
    onTrigger: () => {
      searchInputRef.current?.focus();
    },
  });

  // 快捷键 2：按 "Escape" 允许在搜索框聚焦时清空筛选并退出焦点（弹窗打开时暂停）
  useKeyboardShortcut({
    key: "Escape",
    enabled: !disableShortcuts,
    ignoreWhenTyping: false,
    onTrigger: () => {
      if (hasActiveFilter) {
        onResetFilters();
      }
      if (document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    },
  });
```

3. **Provider 顶层包装 + `inspectedHabitId` 派生详情 + 双视图与 `Modal` 协同（`App.tsx`）**：
   点击任意卡片或表格行的“详情”按钮时，我们**不把整个 `HabitItem` 对象存进 `useState`**，而是只存 `inspectedHabitId` 并在渲染期实时查表派生，这样在弹窗底部点击“立即打卡”时，弹窗内文字与顶部完成率瞬间同步、彻底杜绝陈旧副本；同时用顶层 `<DashboardPreferencesProvider>` 把内部 `HabitDashboardContent` 包裹起来：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（关键协同片段：派生详情、双视图切换与顶层 Provider）
  // 仅保存当前查看详情的习惯 ID，详情对象本身从 boardState.habits 实时派生，杜绝陈旧副本
  const [inspectedHabitId, setInspectedHabitId] = useState<string | null>(null);

  const inspectedHabit =
    inspectedHabitId === null
      ? null
      : (boardState.habits.find((item) => item.id === inspectedHabitId) ??
        null);
```

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 357–384 行视图切换 + 第 462–468 行顶层 Provider）
          ) : viewMode === "table" ? (
            <DataTable<HabitItem>
              rows={filteredHabits}
              columns={habitColumns}
              getRowKey={(item) => item.id}
              caption="习惯追踪明细表"
              compact={isCompact}
            />
          ) : (
            <div
              className={`grid grid-cols-1 md:grid-cols-2 ${isCompact ? "gap-3.5" : "gap-5"}`}
            >
              {filteredHabits.map((item) => (
                <HabitCard
                  key={item.id}
                  habit={item}
                  compact={isCompact}
                  onToggleCheckIn={(habitId) =>
                    dispatch({ type: "TOGGLE_CHECK_IN", habitId })
                  }
                  onTogglePause={(habitId) =>
                    dispatch({ type: "TOGGLE_PAUSE", habitId })
                  }
                  onInspect={(habitId) => setInspectedHabitId(habitId)}
                />
              ))}
            </div>
          )}

export function App(props: AppProps) {
  return (
    <DashboardPreferencesProvider>
      <HabitDashboardContent {...props} />
    </DashboardPreferencesProvider>
  );
}
```

#### 步骤 4：项目级验收命令与真实结果

在仓库根目录依次执行以下 4 条校验命令：

```powershell
# 1. 校验 L15 两个最小化独立 Demo
pnpm run verify:lesson -- L15

# 2. 对 P2 执行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 3. 运行 P2 全部 6 套自动化单测与集成测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 4. 执行 Vite 生产环境打包构建
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

真实运行结果摘要：
- `verify:lesson -- L15`：2 个独立 Demo 包全部通过结构检查、`any` 红线扫描、`typecheck` 与 `start`；
- `p2-habit-dashboard-web` `typecheck`：0 报错；
- `p2-habit-dashboard-web` `test`：**6 个测试文件、39 条测试全部通过**（含 `ui-primitives.test.tsx` 4 条、`DashboardPreferencesContext.test.tsx` 2 条及 `App.test.tsx` 17 条）；
- `p2-habit-dashboard-web` `build`：Vite 6 成功产出 `dist/index.html`、`dist/assets/*.css` 与 `dist/assets/*.js`。

---

## 7. 高频报错与踩坑 FAQ

### Q1：在 `.tsx` 文件里写箭头泛型组件 `const DataTable = <T>(props: ...) => ...` 直接爆 `TS17008: JSX element 'T' has no corresponding closing tag`？
- **根因解析**：`.tsx` 文件同时解析 TypeScript 与 JSX 语法。看到孤零零的 `<T>` 时，语法解析器会优先把它当成类似 `<div>` 的 JSX 起始标签，接着找不到闭合标签 `</T>` 就直接崩溃。
- **一步步修复法**：
  1. **最推荐（企业首选）**：改用标准函数声明 `export function DataTable<T>(props: DataTableProps<T>) { ... }`，天然无任何歧义；
  2. 如果必须写成箭头函数，当 `T` 没有 `extends` 约束时在尖括号里加一个尾随逗号：`const DataTable = <T,>(props: DataTableProps<T>) => ...`（有约束 `<T extends string>` 时也不会歧义）。

### Q2：封装泛型下拉框 `Select<T extends string>` 时，写 `onChange={(e) => onChange(e.target.value)}` 报 `TS2345: Argument of type 'string' is not assignable to parameter of type 'T'`，能用 `as T` 糊过去吗？
- **根因解析**：浏览器原生 `<select>` 的 `event.target.value` 在运行时永远是宽泛的 `string`，TypeScript 无法保证用户在浏览器开发者工具里没把 `<option>` 篡改成非法字符串，因此拒绝把宽泛 `string` 赋给窄字面量泛型 `T`。如果偷懒写 `as T`，只是蒙住了编译器眼睛，一旦 DOM 值非法就会直接污染业务状态。
- **一步步修复法**：
  1. 在 `handleChange` 中用合法选项数组做一次白名单查表：`const matched = options.find((opt) => opt.value === event.target.value);`；
  2. 判空收窄后再回调：`if (matched !== undefined) { onChange(matched.value); }`——`matched.value` 的静态类型天然就是精确的 `T`，零 `as` 断言且兼顾运行时安全！

### Q3：写单元测试或在某个子页面单独渲染组件时，直接报错 `Error: useDashboardPreferencesState 必须在 DashboardPreferencesProvider 内部使用`？
- **根因解析**：这是我们刻意设置的**哨兵保护护栏**生效了——说明被渲染的组件树外层漏包了 `<DashboardPreferencesProvider>`，及时帮你拦截了沉默的空值故障。
- **一步步修复法**：
  1. 在应用顶层入口（`App.tsx`）确认 `<DashboardPreferencesProvider>` 包在所有消费子组件的外层；
  2. 在单元测试里，不要直接裸渲染 `<PreferencesToolbar />`，而是包一层 `<DashboardPreferencesProvider><PreferencesToolbar /></DashboardPreferencesProvider>`（可按需传 `initialViewMode="table"` 精准构造测试前提）。

### Q4：我已经按教程把 Context 拆包了，也给子组件加了 `React.memo`，为什么修改另一个状态时，无关子组件还是跟着重渲染了？
- **根因解析**：Context 拆包防重渲染是一条完整链条，常见断链点有 3 个：① Provider 里传给 `value` 的对象忘了包 `useMemo`（如 `value={{ theme, toggle }}`），导致每次 Provider 重跑都造新引用；② 放进 `useMemo` 依赖里的回调函数没用 `useCallback` 稳住，导致 `useMemo` 每帧都失效重算；③ 给被 `memo` 包裹的子组件传了内联对象或内联箭头函数 Props（如 `style={{ color: "red" }}` 或 `onClick={() => ...}`），导致 `memo` 的 Props 浅比较每次都判定不相等。
- **一步步修复法**：
  1. 先核查 Provider 的 `value` 对象是否包了 `useMemo`，且依赖数组里的回调函数是否稳定（`useState` 的 setter、`useReducer` 的 `dispatch` 天然稳定，自定义包装函数用 `useCallback`）；
  2. 核查被 `memo` 保护的子组件有没有把 `children` 以外的内联对象/新函数当 Props 传进来；
  3. 像 `L15-D02` 一样在组件顶部放一个轻量渲染计数器，或在浏览器安装 **React DevTools（React 官方浏览器扩展调试工具，可开启“高亮组件重渲染”可视化排查每一次刷新）** 确认无关组件的渲染次数是否归零。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：一个企业中后台页面里存在以下 4 份状态，请判断哪 **2 份** 适合放入拆包后的 React Context，哪 **2 份** **不该** 放进全局 Context，并说明理由：
- A. 当前系统界面语言（`"zh-CN" | "en-US"`）与深浅色主题；
- B. 顶部搜索框里用户正在逐字敲打的 `searchInputText`；
- C. 表格第 3 行是否展开了“查看明细”折叠区；
- D. 列表展示偏好（卡片视图 / 表格视图）与全局显示密度。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**A 和 D** 适合放入拆包后的 React Context；**B 和 C** 绝对不该放进全局 Context。
- **原理解析**：
  - **A 和 D** 属于“变更频率很低、但页面多个深层区域都可能需要读取”的全局界面偏好，用拆包 Context 传递最干净；
  - **B** 是每敲一个键都变化的高频输入态，放进全局 Context 极易引发大面积重渲染，应留在筛选栏局部或临近父组件；
  - **C** 仅仅影响单张表格组件内部某一行，纯粹是局部 UI 状态，直接放在表格或页面局部 `useState` 即可。

</details>

**题 2**：有人说：“只要把子组件包上 `React.memo`，就算它订阅了一个大杂烩 `AppContext`，只要它用到的字段没变，就不会重渲染。”这句话对吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**完全错误！**
- **原理解析**：
  1. `React.memo` 只拦截“父组件重渲染传下来的 **Props** 未变化”这条路径；
  2. 当子组件内部调用了 `useContext(AppContext)` 时，只要 `AppContext` 的整个 `value` 引用发生改变（`Object.is` 为 `false`），React 会**直接穿透 `React.memo`** 唤醒该子组件重渲染，而不管子组件只解构了其中一个还是全部字段；
  3. 正因如此，我们在 `L15-D02` 实验 1 中已经亲眼验证：包了 `memo` 的 `BadThemeBadge` 在大杂烩 Context 里依然会被 `count` 变化连累重渲染。唯一正解是**按职责/频率拆包 Context + `useMemo` 锁引用**。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段泛型下拉组件代码里藏着 **2 处典型问题**（1 处编译期语法报错 + 1 处运行时类型安全隐患），请指出它们并给出严格合规的修复版：

```tsx
// 文件名：QuickSelect.tsx
export const QuickSelect = <T>(props: {
  readonly value: T;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly onChange: (next: T) => void;
}) => {
  return (
    <select
      value={String(props.value)}
      onChange={(e) => props.onChange(e.target.value as T)}
    >
      {props.options.map((opt) => (
        <option key={String(opt.value)} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
};
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处问题位置与原因**：
  1. **第 2 行 `.tsx` 箭头泛型标签歧义**：无约束的 `<T>` 在 `.tsx` 文件里会被当成未闭合的 JSX 标签报 `TS17008`，且 `<select>` 的选项值本质应约束为字符串字面量联合 `T extends string`；
  2. **第 10 行滥用 `e.target.value as T` 裸奔强转**：跳过运行时边界校验，一旦外部 DOM 值不在 `options` 范围内就会把非法字符串放进业务状态。
- **推荐修复写法**：
```tsx
import type { ChangeEvent, ReactElement } from "react";

export interface QuickSelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface QuickSelectProps<T extends string> {
  readonly value: T;
  readonly options: readonly QuickSelectOption<T>[];
  readonly onChange: (next: T) => void;
}

export function QuickSelect<T extends string>({
  value,
  options,
  onChange,
}: QuickSelectProps<T>): ReactElement {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const matched = options.find((opt) => opt.value === event.target.value);
    if (matched !== undefined) {
      onChange(matched.value);
    }
  };

  return (
    <select value={value} onChange={handleChange}>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
```

</details>

**题 4**：下面这段某 AI 助手生成的 `WorkspaceContext.tsx` 同时藏着 **3 处企业级架构隐患**，请全部揪出并重构成拆包、安全、零多余重渲染的版本：

```tsx
const WorkspaceContext = createContext({
  sidebarOpen: true,
  searchDraft: "",
  toggleSidebar: () => {},
  setSearchDraft: (_text: string) => {},
});

export function WorkspaceProvider({ children }: { readonly children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchDraft, setSearchDraft] = useState("");
  const toggleSidebar = () => setSidebarOpen((prev) => !prev);

  return (
    <WorkspaceContext
      value={{ sidebarOpen, searchDraft, toggleSidebar, setSearchDraft }}
    >
      {children}
    </WorkspaceContext>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处架构隐患**：
  1. **高频输入态与低频布局态混包**：`searchDraft`（搜索框每敲一字都变）与 `sidebarOpen`（极少变化的侧边栏开关）塞进同一个 Context，导致打字时所有读侧边栏的组件全员重渲染——`searchDraft` 根本不该进全局 Context！
  2. **Provider `value` 内联字面量 + 未稳定的 `toggleSidebar`**：每次重渲染都生成全新对象和全新函数引用，直接破坏下游缓存；
  3. **编造假默认空函数代替 `null` 哨兵**：脱离 Provider 调用时不会报错，点击开关按钮静默失效，排障极其痛苦。
- **推荐重构写法**（移除高频 `searchDraft`，拆包 `SidebarOpenContext` 与 `SidebarActionsContext` + `useMemo` + `useCallback` + 哨兵 Hook）：
```tsx
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

interface SidebarActions {
  readonly toggleSidebar: () => void;
}

const SidebarOpenContext = createContext<boolean | null>(null);
const SidebarActionsContext = createContext<SidebarActions | null>(null);

export function SidebarProvider({
  children,
}: {
  readonly children: ReactNode;
}): ReactElement {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);
  const actions = useMemo<SidebarActions>(
    () => ({ toggleSidebar }),
    [toggleSidebar],
  );

  return (
    <SidebarActionsContext value={actions}>
      <SidebarOpenContext value={sidebarOpen}>{children}</SidebarOpenContext>
    </SidebarActionsContext>
  );
}

export function useSidebarOpen(): boolean {
  const ctx = useContext(SidebarOpenContext);
  if (ctx === null) {
    throw new Error("useSidebarOpen 必须在 SidebarProvider 内部使用");
  }
  return ctx;
}

export function useSidebarActions(): SidebarActions {
  const ctx = useContext(SidebarActionsContext);
  if (ctx === null) {
    throw new Error("useSidebarActions 必须在 SidebarProvider 内部使用");
  }
  return ctx;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请仿照本课 `Select<T extends string>` 与组合插槽思想，独立设计一个企业级泛型标签页原语 **`Tabs<T extends string>`**：
- **功能契约**：
  1. 接收 `items: readonly TabItem<T>[]`（每项含 `id: T`、`label: string`、`content: ReactNode`）、`activeId: T`、`onChange: (nextId: T) => void`；
  2. 具备规范无障碍语义：`role="tablist"`、每个标签按钮标明 `role="tab"` 与 `aria-selected={isActive}`、激活内容区标明 `role="tabpanel"`；
  3. 写出 1 条基于 `jsdom` + `createRoot` + `act` 的 Vitest 单测，验证初始展示第 1 个标签面板，点击第 2 个标签后触发强类型 `onChange("stats")` 并更新展示内容。

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. 用 `T extends string` 锁定标签页 ID 为精确字面量联合（如 `"overview" | "stats"`），调用方传错不存在的 `activeId` 编译期立刻拦截；
  2. `content: ReactNode` 允许每个标签页自由塞入卡片、表格或表单，彻底告别配置开关；
  3. 渲染内容区时用 `items.find((item) => item.id === activeId)` 查表安全判空。
- **完整参考实现（请分别保存为同目录下的 `Tabs.tsx` 与 `Tabs.test.tsx` 两个独立文件）**：

```tsx
// Tabs.tsx
import type { ReactElement, ReactNode } from "react";

export interface TabItem<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly content: ReactNode;
}

export interface TabsProps<T extends string> {
  readonly items: readonly TabItem<T>[];
  readonly activeId: T;
  readonly onChange: (nextId: T) => void;
  readonly ariaLabel: string;
}

export function Tabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
}: TabsProps<T>): ReactElement {
  const activeItem = items.find((item) => item.id === activeId);

  return (
    <div>
      <div role="tablist" aria-label={ariaLabel} className="flex gap-2">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              data-tab-id={item.id}
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {activeItem !== undefined && (
        <div role="tabpanel" className="mt-3">
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
```

```tsx
// @vitest-environment jsdom
// Tabs.test.tsx（与 Tabs.tsx 位于同一目录，使用 P2 的 Bundler 模块解析）
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { Tabs } from "./Tabs";

describe("Tabs<T> 泛型标签页原语", () => {
  it("应按强类型标签切换面板并正确同步 aria-selected 状态", () => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    type PanelId = "overview" | "stats";
    const onTabSwitch = vi.fn<(id: PanelId) => void>();

    function DemoHost() {
      const [active, setActive] = useState<PanelId>("overview");
      return (
        <Tabs<PanelId>
          ariaLabel="看板视图标签"
          activeId={active}
          onChange={(next) => {
            onTabSwitch(next);
            setActive(next);
          }}
          items={[
            { id: "overview", label: "总览", content: <p>总览面板内容</p> },
            { id: "stats", label: "统计", content: <p>统计图表内容</p> },
          ]}
        />
      );
    }

    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => {
      root.render(<DemoHost />);
    });

    expect(container.querySelector('[role="tabpanel"]')?.textContent).toBe(
      "总览面板内容",
    );

    act(() => {
      container.querySelector<HTMLButtonElement>('[data-tab-id="stats"]')?.click();
    });

    expect(onTabSwitch).toHaveBeenCalledWith("stats");
    expect(
      container.querySelector('[data-tab-id="stats"]')?.getAttribute("aria-selected"),
    ).toBe("true");
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toBe(
      "统计图表内容",
    );

    act(() => {
      root.unmount();
    });
  });
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **组合优于配置开关**：当通用组件开始塞进第 4 个控制内部长相的布尔 Props 时立刻停手，改用 `children` 与命名 `ReactNode` 插槽（如 `header`/`footer`/`actions`）打造干净的 UI 原语。
2. **泛型组件零 `any` 且守住运行时边界**：优先用 `export function Comp<T>(...)` 避开 TSX 箭头泛型歧义；编译期泛型在运行前会被擦除，因此 `<select>` 等原生事件必须用 `options.find(...)` 白名单收窄，严禁 `as T` 裸奔。
3. **Context 是低频共享通道，绝非万金油垃圾桶**：只把低频全局偏好放入 Context，永远用 `createContext<T | null>(null)` + 自定义哨兵 Hook 拦住缺失 Provider。
4. **双路锁死防全树重渲染**：用**按频率拆包 + 读写分离 + `useMemo`/`useCallback`** 锁住 Context 广播路径，用 **`children` 插槽或 `React.memo`** 锁住父子连带重渲染路径。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 组件拆分粒度、上帝组件与 Props 爆炸（Component Granularity / God Component / Props Explosion） | 切分组件大小的尺度；把海量逻辑与几十个配置开关全塞进巨型组件导致难维护的反模式 |
| 组合模式、组合优于继承、插槽组合与 UI 原语（Composition Pattern / Composition over Inheritance / Slot Composition / UI Primitive） | 用 `children` 与命名插槽像拼乐高一样组合无业务耦合的基础零件（如 `Card`/`Modal`），而非层层继承或开关爆炸 |
| 泛型组件与 TSX 泛型逗号防歧义（Generic Component / `<T,>` Trailing Comma in TSX） | 带 `<T>` 类型参数的通用 React 组件；`.tsx` 箭头泛型需写 `<T,>` 或改用 `function Comp<T>` 避免被误认成 JSX 标签 |
| 渲染属性模式与列定义契约（Render Prop / `ColumnDef<T>`） | 用返回 `ReactNode` 的回调属性把局部渲染权交给调用方；表格中描述列头与 `renderCell(row: T)` 的泛型蓝图 |
| 属性逐层透传（Prop Drilling） | 数据为了到达深层子组件被迫穿过中间多层无关组件当“传话筒”逐层传递的现象 |
| React 上下文、`createContext`、`Provider` 与 `useContext`（React Context / `createContext` / Context Provider / `useContext`） | 跨组件层级直达广播通道；React 19 支持直接 `<Ctx value={...}>`，配合 `null` 哨兵自定义消费 Hook 防漏包 |
| Context 拆包与读写分离（Context Splitting / State-Actions Separation） | 将不同更新频率的状态及“常变 State”与“稳定 Actions”拆进独立 Context，避免局部改动牵连无关组件重渲染 |
| 记忆化值、组件记忆化、引用稳定性与浅比较（`useMemo` / `React.memo` / Referential Stability / Shallow Comparison） | `useMemo` 在依赖未变时复用旧对象引用；`React.memo` 对 Props 逐项 `Object.is` 浅比较跳过无关父子重渲染 |
| 模态弹窗、遮罩层、冒泡阻断与唯一标识钩子（Modal / Backdrop / `event.stopPropagation()` / `useId` / `role="dialog"` / `role="presentation"` / `aria-modal` / `aria-labelledby`） | 浮层对话窗口与半透明背景幕布；`stopPropagation` 防内部点击冒泡误关弹窗；`useId` 生成唯一 ID 绑定无障碍标题 |
| 原生选择框与变更事件（`<select>` / `<option>` / `HTMLSelectElement` / `ChangeEvent`） | 浏览器原生下拉选择菜单与选项标签，以及 React 合成 `onChange` 的强类型事件对象 |
| 语义化表格标签与读屏专用类（`<table>` / `<thead>` / `<tbody>` / `<tr>` / `<th>` / `<td>` / `<caption>` / `scope="col"` / `sr-only`） | 表达二维表格结构的标准 HTML 标签与视觉隐藏但保留读屏朗读的 Tailwind 工具类 |
| 动态 JSX 标签变量、JSX 属性展开与 `React DevTools`（Dynamic JSX Tag / JSX Props Spread / `React DevTools`） | 大写变量动态决定渲染标签（`const Component = as`）、`{...attrs}` 批量展开属性与官方浏览器重渲染高亮调试扩展 |
| React 片段与常用辅助工具（Fragment `<>...</>` / `Array.from` / `.entries()` / `querySelectorAll` / `.trim()` / `onUncaughtError` / `` `data-${string}` `` / `vi.fn` / `toHaveBeenCalledTimes` / `toHaveBeenCalledWith` / `toBeNull`） | 不增多余 DOM 的并列包裹语法 `<>...</>`、节点转数组与测试模拟函数断言工具集 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：先定契约，再审组件架构）

在企业组件开发中，如果你直接丢给 AI 一句“帮我写个通用表格和全局 Context”，AI 有 90% 的概率顺手生成 `columns: any[]`、`e.target.value as T` 和把 10 个状态揉成一团的 `AppContext`。本课请严格执行 **“契约先行 + AI 组件架构审查 5 连问”**：

- **推荐这样用 AI（绿灯行为 · 审查 Prompt 模板）**：
  > “请扮演挑剔的首席 React 19 + TypeScript 前端架构师，审查我下面这份通用组件、Context 与测试代码：`[贴出代码]`。请按 5 条红线逐行核查并给出重构建议：① 是否存在超过 3 个控制内部布局的布尔开关 Props，能改用 `children` 或命名插槽组合简化？② 泛型组件是否存在隐式 `any`、`Record<string, any>` 或在 `<select>` 等 DOM 事件里偷懒用 `as T` 强转而未做运行时白名单收窄？③ Context 是否混装了高频输入态与低频偏好，是否已做 State/Actions 拆包并用 `useMemo`/`useCallback` 锁住引用稳定？④ 是否采用 `createContext<T | null>(null)` + 哨兵自定义消费 Hook，而不是编造空壳假默认函数？⑤ 配套单测是否包含反向边界断言（如注入非法 `<option>` 被拦截、用渲染计数器断言无关消费者零多余重渲染），杜绝敷衍的永真测试？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 没先自己定好 `Props` 类型契约和状态分层归属，就让 AI 一把梭生成整个 UI 库和全局 Context；
  - ❌ 放任 AI 在遇到 `TS2345` 时随手加上 `as T` 或 `any` 强行消红；
  - ❌ 接受 AI 把搜索框输入、接口列表拉取和深浅色主题全塞进同一个 `GlobalContext`；
  - ❌ 接受 AI 只写“渲染不报错”的空壳组件测试，漏掉非法选项值拦截、脱离 Provider 抛错与拆包渲染计数等关键反向断言。

### 下节预告
现在的 `HabitFlow` 已经拥有了整洁的通用 UI 原语库（`Card`、`Select<T>`、`Modal`、`DataTable<T>`）和读写拆包的偏好 Context！刚才我们把“习惯详情预览”放进了组合式 `Modal` 里，你一定已经跃跃欲试：“什么时候我才能点一个‘新建习惯’按钮，在弹窗里亲手填写标题、分类、每周目标天数的**真实表单**，还能实时校验非法输入？”

下一课 **`L16`：复杂表单工程：React Hook Form + Zod 强类型校验**，我们将揭秘受控表单与非受控表单在大型页面里的性能差距，把 `L10` 学过的 Zod Schema 和 React Hook Form 深度融合，为你亲手打造 P2 的“创建与编辑习惯”复杂配置表单！下节课见！

# Step 1 单课深度分析文档：`L12` - 浏览器与 React 的第一性原理：`UI = f(state)`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L12` / `lessons/phase-02-modern-frontend/L12-browser-and-react-first-principles/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★☆☆`（跨入浏览器前端与声明式 UI 新心智，需要打破“手动操作页面元素”的惯性直觉） |
| **关联实战项目** | `projects/p2-habit-dashboard-web`（本课正式初始化 P2 工程骨架与静态看板页面） |
| **前序依赖课程** | `L01`（浏览器 vs Node.js 宿主环境、DOM 初步概念）、`L04`（引用与不可变数据直觉）、`L05`（字面量联合类型）、`L06`（`interface`、`readonly`、纯函数与声明式数组 `.map()`/`.filter()`）、`L11`（ESM 模块化与 Vitest 单元测试基础） |
| **本课明确不讲（Scope Out）** | 1. 交互式状态钩子 `useState` / `useReducer` 与点击打卡交互（留待 `L13` 专题攻克）<br/>2. `useEffect` 副作用、浏览器 `localStorage` 持久化与自定义 Hook（留待 `L14`）<br/>3. 泛型组件 `DataTable<T>`、高阶组合模式与 Context 状态共享（留待 `L15`）<br/>4. React Hook Form + Zod 复杂表单（留待 `L16`）<br/>5. React Router v7 多页路由与 TanStack Query 服务端缓存（留待 `L17`）<br/>6. Testing Library 用户事件模拟测试与打包体积分析（留待 `L18`）<br/>7. 复杂 CSS 动画与完整设计系统学（本课仅介绍 Tailwind CSS v4 最基础的间距/颜色/弹性布局工具类直觉） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **讲清底层因果**：能用自己的话复述浏览器从 HTML/CSS 到 DOM 树、重排与重绘的渲染流程，并说明为什么“命令式手动维护多处 DOM”在业务变复杂时极易引发**状态与界面撕裂**及 HTML 拼接 XSS 风险。
2. **破除 JSX 魔法**：能亲手运行最小化 Demo，把 JSX 标签与它编译后的纯 JavaScript `ReactElement` 描述对象一一对应起来，说清 `UI = f(state)` 声明式心智与单向数据流。
3. **写好强类型 Props 契约**：能用 TypeScript `interface` + `readonly` + 字面量联合为 React 函数组件编写严格 `Props` 契约，正确使用列表渲染 `key`、条件渲染与 `{}` 表达式，并能读懂 `TS2540`、`TS2741`、`TS2322`（含 `ReactNode`）三类典型 React + TS 报错。
4. **交付 P2 静态看板骨架**：能在本地独立运行 `projects/p2-habit-dashboard-web` 的开发服务器（`dev`）、类型检查（`typecheck`）、静态渲染单元测试（`test`）与生产打包（`build`），看懂 Vite + React 19 + Tailwind CSS v4 工程的启动与构建链路。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：浏览器渲染管线<br/>HTML/CSS -> DOM/CSSOM -> 重排与重绘"]
  K2["核心点 2：命令式 DOM 崩溃 vs UI = f(state)<br/>状态撕裂、XSS 转义与单向数据流"]
  K3["核心点 3：JSX 编译真相<br/>语法糖 -> jsx() -> ReactElement 虚拟 DOM 图纸"]
  K4["核心点 4：函数组件与 Props 强类型契约<br/>readonly Props、ReactNode、条件渲染与列表 key"]
  K5["核心点 5：Vite + React 19 + Tailwind v4 工程骨架<br/>ESM 按需编译、HMR、createRoot 与 StrictMode"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 浏览器渲染管线（DOM 树、CSSOM、渲染树、重排与重绘） | `L2 抽象模型` | 生活类比（活页菜单架排版 vs 贴标签）+ Mermaid 渲染流程图 | 否（在正文与原理层图解，配合 D01 迷你 DOM 模型验证） |
| 2 | 命令式手动同步 DOM 崩溃 & HTML 拼接 XSS vs 声明式 `UI = f(state)` | `L3 反直觉陷阱` | 生活类比（手擦多块黑板 vs Excel 自动公式）+ 独立正反对照 Demo + 改错实验 | **是（`L12-D01`）** |
| 3 | JSX 编译真相（纯 JS `ReactElement` 虚拟 DOM 图纸） | `L2 抽象模型` | 生活类比（简写乐高订单表 → 标准 JSON 图纸）+ 打印真实 `ReactElement` 对象对照 | **是（`L12-D02`）** |
| 4 | 函数组件与 `Props` 强类型契约（`readonly`、字面量联合、`ReactNode`、列表 `key`） | `L3 反直觉陷阱` | 生活类比（塑封点菜单、病房身份证号）+ 独立 Demo + 2 组 TS 编译期改错实验 | **是（`L12-D02`）** |
| 5 | Vite 6 + React 19 + Tailwind CSS v4 工程化启动与静态看板落地 | `L1 基础事实` | 目录结构全景解析 + 真实 `projects/p2-habit-dashboard-web` 实操与 `typecheck`/`test`/`build` 验收 | 否（直接落入实战项目 P2） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把浏览器界面想象成“画完就定死的图片”，不理解 DOM 树以及为什么反复手改 DOM 又慢又容易漏
- **错误直觉**：以为写 HTML 就是画一张静态海报，想改页面上的数字，只要到处找 `document.getElementById("xxx").textContent = ...` 手动覆盖就行，完全没意识到多个联动区域（列表、计数器、进度条、徽章）互相牵扯会迅速失控。
- **高频卡壳场景**：需求稍微多加一条联动显示（例如“全部完成时把顶部徽章变成绿色并更新统计数字”），新手在按钮逻辑里改了列表和数字，却漏改了第 3 处徽章，导致屏幕上出现“已完成 2/2，但徽章还写着‘今日待冲刺’”的灵异画面；甚至用字符串拼 HTML（`` `<li>${userInput}</li>` ``）时不慎把用户输入的 `<script>` 当代码执行。
- **生活化类比**：
  - 浏览器内存里的 **DOM 树** 就像餐厅前台的**活页菜单架**，每一行菜名、价格、按钮都是架上的一张卡片；改变卡片尺寸位置需要把整页卡片重新对齐排版（**重排 Reflow**，开销大），只换卡片底色只需贴张色贴（**重绘 Repaint**，开销小）。
  - 手动操作 DOM 就像每调一次菜价，服务员要跑遍大厅黑板、菜单架、收银台 3 个地方**手工逐一擦改**，只要少跑一处立刻前后矛盾；而声明式 **`UI = f(state)`** 就像 **Excel 表格公式**——你只改数据源单元格（`state`），关联的 3 块展示区自动由公式一次性重新算出，永不撕裂！
- **类比边界提醒**：Excel 改一个单元格只重算依赖它的格子，而 React 每次状态变更后会先重新调用函数组件生成一份轻量的内存新图纸（**虚拟 DOM**），再通过差异对比（**Reconciliation**）只把真正变化的那一小块同步到真实浏览器 DOM 上，并非粗暴销毁整张网页重建。

### 盲区 2：误把 JSX 当成“在 TypeScript 文件里硬塞 HTML 字符串”，被 `className`、`{}` 和单根节点规则劝退
- **错误直觉**：看到 `.tsx` 文件里出现 `<section className="card"><h2>{title}</h2></section>`，以为浏览器直接认识这种“混血 HTML”，于是习惯性写 `class="..."`、把普通对象 `{habit}` 直接塞进标签里，或者忘了在标签外包一层父元素 / Fragment `<>...</>` 而被满屏红线吓慌。
- **高频卡壳场景**：① 照搬老式 HTML 写 `class="text-sm"` 被 TS 报 `TS2322`（不存在属性 `class`）；② 想调试对象直接写 `<p>{habit}</p>` 被 TS 报 `Type 'HabitItem' is not assignable to type 'ReactNode'`；③ 看见 `jsx-runtime` 和 `ReactElement` 术语一头雾水，觉得 React 在搞“黑魔法”。
- **生活化类比**：JSX 不是浏览器认识的 HTML，而是 TypeScript/Vite 提供的**“速记乐高订单表”语法糖**——你用尖括号写出简洁的 `<HabitBadge label="晨跑" />`，编译器在运行前会立刻把它翻译成标准 JS 函数调用 `jsx(HabitBadge, { label: "晨跑" })`，返回一张普通的 JavaScript 对象图纸（`{ $$typeof, type, key, props }`）。
- **类比边界提醒**：JSX 只是构建普通 JS 对象树的语法糖，它**本身不操作真实 DOM**，也不包含任何模板引擎里的 `if`/`for` 指令；正因它在编译后变成 JS 表达式，大括号 `{ ... }` 里只能放能求值的 JS 表达式（如三元表达式、`&&`、`.map()`），不能直接塞 `if (...) {}` 语句块。

### 盲区 3：以为 `Props` 可以像普通对象一样在子组件里顺手改写，或把数组下标 `index` 当成万能 `key`
- **错误直觉**：沿用早期写普通 JS 对象的习惯，觉得既然父组件把 `props` 对象传进来了，子组件直接写 `props.completed = true` 或 `props.items.push(...)` 就能改界面；写 `.map()` 渲染列表时，看到 React 催要 `key`，顺手就填 `key={index}` 敷衍了事。
- **高频卡壳场景**：① 试图修改 `props` 属性触发 TS `TS2540` 或运行时 `TypeError: Cannot assign to read only property`；② 在列表前面插入或删除一条习惯记录后，如果用了数组下标 `index` 当 `key`，React 会错把旧项的身份贴到新项上，后续涉及输入框或局部状态（`L13`）时立刻串台错位。
- **生活化类比**：
  - `Props` 就像总厨递给配菜员的**塑封点菜单**（单向流下、只读不可涂改）：配菜员只能照单出菜，若要改单必须回头通知总厨修改源头状态；
  - 列表的 `key` 就像医院的**病人身份证号**，绝不能拿“1 号床、2 号床”（会随插队移动的数组下标 `index`）当身份证。
- **类比边界提醒**：TS 的 `readonly` 是编译期护栏，而 React 在开发模式下还会用 `Object.freeze()` 在运行时冻结 `props` 顶层属性（注意同样是浅冻结，所以数组和嵌套对象必须靠 `readonly` 契约共同守住）；此外，`key` 是 React 协调器专用内部标记，**不能**在子组件内部通过 `props.key` 读取。

### 盲区 4：从 Phase 1 的 `NodeNext` CLI 切换到 Phase 2 的 Vite 前端工程，搞不清为什么 `tsconfig.json`、相对导入后缀与启动命令变了
- **错误直觉**：刚在 `L11` 记住“导入自己文件必须写 `.js` 后缀、运行靠 `pnpm run start`”，一进入 `projects/p2-habit-dashboard-web` 看到 `index.html`、`vite.config.ts`、`pnpm run dev` 和导入 `.tsx` 不用写 `.js`，瞬间怀疑自己前面学错了，或者直接在终端跑 `tsx src/App.tsx` 报 `document is not defined`。
- **高频卡壳场景**：① 混淆 Node.js 命令行运行（`tsx`）与浏览器开发服务器（`vite`）；② 在浏览器项目里乱改 `tsconfig.json` 导致丢失 `tsconfig.base.json` 严格检查，或分不清 `vite`（开发热更新）与 `vite build`（生产打包成静态 HTML/CSS/JS）的区别。
- **生活化类比**：Phase 1 的 Node.js CLI 像**后厨直接上菜**（Node 自己按 `NodeNext` 规矩找 `.js` 文件直接跑）；Phase 2 的 Vite 像**带翻译和闪电传送带的前台总管**——开发时你改一行 `.tsx`，Vite 靠浏览器原生 ESM 只按需转译这一小块并通过 **HMR（热模块替换）** 秒级无刷新推给浏览器；上线前 `vite build` 再把所有 `.tsx` 和 Tailwind 样式打包压缩成浏览器能直接加载的静态成品包（`dist/`）。
- **类比边界提醒**：Vite 底层开发时靠 esbuild 做极速转译并跳过完整 TS 类型检查（和 `tsx` 一样追求秒开！），因此**上线和提交前依然必须跑 `tsc --noEmit`（`typecheck`）做严格类型安检**，绝不能以为 `vite dev` 画面出来了就没类型 Bug！

---

## 5. 最小化独立 Demo 详细规划

> 说明：本仓库 `scripts/verify-workspace.mjs` 会对所有 `demos/*` 自动执行 `typecheck` → `test`（如有）→ `start`。因此本课 2 个最小化独立 Demo 均保持**零阻塞、纯终端确定性秒跑**（直接使用真实 `react` + `react-dom/server` 的 `renderToStaticMarkup`，并通过 `tsx src/index.tsx` 运行），让学员无需折腾浏览器环境即可在终端里 100% 确定性亲眼验证 `UI = f(state)`、状态撕裂、XSS 自动转义与 `ReactElement` 图纸对象；而完整的真实浏览器可视化交互环境则同步落地在实战项目 `projects/p2-habit-dashboard-web`（Vite + React 19 + Tailwind CSS v4）中！

### Demo 1：`demos/L12-D01-imperative-dom-vs-declarative-ui/`
- **包名**：`@ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui`
- **单一教学目标**：通过同一份“今日习惯打卡数据”，并排对比**命令式手动维护 3 处内存 DOM 节点时漏同步 1 处导致的状态与界面撕裂（附字符串拼 HTML 的 XSS 隐患）** vs **React 声明式组件 `UI = f(state)` 永远一次性产出完全一致且自动防 XSS 转义的界面**。
- **剥离的噪音与预计规模**：剥离 CSS、路由、网络请求、浏览器事件绑定和 `useState` 钩子；用约 105 行单文件 `src/index.tsx` 实现精简内存 DOM 模拟器 + 真实 React 函数组件 `HabitBoard`。
- **核心验证脚本**：`pnpm run verify:lesson -- L12`（自动执行 `tsc --noEmit` + `tsx src/index.tsx`）
- **预期输出结构**：
  - `=== 实验 1：命令式手动操作 DOM（漏同步 1 处导致界面撕裂）===`：初始状态 1/2 正常；打卡完成第 2 项后，手动更新了列表和计数（`2/2`），却漏改徽章节点，输出惊悚矛盾画面 `已完成 2/2 | 顶部徽章：今日待冲刺`！
  - `=== 实验 2：声明式 React UI = f(state)（单一状态快照，3 处自动一致）===`：同样两份不可变状态快照依次喂给 `<HabitBoard items={snapshot} />`，用 `renderToStaticMarkup` 输出两版完整 HTML，列表、计数（`2/2`）、徽章（`今日全部达成！`）永远 100% 同步。
  - `=== 实验 3：手拼 HTML 字符串（XSS 风险）vs React JSX 自动转义 ===`：输入恶意标题 `<script>alert("xss")</script>`，手拼模板字符串原样吐出危险脚本标签，而 React JSX 自动安全转义为 `&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;`！
- **动手改错实验（Break-It Lab · 2 组）**：
  - **实验 1（破坏只读 Props）**：
    - **实验动作**：在 `HabitBoard` 函数体第一行尝试直接篡改父组件传入的只读属性，添加 `props.boardTitle = "子组件偷偷改标题";`。
    - **预期触发**：运行 `typecheck` 立刻触发真实 `TS2540` 编译报错（`Cannot assign to 'boardTitle' because it is a read-only property.`）。
    - **教学领悟**：彻底理解 React 的单向数据流铁律——组件是纯函数 `f(state)`，`props` 只是只读输入快照，子组件绝不能反向涂改父级入参。
  - **实验 2（给命令式代码补同步补丁 vs 体会维护灾难）**：
    - **实验动作**：在命令式模拟器 `ImperativeBoardView` 中，先亲眼确认“漏写一行 `this.badgeText = ...`”就造成屏幕自相矛盾，再对比把 `HabitBoard` 里的徽章条件文本改成新文案时，只需要改**唯一一处纯函数公式**，无论上游有多少个触发入口都绝不会漏同步。
    - **预期触发**：将 `ImperativeBoardView.markDone` 中刻意遗漏的徽章同步补上后，重跑 `start` 观察矛盾消失——再反过来思考：如果未来再加“重置打卡”“删除习惯”“一键全选” 4 个入口，每个命令式方法都要重复维护 3 处 DOM 更新，漏一处即线上 Bug！
    - **教学领悟**：直击命令式 UI 随入口数量呈乘法爆炸的本质缺陷，明白为什么现代前端统一转向 `UI = f(state)`。

### Demo 2：`demos/L12-D02-jsx-element-and-typed-props/`
- **包名**：`@ts-expert/demo-l12-d02-jsx-element-and-typed-props`
- **单一教学目标**：掀开 JSX “魔法盖子”——把 JSX 写法与手工调用 `jsx()` 产出的原始 `ReactElement` 普通 JS 对象并排解剖对照；同时演练函数组件 **Props 强类型契约**（必填/可选/字面量联合/`readonly` 数组/`ReactNode` 插槽与列表唯一 `key`）。
- **剥离的噪音与预计规模**：剥离状态钩子、样式系统与构建插件；单文件 `src/index.tsx` 约 100 行，直接从 `react/jsx-runtime` 引入 `jsx` 与普通 JSX 写法并排对比，并用 `renderToStaticMarkup` 验证渲染结果。
- **核心验证脚本**：`pnpm run verify:lesson -- L12`
- **预期输出结构**：
  - `=== 实验 1：掀开 JSX 盖子 —— JSX 语法糖 vs 手写 jsx() 产出的 ReactElement 对象 ===`：并排打印两者的 `$$typeof`、`type`（函数引用或标签名 `"span"`）、`key`、`props` 键名与核心比较结果（`type 相同: true`、`props 内容一致: true`），彻底破除“JSX 是 HTML 字符串”的幻觉。
  - `=== 实验 2：Props 强类型契约 + 条件渲染 + 唯一 key 列表渲染 ===`：用严格类型 `HabitCard` + `HabitSection`（含 `children: ReactNode` 插槽）渲染 3 条习惯记录（含已完成/进行中/零天连续打卡三种状态），展示清晰 HTML 输出，并说明为什么必须用 `item.id` 而非数组下标 `index` 做 `key`。
- **动手改错实验（Break-It Lab · 2 组）**：
  - **实验 1（漏传必填 Prop 或拼错字面量联合值）**：
    - **实验动作**：在 `src/index.tsx` 调用 `<HabitCard ... />` 处故意把 `status="active"` 拼错为 `status="actvie"`（或删掉必填的 `targetPerWeek` 属性）。
    - **预期触发**：运行 `typecheck` 立刻触发真实 `TS2322`（`Type '"actvie"' is not assignable to type 'HabitStatus'`）或 `TS2741`（`Property 'targetPerWeek' is missing`）。
    - **教学领悟**：页面还没在浏览器里打开，TypeScript 就已经像严谨的质检员一样把组件漏参、拼错状态枚举的低级 Bug 全部挡在编码期！
  - **实验 2（把普通对象直接塞进 JSX `{}` 插槽）**：
    - **实验动作**：在 `HabitCard` 渲染模板里故意把 `{habit.title}` 改成直接塞入整个对象 `{habit}`。
    - **预期触发**：运行 `typecheck` 立刻触发真实 `TS2322`（`Type 'HabitItem' is not assignable to type 'ReactNode'`）。
    - **教学领悟**：深刻理解 `ReactNode` 类型边界——JSX 的大括号插槽只接受字符串、数字、React 元素、合法数组或空值/布尔值，绝不能直接渲染裸对象。

---

## 6. 实战项目增量规划（初始化 P2：`projects/p2-habit-dashboard-web/`）

- **目标项目**：`projects/p2-habit-dashboard-web`（包名 `@ts-expert/p2-habit-dashboard-web`）
- **版本与技术栈对齐**（严格遵守 `project-spec.md` 第 4.2 节）：
  - `vite@^6` + `@vitejs/plugin-react` + `react@^19` + `react-dom@^19` + `@types/react@^19` + `@types/react-dom@^19` + `tailwindcss@^4` + `@tailwindcss/vite@^4`
- **拟新增文件清单**：
  - `[新增]` `projects/p2-habit-dashboard-web/package.json` — 声明 `@ts-expert/p2-habit-dashboard-web`，配置 `dev`、`build`、`preview`、`typecheck`、`test` 脚本与前端锁定依赖
  - `[新增]` `projects/p2-habit-dashboard-web/tsconfig.json` — 继承根目录 `../../tsconfig.base.json` 全部严格规则，并开启浏览器 `DOM`/`DOM.Iterable`、`jsx: "react-jsx"`、`module: "ESNext"`、`moduleResolution: "Bundler"`
  - `[新增]` `projects/p2-habit-dashboard-web/vite.config.ts` — 注册 `@vitejs/plugin-react` 与 `@tailwindcss/vite` 官方插件
  - `[新增]` `projects/p2-habit-dashboard-web/index.html` — SPA 宿主页，提供 `<div id="root"></div>` 挂载点与 `/src/main.tsx` ESM 入口
  - `[新增]` `projects/p2-habit-dashboard-web/src/index.css` — 引入 `@import "tailwindcss";`（Tailwind CSS v4 极简入口）
  - `[新增]` `projects/p2-habit-dashboard-web/src/types/habit.ts` — 习惯追踪领域强类型契约（`HabitCategory`、`HabitStatus`、`HabitItem`、`DashboardSummary` 及中文标签 `Record` 字典，无缝衔接 Phase 1 技能）
  - `[新增]` `projects/p2-habit-dashboard-web/src/data/mock-habits.ts` — 静态初始习惯快照 `INITIAL_HABITS` 与无副作用纯函数 `computeDashboardSummary(habits)`
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 顶部看板标题与今日快照状态条组件（强类型 `DashboardHeaderProps`）
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/SummaryCard.tsx` — 复用统计 KPI 卡片组件（强类型 `SummaryCardProps`）
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` — 单条习惯卡片组件（展示分类徽章、连续打卡天数、本周目标进度条、今日状态标签，纯 `UI = f(state)` 展示，不偷跑 `L13` 的 `useState` 交互）
  - `[新增]` `projects/p2-habit-dashboard-web/src/App.tsx` — 根展示组件 `App({ habits = INITIAL_HABITS, todayLabel })`，完整体现单向数据流与 `UI = f(state)` 静态看板骨架
  - `[新增]` `projects/p2-habit-dashboard-web/src/main.tsx` — 浏览器挂载入口，显式判空 `#root`（拒绝 `!` 非空断言）并用 `<StrictMode>` 包裹挂载 `<App />`
  - `[新增]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — Vitest 自动化测试（纯函数汇总边界测试 + `renderToStaticMarkup` 验证静态看板与空列表渲染，确保 `verify:all` 自动护航）
  - `[新增]` `projects/p2-habit-dashboard-web/README.md` — P2 项目定位、L12–L18 演进路线图与本地运行/校验指南
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` → 退出码 `0`，零报错
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` → Vitest 全部测试通过，退出码 `0`
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` → Vite 6 + Tailwind v4 成功构建 `dist/` 产物，退出码 `0`
  - `pnpm run verify:lesson -- L12` 与 `pnpm run verify:all` → 全仓所有 Demo 与项目（含 P1 + P2）全部通过

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已逐项核对 `docs/glossary.md`（截至 L11 累计 175 项），以下均为本课首次引入的新术语（`DOM` 本体已于 `L01` 引入，本课从其基础上延伸出 DOM 树、CSSOM 与重排重绘）：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| DOM 树与节点（DOM Tree / Node） | 第 3.1 节 | 浏览器把 HTML 标签层层嵌套解析后在内存中建成的“倒挂树状对象家族”，每个标签或文字都是一个节点 |
| CSSOM 与渲染树（CSSOM / Render Tree） | 第 3.1 节 | 浏览器把样式表解析成的样式规则树叫 CSSOM；把 DOM 树与 CSSOM 合并并去掉隐藏节点后得到的待绘制清单叫渲染树 |
| 重排与重绘（Reflow / Layout & Repaint） | 第 3.1 节 | 元素尺寸或位置改变导致浏览器重新计算页面几何排版叫重排（贵）；仅改颜色背景等外观不影响位置叫重绘（较便宜） |
| 跨站脚本攻击与 HTML 转义（XSS / HTML Escaping） | 第 3.2 节 | 攻击者把 `<script>` 等恶意代码伪装成普通文字塞进网页偷跑叫 XSS；把 `<`、`>` 自动替换成安全字符 `&lt;`、`&gt;` 让浏览器只当纯文本显示叫 HTML 转义 |
| 声明式 UI 与 `UI = f(state)`（Declarative UI） | 第 3.2 节 | 不手写“先找节点再改文字”的碎步操作，而是把界面写成“给定当前数据状态，返回画面描述”的纯函数映射 |
| React 与函数组件（React / Function Component） | 第 3.2 节 | React 是以声明式组件为核心的现代前端 UI 库；函数组件就是名称首字母大写、接收 `props` 并返回 JSX 界面的普通 TS 函数 |
| JSX / TSX 与自动 JSX 运行时（JSX / TSX / `react-jsx`） | 第 3.3 节 | 允许在 JS/TS 中写类似 HTML 标签语法的扩展写法（TS 版文件后缀 `.tsx`）；`react-jsx` 让编译器自动注入 `jsx()` 函数调用，无需手动 `import React` |
| React 元素与虚拟 DOM（`ReactElement` / Virtual DOM） | 第 3.3 节 | JSX 编译执行后产出的轻量级普通 JS 对象描述图纸（含 `type`、`key`、`props`），整棵描述对象树常被称为虚拟 DOM |
| 协调、挂载与根节点（Reconciliation / Mounting / `createRoot`） | 第 3.3 节 / 第 5 节 | `createRoot` 接管网页上的 `#root` 容器并把 React 图纸首次画成真实 DOM 叫挂载；后续状态更新时 React 对比新旧图纸只改差异部位的过程叫协调 |
| 组件属性与单向数据流（`Props` / One-Way Data Flow） | 第 3.4 节 | 父组件自上而下传给子组件的只读配置对象叫 `Props`；数据只能从父往子单向流淌、子组件禁止直接篡改 `Props` 的架构规则叫单向数据流 |
| `ReactNode` 与 `children` 插槽 | 第 3.4 节 | `ReactNode` 是 React 允许渲染进页面的所有合法内容联合类型（文字、数字、元素、数组、空值等）；`children` 是组件开闭标签之间自动传入的嵌套内容属性 |
| 列表渲染与唯一键（List Rendering / `key`） | 第 3.4 节 | 用数组 `.map()` 把数据列表批量转成 JSX 元素列表；`key` 是贴在每个列表项上的稳定唯一身份证号，帮 React 精准追踪哪一项增删移动 |
| Vite、热模块替换与生产构建（Vite / HMR / Bundle） | 第 5 节 / 第 6 节 | 现代高速前端开发服务器与构建工具；开发时用原生 ESM 按需编译并支持改完代码秒级局部刷新（HMR），上线前 `vite build` 打包压缩成静态成品 |
| 单页应用与严格模式组件（SPA / `<StrictMode>`） | 第 6 节 | 只有一个 `index.html` 入口、页面内容由 JS/React 动态接管渲染的 Web 应用叫 SPA；`<StrictMode>` 是 React 仅在开发期启用的体检护罩，帮你提前揪出不纯函数与过时用法 |
| Tailwind CSS 与原子化工具类（Tailwind CSS / Utility-First CSS） | 第 6 节 | 直接在元素的 `className` 上组合短小单一职责样式类（如 `p-4`、`rounded-xl`、`flex`）的现代 CSS 框架，避免手写海量 CSS 文件产生命名冲突 |
| 服务端静态渲染方法（`renderToStaticMarkup`）与打包器模块解析（`moduleResolution: "Bundler"`） | 第 4 节 / 第 6 节 | `renderToStaticMarkup` 是 React 官方把组件树直接同步渲染成静态 HTML 字符串的工具（极适合原理演示与纯展示测试）；`Bundler` 是告诉 TS 当前由 Vite 等打包器负责解析模块的编译模式 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid 图）**：
  1. **图解 1（`flowchart LR`）**：浏览器渲染关键路径（HTML 字节 → DOM 树 + CSS → CSSOM → 渲染树 → Layout 重排计算位置 → Paint 重绘像素 → 屏幕上画面），标出“频繁直接改 DOM 引发反复重排”的痛点位置。
  2. **图解 2（`flowchart TD`）**：命令式手动多点更新（1 次数据变化 → 漏改 1 处 → 界面撕裂）vs React 声明式 `UI = f(state)` 闭环（不可变状态快照 → 组件函数 `f` → `ReactElement` 图纸 → 协调差异 → 真实 DOM 精准同步）。
  3. **图解 3（`flowchart TD`）**：P2 习惯追踪看板组件树与单向 Props 数据流（`main.tsx` → `App` → `DashboardHeader` + `SummaryCard × 4` + `HabitCard × N`），直观展示父传子只读数据流向。
- **高频报错 FAQ 预判（4 条）**：
  1. 在 JSX 里写了 HTML 的 `class="..."` 或漏闭合单标签（如 `<input>` 忘写 `<input />`），TS 报 `TS2322` / `TS17008`。
  2. 把普通对象直接放进 `{habit}` 插槽，TS 报 `Type '...' is not assignable to type 'ReactNode'`。
  3. 列表 `.map()` 漏写 `key`，或习惯性写 `key={index}` 埋下状态错位隐患；以及误以为子组件里能读到 `props.key`。
  4. 在 Vite 项目里误用 `tsx src/App.tsx` 运行前端代码报 `document is not defined`，或看见 `vite dev` 画面正常就跳过 `tsc --noEmit` 放行类型错误。
- **阶梯式自测考点**：
  - **基础概念题（2 题）**：① 命令式 DOM 同步为什么会导致状态撕裂 & React `UI = f(state)` 如何从根上消除它；② JSX 编译后究竟是什么数据结构（为何浏览器本身看不懂 `.tsx`，以及为何不能在 `{}` 里直接写 `if` 语句）。
  - **排错/读代码题（2 题）**：① 找出一小段 React + TS 组件里的 3 处典型错误（`class` 误写、原地修改 `props.items.push(...)`、把 `{item}` 对象直接塞进 JSX）；② 审查一段 AI 生成的列表组件，揪出 `key={index}`、`props: any` 和冗余拼 HTML `dangerouslySetInnerHTML` 隐患。
  - **动手拓展题（1 题）**：为 P2 的 `HabitCard` 或新组件 `CategoryLegend` 设计强类型 `Props` 契约并写出完整无状态展示组件 + 1 条 `renderToStaticMarkup` Vitest 断言，实现按分类统计每种习惯的个数徽章展示。
- **本课 AI 辅助开发规范切入点**（正式跨入 `ai-dev-standards-spec.md` **阶段二：成长期——受约束的初级结对搭档**）：
  - **绿灯做法**：先由学员手写好组件树规划图和 `interface XxxProps` 强类型契约，再把契约发给 AI 让它生成静态 JSX 结构与 Tailwind 工具类样式，最后逐行审查 AI 代码中的 4 个前端高频坑（是否偷用 `any`、是否偷跑塞进没学的 `useEffect`/多余 `useState`、列表 `key` 是否滥用 `index`、是否硬塞 `dangerouslySetInnerHTML`）。
  - **红灯禁令**：严禁跳过组件拆分与 Props 契约设计，直接让 AI “帮我生成一个完整的习惯追踪 Web 应用”并整文件复制粘贴。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了错误直觉、卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点（命令式 DOM 撕裂 vs `UI = f(state)`、JSX 编译真相与强类型 Props 契约）均规划了最小化独立 Demo 与 4 组实测动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码

# 全局通俗术语词汇表 (`glossary.md`)

> 本词汇表服务于《TypeScript 全栈从零到中大型企业资深工程师》全套教程，严格落实 **“术语首次出现必解释”** 原则。
> 每当某节课程在 Step 2 首次引入新的专业术语或英文缩写时，作者必须在此同步登记；Step 1 分析官与 Step 3 评审官均以此表作为“学员已知术语边界”的唯一真相源。

---

## 使用规则

1. **按首次引入课号顺序追加**（从 `L01` 到 `L42`），方便学员按学习进度查阅；
2. **禁止用术语解释术语**：每个词条的“一句话人话解释”必须让非计算机专业读者一眼看懂；
3. **写明易错点**：若该术语存在弱基础高频误区，必须在“避坑提醒”列标出。

---

## 术语登记表

| 首次引入 | 中文术语 | 英文原词 / 缩写 | 一句话人话解释 | 生活化类比 / 避坑提醒 |
| :---: | :--- | :--- | :--- | :--- |
| `L01` | 源代码 / 源码 | Source Code | 程序员用人类能读懂的英文关键词和符号写出来的纯文本指令清单 | 类似纸上的菜谱；写完保存不会自己运行，必须交给运行时引擎执行 |
| `L01` | JavaScript | JavaScript / JS | 网页浏览器和 Node.js 都能直接执行的通用编程语言 | 全栈开发的底座语言；本身很灵活，但也容易把拼写或数据错误拖到运行时才暴露 |
| `L01` | TypeScript | TypeScript / TS | 在 JavaScript 基础上增加了“提前核对数据与语法规则”能力的加强版语言 | 类似自带安检员的 JS；注意 TS 的类型规则只在检查阶段生效，运行前会被擦除成 JS |
| `L01` | 运行时 / 运行环境 | Runtime | 真正负责读懂代码并指挥电脑屏幕、内存、磁盘干活的“幕后发动机” | 类似掌勺的厨师；不要把它和写代码的编辑器（VS Code）混为一谈 |
| `L01` | 浏览器 | Browser | 用来打开网页的软件（如 Chrome、Edge），自带执行网页代码的引擎与页面工具 | 类似商场展示柜台，自带 `window`、`document` 等网页工具，但不能随便读写本地私人文件 |
| `L01` | Node.js | Node.js | 把 JS 执行引擎从浏览器里独立包装出来、直接在电脑本地或服务器上跑代码的运行时 | 不是一门新语言！类似电脑后台操作间，没有 `document`，但自带 `process`、`node:path` 等系统工具 |
| `L01` | 宿主环境 | Host Environment | 为编程语言提供专属外部工具箱的运行舞台，浏览器与 Node.js 是两大典型代表 | 同样的中文在展示柜台和餐厅后厨能拿到的工具不同；跨环境抄代码常因找错工具箱报错 |
| `L01` | 代码编辑器 / 集成开发环境 | Code Editor / IDE (如 VS Code) | 专门用来写代码、浏览目录、高亮语法和提示错误的智能笔记本 | 类似写菜谱的写字台和荧光笔；改完代码记得 `Ctrl+S`/`Cmd+S` 保存，否则终端跑的仍是旧文件 |
| `L01` | 包管理器 | Package Manager (如 pnpm) | 用来统一安装管理项目所需工具库（依赖）并运行快捷脚本命令的“软件管家” | 类似后厨采购与总管；本教程统一锁定 `pnpm`，不要混用 `npm`/`yarn` 导致依赖混乱 |
| `L01` | 依赖 | Dependency | 当前项目需要借用的、由官方或开源社区已经写好的现成工具代码包 | 类似现成的调料和半成品，在 `package.json` 中统一登记管理 |
| `L01` | 长期支持版 | LTS (Long-Term Support) | 官方承诺长期维护修复安全漏洞、最稳定可靠的软件版本线 | 装 Node.js 时优先选 LTS 版本，避免尝鲜非稳定版引发莫名环境兼容问题 |
| `L01` | 终端 / 命令行 | Terminal / CLI (如 PowerShell) | 通过敲文字指令直接指挥电脑干活的窗口，比鼠标点菜单更精确、可复现 | 敲命令前务必先看当前停在哪个目录；Windows 下首次用 `pnpm` 可能需放开 PowerShell 脚本策略 |
| `L01` | 当前工作目录 | Working Directory | 终端此刻“正站着”的那个文件夹位置，所有简写路径都以它为起点 | 类似手扶着的档案抽屉；新开终端窗口不会记住旧窗口的目录，可用 `pwd` 随时查看 |
| `L01` | 绝对路径与相对路径 | Absolute / Relative Path | 绝对路径是从磁盘最顶层写起的完整门牌号；相对路径是从当前目录出发的指路路线 | `E:\workspace\TypescriptExpert` 是绝对路径，`demos/L01-...` 是相对路径 |
| `L01` | 配置文件与脚本命令 | `package.json` / Scripts / JSON | `package.json` 是用 JSON（大括号键值对文本格式）写的项目身份证，里面 `scripts` 记录快捷指令 | 运行 `pnpm run start` 其实就是请管家照着 `package.json` 里写好的命令帮你代敲 |
| `L01` | 工作区 / 多包仓库 | Workspace / Monorepo | 把多个独立小项目或 Demo 收纳在同一个大仓库中统一管理的工程组织方式 | 正因为有多个小包，才需要用 `pnpm --filter <包名> run <脚本>` 精确点名执行 |
| `L01` | 类型检查与编译器 | Type Checking / `tsc` | 在程序运行前，由 TypeScript 官方编译器（`tsc`）扫描语法与数据类型是否匹配的“起飞前安检” | `tsc --noEmit` 只检查、不生成文件也不运行；没有报错输出就代表检查通过 |
| `L01` | 直接运行器 | `tsx` | 能一键把 `.ts` 文件在内存中快速转换成 JS 并交给 Node.js 执行的开发工具 | 追求快速启动，默认不做完整类型检查，因此必须与 `tsc --noEmit` 搭配使用 |
| `L01` | 变量 | Variable | 给一份数据贴上的“名字标签”（如 `const learnerName = ...`），方便后续按名取用 | 变量名严格区分大小写，拼错一个字母就会找不到 |
| `L01` | 字符串 | String | 用成对引号（`"..."`、`'...'` 或反引号 `` `...` ``）包裹起来的一段文字数据 | 必须使用英文引号且成对闭合；漏掉右引号会直接触发 `TS1002` 语法错误 |
| `L01` | 语法错误 | Syntax Error | 写代码时违反了语言的书写格式规矩（如漏引号、错用中文标点），导致工具无法读懂句子 | 排查时重点看报错行以及它的上一两行 |
| `L01` | 报错信息 | Error Message | 工具发现代码问题后输出的结构化诊断单，包含文件路径、行号列号、错误编号与原因 | 读报错固定抓四要素：`文件(行,列)` + `错误码` + `原因说明`，别被红色文字吓退 |
| `L01` | 内置模块 | Built-in Module (如 `node:path`) | Node.js 安装时自带的官方标准工具包，无需额外部署下载，直接 `import` 即可使用 | 建议加上 `node:` 前缀（如 `node:path`），一眼就能分清这是 Node 官方自带模块而非第三方包 |
| `L01` | 文档对象模型 | DOM (Document Object Model) | 浏览器把网页上的标题、文字、按钮抽象成可被代码操控的对象集合（入口为 `document`） | 仅存在于浏览器环境；在纯 Node.js 脚本里直接访问 `document` 会被 TS 拦截（`TS2584`） |
| `L01` | 环境变量 `PATH` | Environment Variable `PATH` | 操作系统用来登记“常用命令行程序藏在哪些文件夹里”的全局通讯录 | 新装完 Node.js 或 pnpm 后务必重开终端，新的 `PATH` 通讯录才会生效 |
| `L01` | TypeScript 规则配置文件 | `tsconfig.json` / `tsconfig.base.json` | 写给 `tsc` 编译器看的 JSON 规则手册，用来规定代码必须遵守哪些严格类型检查标准 | 本仓库所有 Demo 均继承根目录的 `tsconfig.base.json`，严禁私自关掉严格检查来“掩耳盗铃” |
| `L01` | 提示词 | Prompt | 你发给 AI 助手的一段结构化提问或任务指令 | 新手期写提示词要明确加上“不要直接给完整答案，只解释报错原因和排查线索” |
| `L02` | 函数 / 参数 / 返回值 | Function / Parameter / Return Value | 函数是可复用的“加工小机器”，参数是投进去的原料，返回值是加工完吐出来的成品 | 写 TS 函数时给参数和返回值加上类型标注，就像给机器入料口和出料口装上规格检测器 |
| `L02` | 对象与属性 | Object / Property | 用大括号 `{ ... }` 把多条相关资料打包在一起的“档案袋”，里面的每一项“字段名: 值”叫属性 | 访问对象上不存在的属性时，纯 JS 不会报错只会静默返回 `undefined`，极易埋雷 |
| `L02` | 数字类型与布尔类型 | `number` / `boolean` | 分别表示数值（如 `100`、`299`）与真假判断（仅 `true` 真、`false` 假）的基础数据类型 | 注意 `"100"` 带引号是字符串（`string`），不带引号的 `100` 才是数字（`number`） |
| `L02` | 动态类型 | Dynamic Typing | 写代码时不提前限制数据的种类，直到代码运行到那一行时才临时判断值的类型 | 极简脚本里写起来省事，但在中大型业务中容易把拼写错、类型错拖到上线后才爆发 |
| `L02` | 静态类型 | Static Typing | 在代码运行之前就明确约定数据种类，由编译器提前扫描全部源码拦截不匹配用法 | 类似飞机起飞前的机械师安检表，能把大量低级 Bug 扼杀在编码阶段 |
| `L02` | 隐式类型转换 | Implicit Type Coercion | JavaScript 遇到不同类型混算时，未经你明确指示就偷偷把其中一种转成另一种的行为 | 最经典大坑：`"100" + 50` 会把 `50` 偷偷变成文字，拼成 `"10050"` 且完全不报错 |
| `L02` | 未定义值 | `undefined` | 表示变量尚未赋值或对象上根本查无此字段的空缺状态 | 对 `undefined` 读取属性或调用方法（如 `.toUpperCase()`）会立刻触发运行时 `TypeError` 崩溃 |
| `L02` | 非数字 | `NaN` (Not a Number) | 表示数学计算失败、算不出一个合法数字的特殊结果 | 例如 `undefined * 2` 会静默算出 `NaN`，不会自动报错却可能把 `NaN 元` 打在账单上 |
| `L02` | 运行时异常与捕获 | Exception / `TypeError` / `try...catch` | 代码跑到一半撞墙中断称为异常（`TypeError` 是常见类型异常）；`try...catch` 是接住异常防闪退的保护块 | 不要用 `try...catch` 掩盖本可在编译期用 TS 提前消灭的低级字段缺失错误 |
| `L02` | 类型标注 | Type Annotation | 写在变量、函数参数或返回值后面的冒号规格贴纸（如 `price: number`） | 只给编译器检查用，运行前会被彻底擦除，不会拖慢程序运行速度 |
| `L02` | 类型别名 | Type Alias (`type`) | 用 `type 名字 = { ... }` 给一类数据结构起一个可复用的“蓝图名称” | 定义好 `type Order` 后，少写必填字段（`TS2741`）或拼错字段名（`TS2551`）都会立刻被拦住 |
| `L02` | 编译期与运行时阶段 | Compile Time / Run Time | 编译期是程序跑起来前做静态检查与转换的阶段；运行时阶段是代码真正交给引擎逐行干活的阶段 | 永远区分两个阶段：`tsc --noEmit` 工作在编译期，`Node.js` / 浏览器工作在运行时 |
| `L02` | 类型擦除 | Type Erasure | TypeScript 转成 JavaScript 交给引擎运行前，所有类型标注和 `type` 蓝图都会被彻底删除的机制 | 正因为类型擦除：① 跳过 `tsc` 直接跑 `tsx` 会放行类型 Bug；② 外部脏数据须在运行时另做校验 |
| `L02` | `typeof` 运算符 | `typeof` Operator | JavaScript 内置的运行时材质检测仪，返回某个值在运行期对应的基础类型字符串（如 `"number"`、`"string"`） | 它只能看到 JS 运行时的基础材质，看不到编译期已经被擦除的自定义 `type` 名称 |
| `L03` | 逻辑错误 | Logic Bug | 语法与类型完全合法、程序也不会崩溃，但算出来的业务结果不符合预期的隐藏缺陷 | 编译器管不了逻辑公式写反或临界值漏等号，必须靠断点调试器与自动化测试捉拿 |
| `L03` | 调试与调试器 | Debugging / Debugger | 像侦探一样逐步追踪程序内部状态以查明 Bug 根因的过程叫调试；能暂停代码并透视变量的专用工具叫调试器 | 比满屏塞 `console.log` 高效得多，无需反复改代码重跑即可透视所有变量 |
| `L03` | 断点 | Breakpoint | 点在代码行号左侧的小红点，命令调试器在执行到这一行**之前**立刻踩刹车暂停 | 类似十字路口停止线：刚停在赋值行时该行尚未执行，再按 `F10` 后新值才会写入变量 |
| `L03` | 单步执行 | Stepping (`F10` / `F11` / `Shift+F11` / `F5`) | 程序在断点刹停后控制它慢动作前进的 4 个操作：单步跳过、单步步入、单步跳出、继续运行 | 查自己写的函数按 `F11` 钻进去；遇 `console.log` 等内置函数按 `F10` 跳过；钻太深按 `Shift+F11` 跳出 |
| `L03` | 变量面板与监视 | Variables / Watch | 调试暂停时自动展示当前所有变量实时值的面板（Variables），以及手动固定盯梢的表达式清单（Watch） | 配合断点实时透视程序内部数据，彻底告别盲猜 |
| `L03` | 条件断点 | Conditional Breakpoint | 附带判断表达式的智能断点（如 `item.quantity > 1`），仅在条件成立时才暂停 | 在大循环中一秒直达异常数据那一轮，避免手动狂按继续 |
| `L03` | 数组与 `for...of` 循环 | Array / `for...of` Loop | 数组是用中括号 `[...]` 按顺序存放多条数据的列表；`for...of` 用于把列表里的每一项依次取出逐个处理 | 如 `CartItem[]` 表示商品列表，`.length` 读取列表元素总数 |
| `L03` | 条件分支 | `if...else` Statement | 根据判断条件是 `true` 还是 `false`，决定程序走哪条岔路执行的控制结构 | 临界边界极易写错（如满 100 免邮把 `>=` 误写成 `>`），务必结合边界值调试 |
| `L03` | 可变变量 `let` 与常用运算符 | `let` / `===` / `\|\|` / `??` / `instanceof` | `let` 声明可重赋值变量；`===` 严格相等；`\|\|` 逻辑或；`??` 空值兜底；`instanceof` 校验运行时对象模板 | 严格模式下 `catch (error)` 需先用 `error instanceof Error` 确认材质后再读 `.message` 与 `.stack` |
| `L03` | 无返回值类型 | `void` | 标注在函数返回值位置（`: void`），表示该函数只负责执行动作或检查，不向外返回任何数据 | 与返回具体数值（`: number`）的函数形成清晰契约区分 |
| `L03` | 调用栈与栈帧 | Call Stack / Stack Frame | 记录函数层层嵌套调用顺序的后进先出（LIFO）“叠盘子”清单，其中每一只盘子就是一个栈帧 | 后进入的函数压在最顶上，必须先执行完出栈，下面的外层调用者才能继续 |
| `L03` | 报错堆栈 | Error Stack Trace | 程序抛出异常瞬间，运行时从栈顶到栈底拍下的调用栈路径与行号清单 | 从上往下读，先跳过 `node:internal` 等系统帧；第 1 业务帧是崩溃现场，往下帧常藏着传错参数的上游主谋 |
| `L03` | 主动抛出异常 | `throw new Error(...)` | 检测到非法状态时主动拉响警报并中断执行链的语句，会自动附带原因说明与报错堆栈 | 严禁静默放行非法数据（如折扣率 `1.5`）；未被 `try...catch` 接住时会中止整个进程 |
| `L03` | 源码映射（含内联） | Source Map (Inline) | 记录运行时转换后的 JS 行号与原始 `.ts` 行号精确对应关系的翻译地图（内联指直接嵌在内存转译结果中、不额外落盘） | 正因有 Source Map，调试 `tsx` 运行的代码和查看 `Error.stack` 才能精准定位原始 `.ts` 行号 |
| `L03` | V8 引擎与调试协议 | V8 Engine / Inspector Protocol | V8 是 Node.js 内置执行 JS 的核心发动机；Inspector 是 Node.js 与 VS Code 传递断点/变量指令的专用对话频道 | 无需死记底层协议细节，只需知道它们配合 Source Map 实现了对 `.ts` 源码的无感断点调试 |
| `L03` | 退出码 | Exit Code | 程序运行结束时返回给操作系统的状态编号：`0` 代表正常完成，非 `0`（如 `1`）代表中途出错异常终止 | 自动化校验脚本（如 `verify:lesson`）和未来 CI 流水线全靠退出码判断命令是否成功 |
| `L03` | 第三方依赖目录 | `node_modules` | 包管理器（pnpm）用来存放项目安装的所有第三方工具包源码的本地目录 | 阅读 `Error.stack` 时通常先跳过 `node_modules` 和 `node:internal`，优先排查自己项目源码 |
| `L03` | 同步执行 | Synchronous Execution | 代码严格按书写顺序一行接一行执行，前一步做完才做下一步（暂不涉及网络等待等异步跳转） | 同步调用栈是最直观的“叠盘子”模型；异步 `Promise` 执行顺序将在 `L10` 专题展开 |
| `L04` | 内存 | Memory / RAM | 程序运行时电脑用来临时存放变量、对象和调用栈数据的“高速工作台” | 读写极快但程序退出或关机即清空，区别于长期保存文件的硬盘 |
| `L04` | 栈内存与堆内存 | Stack Memory / Heap Memory | 栈内存像桌面整齐小格，存原始值与引用地址；堆内存像大仓库储物柜区，存大小可变的对象与数组本体 | 栈内存随函数调用与返回自动压入清空，堆内存由引擎垃圾回收机制自动清理 |
| `L04` | 原始类型 / 值类型 | Primitive Type / Value Type | 直接把数据本体写在栈内存变量小格子里的基础类型（如 `string`、`number`、`boolean`、`undefined`、`null`） | 类似手抄便利贴，赋值时会完整复制独立副本，修改一方绝不影响另一方 |
| `L04` | 引用类型与引用（内存地址） | Reference Type / Reference (Memory Address) | 对象、数组、函数等本体住在堆内存储物柜里的复合数据，变量格子里只存指向它的唯一门牌钥匙（引用地址） | 赋值 `b = a` 只是配了同号钥匙，修改 `b.city` 会触发“隔山打牛”连带改变 `a.city` |
| `L04` | 空值 | `null` | 程序员主动赋值、明确表达“此处故意为空、暂时没有任何对象”的原始值 | 区别于系统默认空缺 `undefined`；`typeof null === "object"` 是 1995 年遗留的历史 Bug，判空请用 `=== null` |
| `L04` | 垃圾回收 | Garbage Collection (GC) | JS 引擎内置的自动内存清理机制，定期回收已没有任何变量引用（无钥匙指向）的废弃堆内存 | 类似自动保洁员；平时无需手动释放，但意外长期持有无用引用会引发内存泄漏（详见 `L39`） |
| `L04` | 常量绑定与可变性 | `const` / Mutability | `const` 锁死变量标签不能换绑新值/新钥匙；可变性指对象/数组默认允许顺着钥匙原地修改内部属性或元素 | 试图对 `const` 变量重新赋值会触发 `TS2588`；默认优先用 `const`，需重赋值时才用 `let` |
| `L04` | 引用相等与值相等 | Reference Equality vs Value Equality | `===` 比较原始值时比内容是否一样；比较对象/数组时只比两把钥匙是否指向同一堆内存储物柜 | 两个内容完全相同的独立对象 `{ a: 1 } === { a: 1 }` 结果必为 `false` |
| `L04` | 副作用 | Side Effect | 函数除了计算并交出返回值之外，还偷偷修改了外部传入对象、外部变量或外部状态的行为 | 未经约定原地改坏入参对象极易埋雷，企业代码提倡尽量减少隐蔽副作用 |
| `L04` | 展开运算符 | Spread Operator (`...`) | 写在对象 `{ ...obj }` 或数组 `[...arr]` 里的三个点语法，用于把第一层成员摊开装进新容器 | 只复制最外层（浅拷贝），面对多层嵌套对象时需格外警惕 |
| `L04` | 浅拷贝 | Shallow Copy | 仅复制对象或数组最外层属性/元素的副本（如 `{ ...obj }`），内层嵌套的子对象和子数组依然共用旧钥匙 | 修改浅拷贝对象的嵌套属性（如 `copy.address.city`）依然会污染原对象 |
| `L04` | 深拷贝与 `structuredClone` | Deep Copy / `structuredClone` / `DataCloneError` | 从外到内逐层彻底克隆出全新独立副本的操作；现代 JS 内置 `structuredClone()` 是标准深拷贝函数 | `structuredClone()` 不能克隆函数或 DOM 节点，否则运行时会抛 `DataCloneError`；优于老式 `JSON` 偏方 |
| `L04` | 数组 `.push()` 与 `.join()` | `Array.prototype.push` / `join` | `.push()` 向原数组末尾追加新元素（原地修改）；`.join(分隔符)` 把数组元素拼接成字符串返回（不改原数组） | 浅拷贝对象中的嵌套数组若调用 `.push()`，原对象的数组也会同步多出元素 |
| `L04` | 作用域与词法作用域 | Scope / Lexical Scope | 规定变量在哪些代码区域可见的边界规则；词法作用域表示可见范围在写代码时按花括号嵌套位置静态定死 | 查找外层变量看的是函数“定义写在哪里”，而不是“在哪里被调用” |
| `L04` | 块级作用域与模块顶层/全局作用域 | Block Scope / Module Scope (ESM) / Global Scope | `{ ... }` 为 `const`/`let` 划出的私密房间（块外不可见，强闯触发 `TS2304`）；模块顶层变量仅在当前文件共享 | 本仓库采用现代 ES 模块（ESM，每个文件默认独立的模块化机制，详见 `L11`），顶层变量不会污染其他文件 |
| `L04` | 作用域链 | Scope Chain | 使用变量时，引擎从当前最内层代码块出发、逐层向外层房间依次查找直到顶层的单向寻路规则 | 类似单向透视玻璃：内层能往外找，外层绝不能反向穿透向内读取 |
| `L04` | 变量遮蔽 | Variable Shadowing | 内层作用域重新声明了与外层完全同名的变量，导致内层访问该名字时优先拿到内层变量、暂时遮挡外层变量的现象 | 最常见逻辑坑：在 `if` 块内本想改外层变量却手滑多敲了 `let`，编译全绿却丢了更新 |
| `L04` | 旧式声明 `var`、变量提升与暂时性死区 | `var` / Hoisting / TDZ (Temporal Dead Zone) | 早期 JS 的 `var` 无视 `if`/`for` 块级边界且声明会被提前抬升到顶部返回 `undefined`；`const`/`let` 声明前禁止访问的区域称 TDZ | 现代 TypeScript 工程一律彻底禁用 `var`，只使用 `const` 和 `let` |
| `L05` | 类型即值的集合 | Types as Sets | 把每个 TypeScript 类型理解成“所有允许通过的合法值组成的数学集合”，小集合可安全赋给大集合 | 类似门禁白名单；记住由窄到宽的阶梯：`never → 字面量 → 联合 → 基础类型 → unknown` |
| `L05` | 字面量类型 | Literal Type | 只允许取某一个精确具体值（如 `"food"`、`200`、`true`）的单元素类型 | 类似仅写 1 个名字的 VIP 专属白名单，配合 `|` 联合使用可彻底拦住业务枚举拼写错误 |
| `L05` | 类型推导与类型拓宽 | Type Inference / Type Widening | TS 根据初始值自动猜出类型叫推导；`let` 未标注时被自动放宽为宽泛基础类型叫拓宽 | `const x = "alipay"` 推导为字面量 `"alipay"`，`let x = "alipay"` 会拓宽为 `string` |
| `L05` | 联合类型 | Union Type (`\|`) | 用单竖线 `\|` 连接多个类型表示“或”关系（并集），只要满足其中任意一种即合法 | 使用联合类型值时，未收窄前只能调用所有成员共有的方法，否则触发 `TS2339` |
| `L05` | 类型收窄 | Type Narrowing | 编译器顺着 `if (typeof ...)` 等条件分支，把宽泛类型逐步缩小为更确定具体类型的分析机制 | 像包裹拆箱安检：确认是 `string` 后才放行 `.trim()`/`.toUpperCase()`，确认是 `number` 后才放行 `.toFixed()` |
| `L05` | 交叉类型 | Intersection Type (`&`) | 用 `&` 连接多个类型表示“且”关系（交集），要求值必须同时满足所有类型的全部约束条件 | 对象交叉如 `A & B` 须填齐两边全部字段；互斥原始值交叉如 `string & number` 退化为空集 `never` |
| `L05` | 空集类型 | `never` | 不包含任何合法值的空集合类型（如 `string & number`），任何具体值都无法赋给它 | 数学上的空集；后续 `L07` 将利用它实现 `switch` 穷尽性检查防漏写分支 |
| `L05` | 顶层安全类型 | `unknown` | 包含一切合法值的安全“全集”类型：任何外部未知值都能先收进来，但必须先收窄验证才能操作 | 类似未拆封的快递盲盒；跳过安检直接调方法会触发 `TS18046`，是取代 `any` 的标准正道 |
| `L05` | 任意类型逃生舱与隐式 `any` | `any` / Implicit `any` | 彻底关闭静态类型检查并会传染给下游变量的危险开关；函数参数漏标类型时触发隐式 `any` | 类似全厂免检假通行证，会把线上 `TypeError` 放过编译期；本教程与企业规范一律严禁随意使用 |
| `L05` | 类型断言 | Type Assertion (`as`) | 写作 `value as TargetType`，强制让编译器按指定类型看待某值，但不执行任何运行时真实校验 | 只是蒙住编译器眼睛，不会把数字变成字符串；切勿拿 `as` 替代 `typeof` 收窄或 Zod 运行时校验 |
| `L05` | 结构化类型系统 | Structural Type System | 只要对象具备所需的字段结构就被视为属于该类型（又称“鸭子类型”），而不强求显式继承声明 | 正因为对象类型按结构匹配且开放，对象交集 `A & B` 才会既缩小合格范围又要求填齐全部字段 |
| `L05` | 导出、仅类型导入与 `NodeNext` 扩展名 | `export` / `import type` / `NodeNext` `.js` | `export` 对外共享类型或函数；`import type` 专借编译期类型；`NodeNext` 要求相对导入按编译目标写 `.js` 后缀 | 严格模式 `verbatimModuleSyntax` 漏写 `import type` 报 `TS1484`，漏写 `.js` 报 `TS2835`（无目标文件提示时为 `TS2834`） |
| `L06` | 接口与接口继承 | `interface` / `extends` | 专门用来定义对象字段结构契约的蓝图语法；`extends` 可在已有接口基础上叠加扩展新字段 | 类似标准纸质合同模板；对象结构优先用 `interface`，联合/字面量/函数类型必须用 `type` |
| `L06` | 箭头函数 | Arrow Function (`=>`) | 用 `(参数) => 表达式` 写成的简洁函数语法，单行表达式默认自带返回结果 | 若箭头右侧写了花括号 `{ ... }` 就必须手写 `return`，否则函数默认返回 `undefined` |
| `L06` | 函数类型签名 | Function Type Signature | 形如 `(参数: 类型) => 返回类型` 的类型标注，专门规定一个函数的入参和出参规格 | 类似小机器的“入料口与出料口铭牌”，写回调参数类型时最常用 |
| `L06` | 回调函数 | Callback Function | 作为参数传给另一个函数、由对方在内部按需代为调用的函数（如传给 `filter` 的判断规则） | 类似交给流水线工位的操作卡片；你只负责写清规则，不用自己手写循环调用 |
| `L06` | 可选属性、可选参数与默认参数 | Optional `?` / Default Parameter `=` | 字段或参数名后加 `?` 表示可省略不传；参数后写 `= 默认值` 表示未传时自动采用兜底值 | 可选参数必须放在必填参数之后；有了默认参数时函数体内可直接安全使用，无需重复判空 |
| `L06` | 精确可选属性检查 | `exactOptionalPropertyTypes` | TS 严格编译选项：严格区分“省略该字段键”与“显式把字段赋值为 `undefined`” | 开启后显式传 `{ theme: undefined }` 会触发 `TS2375`，防止 `{ ...defaults, ...patch }` 误抹掉默认值 |
| `L06` | 纯函数 | Pure Function | 只要输入相同就必然返回相同结果，且绝不修改入参对象/数组或任何外部状态的“零副作用”函数 | 类似正规打印店：只影印后在新纸上修改，绝不把顾客原件涂花；最易调试与单元测试 |
| `L06` | 不可变数据 | Immutability | 更新数据时不原地修改旧对象或旧数组，而是基于旧快照生成带新变化的新副本的工程思维 | 彻底消灭 `L04`“隔山打牛”连环污染事故，也是后续 React 状态更新（`L13`）的核心底座 |
| `L06` | 只读修饰符 | `readonly` / `readonly T[]` | 贴在对象属性或数组类型前的编译期保护锁，禁止重新赋值或调用 `.push()`/`.sort()` 等原地改写方法 | 仅在编译期生效且默认浅层只读；嵌套数组/子对象须逐层标 `readonly`，否则内层仍可被 `.push()` |
| `L06` | 运行时浅冻结 | `Object.freeze` / `Object.isFrozen` | JS 内置的运行时锁定方法，禁止在运行期间修改对象第一层属性（ESM 严格模式下强改抛 `TypeError`） | 同样只冻结最外层（浅冻结）；日常优先靠 TS 编译期 `readonly` 零成本拦截，必要时再叠加运行时冻结 |
| `L06` | 数组高阶方法 | `filter` / `map` / `reduce` / `find` / `toSorted` | 接收回调函数、无副作用完成筛选/一对一转换/累计汇总/查找/安全排序的数组声明式方法集 | 警惕 `.sort()`/`.splice()`/`.reverse()` 会原地毁坏原数组；现代 ES2023 标准请改用 `.toSorted()` |
| `L06` | 声明式与命令式编程 | Declarative vs Imperative | 命令式手写循环下标与中间变量逐步操作；声明式直接表达“筛什么→转什么→算什么”的目标流水线 | 声明式链式管道更易读且减少手写临时状态 Bug，但要避免在回调里暗藏外部副作用 |
| `L06` | JavaScript 2023 标准 | `ES2023` (ECMAScript 2023) | JavaScript 在 2023 年发布的官方语言标准版本，新增 `.toSorted()` 等不修改原数组的安全方法 | Node.js 22 原生内置支持，本仓库已在 `tsconfig.base.json` 的 `target`/`lib` 中启用 |
| `L06` | 索引越界安全检查 | `noUncheckedIndexedAccess` | TS 严格编译选项：规定用下标（从 `0` 开始，如 `arr[0]`）访问数组时结果可能越界为空，类型自动附带 `\| undefined` | 逼着你先判 `if (first === undefined)` 再读属性，彻底防住空数组或越界读取引发的运行时 `TypeError` |
| `L07` | 控制流分析 | Control Flow Analysis (CFA) | TS 编译器顺着 `if`/`else`/`return`/`switch` 等执行路线，自动推导每处代码变量剩余可能类型的静态推理引擎 | 只在编译期工作；运行前类型全部擦除，真正在运行时分流的是底层的 JS 条件判断 |
| `L07` | 真值与假值 | Truthy / Falsy | JS 在 `if (x)` 条件位自动把值视作真或假的规则：`false`/`0`/`-0`/`0n`（大整数零 `BigInt`）/`""`/`null`/`undefined`/`NaN` 为假值，其余为真值 | 切勿用 `if (!amount)` 判空数字，否则合法的 `0` 会被误杀；注意空数组 `[]` 和空对象 `{}` 都是真值 |
| `L07` | `in` 运算符收窄 | `in` Operator Narrowing | 写作 `"属性名" in obj`，在运行时检测对象是否具备该键，并帮助 TS 将对象联合类型收窄到拥有该属性的分支 | 当两个对象类型没有统一判别标签时最实用；使用前若对象可能是 `null` 须先排除 `raw === null` |
| `L07` | 数组材质检测 | `Array.isArray` | 挂在 `Array` 名下的官方内置判断工具函数，用于在运行时准确判断一个值是否为数组（返回布尔值） | 因为 `typeof []` 结果是 `"object"`，判断数组必须用 `Array.isArray`；遇 `string \| readonly string[]` 时优先先判 `typeof === "string"` |
| `L07` | 自定义类型守卫与类型谓词 | Custom Type Guard / Type Predicate (`x is T`) | 返回类型写作 `参数名 is 目标类型` 的校验函数；函数返回 `true` 时，编译器将调用处该参数收窄为目标类型 | 普通 `: boolean` 函数不会向外部传递收窄结论；TS 不核查函数体校验是否严密，严禁偷懒“盖假章” |
| `L07` | 可辨识联合与判别字段 | Discriminated Union / Discriminant | 每个分支对象都带有同名、且取互斥字面量值的“身份标签字段”（如 `status: "pending" \| "paid"`）的联合类型 | 判别字段必须是互斥字面量（如 `"pending"`/`true`），不能是宽泛 `string`，否则 `switch` 无法干净收窄 |
| `L07` | 非法状态不可表达原则 | Make Illegal States Unrepresentable | 通过互斥类型建模，让业务上自相矛盾的字段组合（如“既成功又失败”）根本无法通过编译，从源头消灭整类 Bug | 仅守住编译期内部构造；来自硬盘或网络的外部脏数据仍需结合运行时守卫或 `L10` 的 Zod 校验 |
| `L07` | 状态机直觉 | State Machine | 将业务对象（如支付单、订单）生命周期中可能处于的全部合法形态，建模为有限张互斥状态卡片的思维 | 本课用可辨识联合解决单时刻合法字段组合；表驱动的合法状态流转矩阵（FSM）将在 `L33` 深入 |
| `L07` | 多路分支语句与穿透拦截 | `switch...case` / `noFallthroughCasesInSwitch` | 按统一判别值逐项匹配分支的控制语句；`noFallthroughCasesInSwitch` 强制非空 `case` 以 `return`/`break` 结束 | 漏写 `break`/`return` 会触发 `TS7029` 防止意外滑落到下一分支；每个 `case` 加 `{}` 可隔离块级作用域 |
| `L07` | 隐式漏返回检查 | `noImplicitReturns` | TS 严格编译选项：只要函数内部分分支写了 `return`，就强制所有其他可能执行路径也显式 `return`，否则报 `TS7030` | 防止未标返回类型（或允许返回 `undefined`）时漏写分支静默吐出 `undefined`；若已显式标非空返回类型，漏返回由严格类型检查报 `TS2366` |
| `L07` | 穷尽性检查与 `assertNever` | Exhaustiveness Check / `assertNever` | 在 `switch` 的 `default` 分支把剩余值传给仅接受 `never` 的函数，确保联合类型的所有分支无一遗漏 | 联合新增分支但漏改 `switch` 时，编译期立刻报 `TS2345`；即使返回 `void` 的函数也 100% 生效 |
| `L07` | 结果类型模式与泛型占位符预览 | Result Pattern (`Result<T, E>`) / Generics Preview | 用 `{ ok: true, value } \| { ok: false, error }` 显式返回成功数据或业务错误的可辨识联合；`<T, E>` 为双空类型模板预览 | 可预期业务校验失败优先用 `Result` 写进签名，不可恢复的系统崩溃才用 `throw`；泛型机制将于 `L08` 系统拆解 |
| `L07` | 命令分发器 | Command Dispatcher | 接收强类型命令可辨识联合，按判别字段 `type` 将请求路由至对应业务纯函数执行的统一中枢 | 配合 `switch (command.type)` 与 `assertNever`，新增命令时编译器自动标出所有待补齐入口 |
| `L08` | 泛型与类型参数 | Generics / Type Parameter (`<T>`) | 写在尖括号里的“类型占位符”，让同一份函数或接口按调用方传入的具体数据类型动态适配且保留精确类型 | 类似可换模具的饼干成型机；只在编译期存在，运行前全部擦除，不能在运行时写 `console.log(T)` |
| `L08` | 类型实参推导 | Type Argument Inference | 调用泛型函数时无需手动敲尖括号，编译器根据你传入的值参数自动反推 `<T>` 具体是什么类型 | 绝大多数时候直接写 `wrapInBox("hi")` 即可，仅当无入参可推断时才需显式写尖括号 |
| `L08` | 泛型接口 / 泛型容器 | Generic Interface | 带类型参数的通用数据结构蓝图（如 `DataBox<T>`、`PageResult<T>`），用来统一包装各类业务实体 | 写一次 `PageResult<T>` 即可复用在账单、书签、订单等所有列表分页返回中 |
| `L08` | 泛型约束 | Generic Constraint (`T extends ...`) | 写在尖括号里的最低准入门槛，规定传入的类型参数 `T` 至少必须具备指定字段或属于某集合 | 区别于接口继承 `interface A extends B`；不加约束直接在函数体读 `item.id` 会报 `TS2339` |
| `L08` | 键名查询运算符 | `keyof` Operator | 在编译期提取一个对象类型的全部属性名，并自动拼成字面量联合白名单（如 `"id" \| "title"`） | 配合 `<T, K extends keyof T>` 可彻底消灭动态取值时的字段名拼写错误（`TS2345`） |
| `L08` | 索引访问类型 | Indexed Access Type (`T[K]`) | 在类型位置写作 `对象类型[键类型]`（如 `BookItem["priceCents"]` 或 `T[K]`），用来查出某属性对应的值类型 | 类型位置只能用方括号 `T[K]` 查表，绝不能写成点号 `T.K` |
| `L08` | 工具类型 | Utility Types | TypeScript 官方内置的一组基于泛型实现的“类型加工模具”，用来从核心接口快速派生衍生契约 | 坚持单一真相源原则，少抄重复接口；所有工具类型仅编译期生效，运行时会被彻底擦除 |
| `L08` | 浅层修饰工具类型 | `Partial<T>` / `Required<T>` / `Readonly<T>` | 分别把类型 `T` 第一层属性批量变成可选 `?`、必填或只读 `readonly` 的内置工具类型 | 均为浅层变换，只处理顶层属性；深层递归只读（`DeepReadonly`）将在 `L09` 剖析 |
| `L08` | 摘抄与剔除工具类型 | `Pick<T, K>` / `Omit<T, K>` | `Pick` 按白名单保留指定字段，`Omit` 按黑名单剔除指定字段（官方 `Omit` 允许 `K` 为 `keyof any`，含 `string \| number \| symbol`） | ① 不会在运行时自动删除敏感字段，脱敏须显式构造新对象；② 官方 `Omit` 拼错键名不报错，强严格场景可用 `MyOmit` |
| `L08` | 键值对字典类型 | `Record<K, V>` | 规定对象所有键来自 `K`、每个键对应的值皆为 `V` 的字典契约；当 `K` 为字面量联合时强制全覆盖 | 枚举中文标签表首选写法，漏写任一键立刻报 `TS2741`；分组场景常外包 `Partial<Record<K, V>>` 防空 |
| `L08` | 返回值提取与类型空间 `typeof` | `ReturnType<T>` / Type-space `typeof` | 写在类型位置的 `typeof fn` 提取函数的静态签名，`ReturnType<...>` 再从中自动取出返回值类型 | 漏写 `typeof` 直接传函数名会报 `TS2749`；类型空间 `typeof` 不会在运行时调用函数 |
| `L08` | 简单映射遍历与 `Exclude` 预览 | Mapped Type `[P in K]` / `Exclude<T, U>` | `[P in K]: T[P]` 像编译期小循环逐个抄写联合键名 `K` 生成新属性；`Exclude` 从联合类型中剔除指定成员 | 读懂 3 行 `MyPick` 的核心积木；`Exclude` 背后的条件类型机制将在 `L09` 彻底拆解 |
| `L08` | 三元条件表达式 | Ternary Expression (`? :`) | 形如 `条件 ? 真分支值 : 假分支值` 的单行条件求值表达式，适合简洁二选一赋值 | 超过一层嵌套的三元表达式可读性极差，复杂分支请改用 `if...else` 或 `switch` |
| `L08` | 谓词函数、数组切片与向上取整 | Predicate / `Array.prototype.slice` / `Math.ceil` | 谓词函数指返回 `boolean` 的判断回调；`.slice(start, end)` 无副作用截取子数组（含头不含尾）；`Math.ceil` 向上进位取整 | 分页计算总页数和切片的三大常客；`.slice()` 绝不修改原数组，区别于原地删改的 `.splice()` |
| `L08` | 自有属性检测、属性定义与原型 | `Object.hasOwn` / `Object.defineProperty` / Prototype | 对象背后挂着的公共默认工具箱叫原型（含 `toString`/`__proto__`）；`Object.hasOwn` 仅检测自身属性，`Object.defineProperty` 向对象自身直接写入数据属性 | 写通用 `groupBy` 分组字典时双管齐下，既防读 `"toString"` 误命中原型方法，又防写 `"__proto__"` 触发原型篡改 |
| `L08` | 仅类型重新导出 | Type Re-export (`export type { ... }`) | 将导入的类型再对外转发共享给下游模块的语法，编译后完全擦除、不产生运行时代码 | 利于分层模块就近引入共享错误或契约类型，同时保持模块依赖为单向无环结构 |
| `L08` | 非空断言 | Non-null Assertion (`x!`) | 写在变量或表达式末尾的感叹号（区别于前缀逻辑取反 `!flag`），强行向编译器宣称该值绝非 `null` 或 `undefined` | 仅在编译期“蒙住编译器眼睛”，运行前会被擦除；实际为空时立刻爆运行时 `TypeError`，应改用 `!== undefined` 收窄 |
| `L09` | 类型体操 | Type Gymnastics | 仅靠 TypeScript 类型语法组合出复杂编译期类型推演与变换的俗称 | 适度派生可建立单一真相源，但业务代码严守“嵌套不超 2 层、报错须直指具体类型”停手红线 |
| `L09` | 条件类型 | Conditional Type (`T extends U ? X : Y`) | 写在类型位置的编译期二选一判断：若类型 `T` 可归入集合 `U` 则产出 `X`，否则产出 `Y` | 仅在编译期求值并完全擦除，零运行开销；这里的 `extends` 表示集合包含关系而非类继承 |
| `L09` | 分布式条件类型 | Distributive Conditional Type | 当条件类型左侧是裸类型参数 `T` 且传入联合类型时，编译器自动把联合成员逐个拆开检测再合并结果的机制 | 传入空集 `never` 会分发 0 次直接产出 `never`；想整体判断不拆开时需用元组 `[T] extends [U]` 封箱 |
| `L09` | 元组类型 | Tuple Type (`[A, B]`) | 长度固定、且每个下标位置分别限定具体类型的特殊数组类型（如 `[string, number]`） | 既可用于表达固定位置多值组合，也可在条件类型中通过 `[T]` 单元素元组关闭自动分发 |
| `L09` | 联合保留工具类型 | `Extract<T, U>` | 官方内置条件类型工具（与 `Exclude` 相反），从联合类型 `T` 中只保留能安全归入 `U` 的子成员 | 极适合按判别字面量（如 `{ readonly type: TType }`）从可辨识联合中精准抽取单个分支 |
| `L09` | 映射类型修饰符 | Mapped Type Modifiers (`+readonly`/`-readonly`/`+?`/`-?`) | 写在映射类型 `[K in keyof T]` 属性前后的加减号开关，用于批量贴上或撕掉只读锁与可选问号 | `-?` 是官方 `Required<T>` 的底层原理；`-readonly` 可在受控局部草稿中临时解除浅层只读 |
| `L09` | 同态映射类型 | Homomorphic Mapped Type | 直接以 `[K in keyof T]` 遍历泛型参数键名生成的映射类型，会自动保留原修饰符并维持数组/元组结构 | 正因为同态映射特性，对 `string[]` 递归套用 `{ readonly [K in keyof T]: ... }` 会干净产出 `readonly string[]` |
| `L09` | 递归类型与深层只读 | Recursive Type / `DeepReadonly<T>` | 在类型定义中按终止条件调用自身以逐层处理嵌套结构的写法；`DeepReadonly` 用于锁死多层对象与数组 | 写 `DeepReadonly` 必须先放行函数类型再判 `extends object`，否则方法退化为 `{}` 报 `TS2349`；漏终止条件报 `TS2589` |
| `L09` | 剩余参数与函数参数逆变 | Rest Parameter (`...args`) / Contravariance | 形参括号里的 `...args` 把任意个实参收集为数组；在 TS 严格模式下函数入参越窄越通用，返回值越宽越通用 | 牢记零 `any` 通用函数约束模板 `(...args: never[]) => unknown`，无需写 `(...args: any[]) => any` |
| `L09` | 条件类型推断占位符 | `infer` Keyword | 只能在条件类型 `extends` 子句右侧使用的临时抓取符，用于从函数、数组或包裹盒内部掏出局部类型 | 错写到普通接口或条件假分支会立刻触发 `TS1338`；配合可辨识联合提取时务必精准匹配目标分支（如 `OkResult<infer T>`） |
| `L09` | 异步结果包装盒预览与递归拆箱 | `Promise<T>` (Preview) / `Awaited<T>` | `Promise<T>` 是代表未来异步结果的包装盒（运行时事件循环详见 `L10`）；`Awaited<T>` 递归剥掉多层外壳取出内部类型 | 仅在编译期推导拆箱后的静态类型，绝不会在运行时真的执行或等待异步任务 |
| `L09` | 键重映射、模板字面量类型与首字母大写 | Key Remapping (`as`) / Template Literal Type / `Capitalize<S>` | 映射时用 `as` 改名或过滤键、用反引号在类型位拼字符串并用 `Capitalize` 将首字母大写 | 开源库底层常用，但普通业务代码容易制造晦涩契约与天书报错，应按企业停手红线克制使用 |
| `L10` | 异步编程与单线程 | Asynchronous Programming / Single-Threaded | 单线程指 JS 主线同一时刻只干一件事；异步编程指遇到慢 I/O 时先交出去排队不卡主线，完成后再回调处理 | JS 异步是非阻塞 I/O，并非自动多线程算力；纯同步 CPU 死循环依然会彻底卡死整个程序 |
| `L10` | 输入输出 | I/O (Input/Output) | 程序与硬盘文件、网络接口、数据库、键盘终端等外部世界交换数据的慢操作统称 | 相比内存计算慢数万倍，因此在 Node.js 中应优先使用基于 Promise 的异步 I/O API |
| `L10` | 事件循环、微任务队列与宏任务队列 | Event Loop / Microtask Queue / Macrotask Queue | JS 运行时持续调度任务的机制：每次同步调用栈清空后，先清空全部微任务队列，再取 1 个宏任务执行 | 哪怕 `setTimeout(..., 0)` 写 0 毫秒也进宏任务队列，永远排在 `Promise.then` 和 `queueMicrotask` 之后 |
| `L10` | 定时器与微任务入队函数 | `setTimeout` / `queueMicrotask` | `setTimeout(fn, ms)` 预约延迟后进入宏任务队列的回调；`queueMicrotask(fn)` 直接把回调排入本轮加急微任务队列 | `setTimeout(fn, 0)` 只表示“最快 0ms 后进宏任务排队”，绝不代表同步立刻执行 |
| `L10` | `Promise` 构造器、三态与链式回调 | `new Promise` / `resolve` / `reject` / `Promise.resolve()` / `.then()` / `.catch()` | 代表未来异步结果的“取餐号牌”：用 `new Promise((resolve, reject) => ...)` 敲定成功（`fulfilled`）或失败（`rejected`），`Promise.resolve()` 造立刻成功的号牌，`.then`/`.catch` 登记后续处理 | 状态一旦落定便不可逆转；原生 Promise 没有内置 `.cancel()` 取消方法（需 `AbortController`，见 `L14`） |
| `L10` | 语法糖与异步等待（含顶层 `await`） | Syntactic Sugar / `async` / `await` / Top-level `await` | 语法糖指底层原理不变但写法更顺手的表达；`async` 让函数返回 `Promise`；`await` 在 `async` 函数内或 ESM 模块顶层暂停当前流程等待拆箱结果 | 漏写 `await` 会拿到 `Promise<T>` 报 `TS2365`；普通函数误写 `await` 报 `TS1308`；`await` 后半段自动进微任务队列 |
| `L10` | 数组解构与显式转字符串 | Array Destructuring (`const [a, b] = arr`) / `String(value)` | 数组解构按位置下标一口气拆出多个变量；`String(x)` 是安全把任意未知值转为可读文字的内置函数 | 配合 `Promise.all([...])` 解构结果永远按传入顺序对应；在 `catch` 兜底日志里常用 `String(error)` |
| `L10` | 串行瀑布流与并发控制 | Sequential Waterfall / `Promise.all` / `Promise.allSettled` | 串行是一个做完再发起下一个；`Promise.all` 并发且按传入顺序保序但一败全败；`Promise.allSettled` 并发且逐项隔离返回成败回执 | 互不依赖的异步任务勿写串行瀑布流；若任务内部已用 `Result` 收口永不 `reject`，可放心用 `Promise.all` |
| `L10` | 快速失败与未捕获拒绝 | Fail-Fast / `UnhandledPromiseRejection` | 快速失败指多任务中任一出错即立刻中止整批等待；未被 `try...catch` 或 `.catch()` 接住的失败 Promise 称未捕获拒绝 | Node.js 遇到 `UnhandledPromiseRejection` 会直接终止进程，必须妥善捕获或用 `Result` 收口 |
| `L10` | 运行时边界与序列化 / 反序列化 | Runtime Boundary / `JSON.stringify(data, null, 2)` / `JSON.parse` | 程序与文件、网络、环境变量等外部不可信数据的交界口岸；`JSON.stringify(..., null, 2)` 格式化对象为 2 空格缩进文本，`JSON.parse` 将文本还原为 JS 值 | `JSON.parse()` 标准库返回 `any`，严禁写 `as MyType` 裸奔，必须先收进 `unknown` 再过运行时校验 |
| `L10` | 运行时校验库 Zod 与蓝图配置 | Zod / Schema / `safeParse` / `parse` / `z.literal` / `errorMap` / `.readonly()` / `.superRefine` / `ctx.addIssue` | Zod 是 TS 主流运行时校验库；`safeParse` 返回结果不抛错，`z.literal` 锁死字面量，`errorMap`/`invalid_type_error` 定制中文提示，`.readonly()` 附只读锁，`.superRefine` 配 `ctx.addIssue` 查跨记录约束 | 优先用 `safeParse()` 并先判 `if (!checked.success)` 收窄；`.superRefine` 仅在内层字段全部合法后运行 |
| `L10` | 从 Schema 反推静态类型与正则表达式 | `z.infer<typeof Schema>` / Regular Expression (Regex) | `z.infer` 直接从 Zod 蓝图反推等价 TS 静态类型；正则表达式用符号模板（如 `/^\d{4}-\d{2}$/` 校验 `YYYY-MM`）匹配字符串格式 | `z.infer` 实现单一真相源防两张皮脱节；正则里 `^`/`$` 锁首尾，`\d{n}` 表示恰好 `n` 位数字 |
| `L10` | Node.js 异步文件、路径、唯一编号与 `ENOENT` | `node:fs/promises` (`recursive`/`force`) / `node:path` (`join`/`dirname`/`basename`) / `node:crypto` (`randomUUID` + `process.pid`) / `ENOENT` / `import.meta.dirname` | 异步文件读写（`recursive: true` 逐层建目录、`force: true` 忽略不存在）、跨平台路径拼接拆解、进程号与唯一随机 UUID、文件不存在错误码与 Node 22 当前文件目录路径 | 冷启动精准识别 `ENOENT` 返回空数据，严禁一刀切静默吞错；并发写临时文件需加 `process.pid` + `randomUUID()` 防踩踏 |
| `L10` | 持久化、原子写入与 UTF-8 编码 | Persistence / Atomic Write / `fsync` / `utf8` | 持久化指数据落盘长期保存；原子写入先写唯一 `.tmp` 再 `rename` 替换目标并在失败时清理残留；`fsync` 是数据库防断电刷盘指令；`utf8` 是通用多语言文本编码 | 读写文本 JSON 统一显式传 `"utf8"` 防止乱码；`catch` 须清理孤儿 `.tmp` 文件 |
| `L10` | 去重集合、遍历回调与捕获变量 `unknown` 检查 | `Set` / `Array.prototype.forEach` / `useUnknownInCatchVariables` | `Set<T>` 是内置自动去重集合（`.has`/`.add` 极速查重）；`.forEach` 按下标顺序遍历数组；`useUnknownInCatchVariables` 是 `strict` 开启的 `catch` 变量默认 `unknown` 规则 | `catch (error)` 遇到 `TS18046` 严禁强转 `any`，应使用 `typeof`/`in`/`instanceof` 安全收窄 |
| `L11` | 模块化、ESM 具名/默认导出与死代码消除 | Module / ESM (Named Export / Default Export) / Tree-Shaking | 按职责拆分独立文件并通过 `export`/`import` 协作的现代标准；具名导出锁死名字，默认导出每文件最多 1 个；Tree-Shaking 自动裁除未用代码 | 企业业务代码一律优先用具名导出以利重命名重构与静态消除；仅框架配置文件按约定用 `export default` |
| `L11` | 循环依赖与桶文件 | Circular Dependency / Barrel File | A 文件导入 B 同时 B 又反导 A 形成的初始化死环叫循环依赖；专门批量转发整个文件夹的 `index.ts` 叫桶文件 | 坚持分层单向无环拓扑，克制滥用桶文件，避免触发运行时初始化前访问报错与拖慢类型检查 |
| `L11` | 类、构造函数、实例化与继承 | `class` / `constructor` / `new` / `extends` / `super` / `this` | 批量造自带字段与方法对象的模板；`new` 实例化、`constructor` 初始化、`this` 指当前对象、`extends` 继承父类、`super` 调父类初始化 | 在子类 `constructor` 中必须先调用 `super(...)` 才能访问 `this`；Phase 1 仅在自定义错误类中使用最小类继承 |
| `L11` | 自定义错误类、错误链与范围错误 | Custom Error Class / `Error.cause` / `RangeError` | 继承内置 `Error` 并附带 `code` 的专属异常类；`{ cause }` 挂载底层原始异常防排障断线；`RangeError` 是内置范围越界错误类 | 包装重抛异常时务必透传 `cause` 并改写 `this.name`，满足 `exactOptionalPropertyTypes` 时仅在 `cause !== undefined` 时传对象 |
| `L11` | 可预期业务错误 vs 不可恢复系统异常 | Domain Error vs System Exception | 用户输错金额、缺参等常规分支叫业务错误（走 `Result<T, E>`）；权限崩溃、契约违背等意外中断叫系统异常（`throw` 自定义错误类） | 是否算可预期取决于架构层级；顶层入口通过 `instanceof` 统一收口未预期异常并设置非零退出码 |
| `L11` | 静默吞错 | Swallowing Errors | 在 `catch` 块里什么都不做或胡乱返回空默认值，把真实系统故障偷偷藏起来的高危反模式 | 绝不写空 `catch {}` 或把损坏文件伪装成空数组，否则极易静悄悄覆盖丢失用户数据 |
| `L11` | 单元测试与 Vitest | Unit Test / Vitest | 针对单个纯函数或独立小模块编写的自动化质检脚本；Vitest 是本教程锁定的现代高速 TS/ESM 测试框架 | 原生零配置支持 TS 与 ESM，语法与 Jest 高度兼容；改动代码后 1 秒内全量回归护航 |
| `L11` | 测试套件、测试用例与断言匹配器 | `describe` / `it` / `expect` / Matcher | `describe` 给测试分组，`it` 定义具体检查项，`expect(实际).匹配器(预期)` 自动核对输出（如 `toContain`/`toHaveLength`/`toBeUndefined`） | 测试名称用清晰业务句子描述预期行为，失败时一眼就能定位坏了哪条规则 |
| `L11` | AAA 测试三段式 | Arrange-Act-Assert | 编写清晰单测的黄金结构：准备输入（Arrange）→ 调用被测目标（Act）→ 核对输出结果（Assert） | 一条测试用例尽量聚焦验证 1 个核心行为，避免把准备、多次操作与杂乱断言混成一团 |
| `L11` | 引用匹配、深层值匹配与异常匹配 | `toBe` (`Object.is`) / `toEqual` / `toStrictEqual` / `toThrow` / `rejects` | `toBe` 按 `Object.is` 测原始值或同一引用，`toEqual`/`toStrictEqual` 深层核对对象数组内容，`toThrow`/`rejects` 测同步与异步报错 | 测对象误用 `toBe` 会报视觉无差异失败；同步抛错须包箭头函数 `expect(() => fn()).toThrow()`，异步异常必写 `await` |
| `L11` | 测试生命周期钩子与沙盒隔离 | `beforeEach` / `afterEach` / Test Isolation / `node:os` `tmpdir` / `mkdtemp` / `readdir` | 每条用例前后自动执行准备与清理的钩子；配合系统临时目录 `mkdtemp` 建独立沙盒并用 `readdir` 核对无残留文件 | 多条文件读写单测严禁共用固定文件路径，务必在 `afterEach` 中用 `rm(..., { recursive: true, force: true })` 清场 |
| `L11` | 边界条件测试、日期滚月陷阱与字典序 | Boundary Testing / `Date.UTC` / Date Rollover / Lexicographical Order / `RegExp.exec` | 卡住 `0`/闰年/越界/临界等号的测试法；JS `Date.UTC(2026, 1, 30)` 会静默滚到 3 月 2 日；等宽 `YYYY-MM-DD` 字典序与时间先后一致 | 校验日期不可只看 `Invalid Date`，须用 `Date.UTC` 反向核对年/月/日；`.exec()` 提取正则分组，`.toISOString()` 转国际时间串 |
| `L11` | 测试驱动排错与测试覆盖率 | Test-Driven Bugfix / Code Coverage | 遇 Bug 先写稳定复现它的红灯单测再修代码变绿；覆盖率统计代码行或分支被测试执行过的比例 | 低覆盖率是很好的盲区雷达，但 100% 覆盖率不等于零 Bug，切忌为凑数字写空壳断言 |
| `L11` | 永真测试与假绿灯 | Tautological / Vacuous Test | 永远不会失败或未真正核验业务结果的空壳测试（如只写 `toBeDefined`、照抄源码算预期值或异步漏写 `await`） | AI 写单测头号高危隐患；可用“故意改坏业务符号看测试是否标红”做反向检验 |
| `L11` | 命令行参数、输出流、可选链与辅助工具 | `process.argv` / `process.exitCode` / `stdout` / `stderr` / `console.error` / `?.` / `ReadonlySet` / `as const` / `Object.getPrototypeOf` / 依赖参数注入 | `process.argv.slice(2)` 取终端参数、`stdout`/`stderr` 分流正常与错误输出、`?.` 防空崩溃、`ReadonlySet` 只读集合、`as const` 锁字面量、`getPrototypeOf` 查原型、把外部 I/O 改经参数传入便于单测 | 通过 `CliIo` 参数注入取代写死 `console.log`，无需启动子进程即可毫秒级测试整条 CLI 交互链路（Phase 4 将升维为完整 DI） |
| `L12` | HTML 与 CSS | HTML (HyperText Markup Language) / CSS (Cascading Style Sheets) | HTML 用尖括号语义标签（如 `<header>`、`<section>`、`<article>`、`<ul>`/`<li>`、`<div>`/`<span>`）搭出网页内容骨架；CSS 用规则给骨架设置颜色、间距与排版样式 | 类似房子的毛坯结构（HTML）与软装刷漆图纸（CSS）；注意在 JSX 里改写样式要用 `className` 而非原生 HTML 的 `class` |
| `L12` | DOM 树与节点 | DOM Tree / Node | 浏览器把嵌套的 HTML 标签和文字解析后，在内存中建成的“倒挂家族树”对象，树上每个分支或叶子都是节点 | 类似餐厅活页菜单架上的每张菜品卡片；频繁在循环里读写 DOM 会引发严重性能开销 |
| `L12` | CSSOM 与渲染树 | CSSOM / Render Tree | 浏览器把 CSS 样式表解析成的样式规则树叫 CSSOM；DOM 树与 CSSOM 合并并去掉隐藏节点后形成的待绘制清单叫渲染树 | 只有真正进入渲染树的可见节点才会被浏览器计算位置与绘制像素 |
| `L12` | 重排与重绘 | Reflow (Layout) / Repaint | 元素宽高或位置改变导致浏览器重新计算整个页面几何排版叫重排（贵）；仅改颜色背景等不影响位置的外观叫重绘（较便宜） | 类似菜单加新菜导致后面全页重排 vs 只给旧菜贴彩色贴纸；现代前端靠 React 协调减少无效重排 |
| `L12` | 跨站脚本攻击与 HTML 转义 | XSS / HTML Escaping | 攻击者把 `<script>` 等恶意代码伪装成普通文字塞进网页偷跑叫 XSS；把 `<`/`>`/`"` 自动换成 `&lt;`/`&gt;`/`&quot;` 当纯文本显示叫转义 | 严禁直接拼接不可信 HTML 字符串或随意使用 `dangerouslySetInnerHTML`，React `{}` 默认自动转义防 XSS |
| `L12` | 声明式 UI 与 `UI = f(state)` | Declarative UI | 放弃“找到某节点再手动改文字”的碎步操作，而是把整张界面写成“输入当前数据状态、输出画面描述”的纯函数映射 | 类似 Excel 公式表：只改源头数据，所有联动区域自动一次重算，从根上消灭状态与界面撕裂 |
| `L12` | React 与函数组件 | React / Function Component | 当今企业主流声明式前端 UI 库；现代函数组件就是名称首字母大写、接收 `props` 并返回 JSX 描述的普通 TS 函数 | 组件名必须首字母大写（如 `HabitCard`），编译器靠首字母大小写区分自定义组件与原生 HTML 标签 |
| `L12` | JSX / TSX 与自动 JSX 运行时 | JSX / TSX / `react-jsx` | 允许在 JS/TS 里用类似 HTML 标签写界面结构的语法糖（TS 版后缀 `.tsx`）；`react-jsx` 编译期自动注入 `jsx()` 调用 | 浏览器并不直接认识 JSX；注意样式用 `className` 而非 `class`，大括号 `{}` 里只能放表达式不能放 `if`/`for` 语句 |
| `L12` | React 元素、虚拟 DOM 与 `Symbol` 防伪标签 | `ReactElement` / Virtual DOM / `Symbol` / `$$typeof` | JSX 编译执行后产出的轻量纯 JS 对象图纸（含 `type`/`key`/`props`），整棵树称虚拟 DOM；`Symbol` 是不可被 JSON 伪造的唯一防伪标记 | React 19 用 `Symbol(react.transitional.element)` 识别合法元素，阻断伪造 JSON 注入攻击 |
| `L12` | 协调、挂载与根节点 | Reconciliation / Mounting / `createRoot` | `createRoot` 接管 `#root` 容器把组件树首次画成真实 DOM 叫挂载；后续数据变化时 React 对比新旧图纸局部打补丁同步真实 DOM 叫协调 | 让开发者既能享受 `UI = f(state)` 纯函数心智，又不必把整张网页推倒重建 |
| `L12` | 组件属性、单向数据流与对象参数解构 | `Props` / One-Way Data Flow / Parameter Destructuring / `private` | 父组件自上而下传给子组件的只读配置对象叫 `Props`，严禁子组件篡改（单向数据流）；常用 `({ a, b }: Props)` 解构取值；`private` 为类内部私有修饰符 | 类似总厨递给配菜员的塑封点菜单；给 `Props` 接口全标 `readonly` 可在编译期拦截篡改（`TS2540`） |
| `L12` | `ReactNode` 与 `children` 插槽 | `ReactNode` / `children` | `ReactNode` 是 React 允许渲染进 JSX 的全部合法内容联合类型；组件开闭标签之间包裹的内容会自动作为 `children` 属性传入 | 不可把普通对象直接塞进 `{}` 插槽，否则编译期报 `TS2322`（不满足 `ReactNode`） |
| `L12` | 列表渲染与唯一键 | List Rendering / `key` | 用 `.map()` 把数据数组批量转成 JSX 元素列表；`key` 是贴在最外层列表项上的稳定唯一身份标识 | 永远优先用业务主键（如 `item.id`）作 `key`，忌用会随增删移动的数组下标 `index`；子组件无法读取 `props.key` |
| `L12` | Vite、热模块替换与生产构建 | Vite / HMR / Bundle / `vite build` | 现代高速前端开发服务器与构建工具；开发时靠原生 ESM 按需转译与 HMR 秒级局部刷新，上线前 `vite build` 打包瘦身进 `dist/` | Vite 开发期为了秒开不做完整 TS 类型检查，提交与构建前仍必须运行 `tsc --noEmit`（`typecheck`） |
| `L12` | 单页应用与严格模式组件 | SPA (Single-Page Application) / `<StrictMode>` | 只有单份 `index.html` 宿主页、内容由 React 接管渲染的 Web 应用叫 SPA；`<StrictMode>` 是开发期自动体检护罩（生产零开销） | 挂载 `#root` 时应显式判空 `if (root === null) throw ...`，严禁偷懒用非空断言 `!` |
| `L12` | Tailwind CSS 与原子化工具类 | Tailwind CSS / Utility-First CSS | 直接在 `className` 组合短小单一职责样式类（如 `p-5`、`rounded-xl`、`grid`）的现代 CSS 框架（v4 仅需 `@tailwindcss/vite` + `@import "tailwindcss";`） | 避免传统手写海量 CSS 的命名冲突；动态百分比等行内样式用双大括号 `style={{ width: ... }}` 表达（外层 JSX 插槽 + 内层 JS 对象） |
| `L12` | 静态渲染、打包器解析与无障碍属性 | `renderToStaticMarkup` / `moduleResolution: "Bundler"` / ARIA (`role`/`aria-*`) / `data-*` | `renderToStaticMarkup` 同步产出静态 HTML 字符串；`Bundler` 交由 Vite 解析前端模块；`role`/`aria-*` 表达无障碍语义、`data-*` 存放自定义测试/数据标识 | 在 `L12` 用 `renderToStaticMarkup` 实现零浏览器依赖的确定性 Demo 与 Vitest 静态渲染断言 |
| `L13` | 组件状态 | Component State | 组件在多次渲染之间能够持久记住、且一旦更新就会自动通知 React 刷新界面的内部动态数据 | 区别于每次重跑就重置的普通 `let` 局部变量；改状态必须走 React 提供的更新入口 |
| `L13` | React 钩子与调用规则 | React Hook / Rules of Hooks | 以 `use` 开头、为函数组件挂接状态等能力的官方内置函数；必须只在组件最顶层按固定顺序调用 | 严禁把 `useState`/`useReducer` 放进 `if`、循环或提前 `return` 之后，否则会打乱底层槽位崩溃 |
| `L13` | `useState` 与状态设置函数 | `useState` / State Setter | 声明单个组件状态的 Hook，返回 `[当前状态, 更新预约函数]` 二元组（如 `const [count, setCount] = useState(0)`） | 初始化空数组或可空值时需显式写泛型实参（如 `useState<readonly HabitItem[]>([])`），避免推导成 `never[]` |
| `L13` | 重渲染与渲染快照 | Re-render / Render Snapshot | 状态更新后 React 重跑组件函数生成新图纸并局部刷新真实 DOM 叫重渲染；每帧里的 state 值都是定格不变的快照 | 类似电影胶片单帧照片：调用 `setCount(count + 1)` 后在当前回调里立刻 `console.log(count)` 打印的仍是旧快照 |
| `L13` | 闭包 | Closure | 内部函数（如事件回调）在出生那一刻随身打包记住外层那一帧作用域变量快照的机制 | 正因闭包锁住了当帧快照，同一帧回调里多次读 `count` 看到的永远是同一旧值（异步陈旧闭包详见 `L14`） |
| `L13` | 自动批处理与更新队列 | Automatic Batching / Update Queue | React 将同一事件内的多次状态预约依次入队，等事件结束后一次性合并结算并仅触发 1 次重渲染的机制 | 避免每次 `setState` 都零散重画页面导致性能浪费与中间半成品画面撕裂 |
| `L13` | 函数式更新器 | Functional Updater | 向 `setState` 传入 `(prev) => next` 回调函数，让 React 按更新队列里最新的待决值依次计算下一步状态 | 当新状态依赖前一次最新值（尤其是同一事件连加两次）时，必须用函数式更新器而非直接传快照值 |
| `L13` | `Object.is` 状态比较、跳过重渲染与结构共享 | `Object.is` / Bailout / Structural Sharing | React 用 `Object.is(旧, 新)` 对比状态，判定同引用或同值时直接跳过更新（Bailout）；不可变更新仅替换改动路径容器、复用未改兄弟对象称结构共享 | 原地 `.push()` 后传入同一数组引用会被 `Object.is` 静默忽略且埋下潜伏脏数据；务必配合 `readonly` 编译期防呆 |
| `L13` | 派生状态与冗余状态 | Derived State / Redundant State | 能由已有 `props` 或 `state` 在渲染期直接纯函数算出的值叫派生状态；重复另建一份 `useState` 抄存就是冗余状态 | 类似 Excel 自动公式格 vs 手抄小黑板；组件里消灭冗余 `useState` 是根治界面撕裂与 AI 坏习惯的头号纪律 |
| `L13` | 事件处理器、合成事件与受控输入 | Event Handler (`onClick`/`onChange`) / Synthetic Event / Controlled Input (`value`) / `type="button"` / `disabled` / `aria-pressed` / `htmlFor` | 响应点击或输入的回调函数叫事件处理器，接收 React 统一封装的合成事件（`event.target.value` 取输入值）；由 state 通过 `value`+`onChange` 全权掌控的输入框叫受控输入；`htmlFor` 在 JSX 中将 `<label>` 绑定至对应 `id` 输入框 | 传参回调务必包箭头函数 `onClick={() => fn(id)}`，误写 `onClick={fn(id)}` 会引发无限重渲染 `Too many re-renders`；非提交按钮显式标 `type="button"` |
| `L13` | 状态提升与回调上行 | Lifting State Up / Callback Props | 多个兄弟组件共享同一份数据时，把状态上移到共同父组件统一维护，Props 向下传数据、回调函数向上汇报意图 | 严格维持 React 单向数据流，绝不在子组件里各自私存互相撕裂的状态副本 |
| `L13` | `useReducer`、归约器、动作与派发 | `useReducer` / Reducer / Action / `dispatch` | 通过 `dispatch(action)` 提交可辨识联合指令单、由纯函数 `reducer(state, action)` 集中不可变算出新状态的 Hook | 复杂多动作强联动状态首选，配合 `assertNever` 可在编译期防漏写分支，且纯函数 Reducer 可脱离浏览器直接单测 |
| `L13` | 惰性初始化 | Lazy Initialization | 向 `useState(() => ...)` 或 `useReducer(reducer, arg, init)` 传入初始化工厂函数，确保初始计算仅在首次挂载执行 1 次 | 避免把高开销初始化逻辑或防御性拷贝白白在每次重渲染时重复执行 |
| `L13` | Fiber 节点与单向链表 | Fiber / Linked List | React 内部追踪每个组件实例与渲染进度的对象称 Fiber；其上按调用顺序首尾串联各个 Hook 状态槽的数据结构称单向链表 | 正因 Hook 靠链表顺序而非变量名认领，才存在“只能在组件最顶层按固定顺序调用 Hook”的硬性规则 |
| `L13` | 虚拟 DOM 测试环境、原型写入与事件派发 | `jsdom` / `act` / `Reflect.set` / `globalThis` / `IS_REACT_ACT_ENVIRONMENT` / `// @vitest-environment jsdom` / `querySelector` / `textContent` / `Object.getOwnPropertyDescriptor` / `HTMLInputElement.prototype` / `dispatchEvent` / Event Bubbling | `jsdom` 在 Node.js 模拟浏览器 DOM，`act` 同步提交更新；`querySelector`/`textContent` 查找并读取纯文本；纯 `jsdom` 测受控输入框时通过属性描述符取出原型原生 `value` 写入器设值，再用 `dispatchEvent` 派发冒泡（Bubbling）`input` 事件唤醒 React `onChange` | React 19 会覆写输入框实例的 `value` 追踪属性，直接 `input.value = ...` 不会触发受控 `onChange`；`L18` 引入 Testing Library 后可用 `userEvent.type` 简化 |
| `L13` | 常用数组判定/查下标与原地末尾弹出 | `Array.prototype.some` / `findIndex` / `pop` | `.some(fn)` 只要数组至少 1 项满足条件即返回 `true`；`.findIndex(fn)` 返回首个命中项下标（找不到返回 `-1`）；`.pop()` 原地删除并返回数组末尾项 | React 状态更新中严禁直接对状态数组调用 `.pop()` 等原地改写方法；`.some()` 常用于判断是否需要直接返回原 `state` 触发 Bailout |
| `L14` | React 副作用与外部系统 | React Side Effect / External System | React 组件在把画面算出来之外，需要与浏览器本地存储、定时器、键盘监听、网络接口等“React 管辖之外的世界”交互并保持同步的操作 | 类似餐厅菜单贴上墙后再同步到外卖平台；凡是纯靠 React 内部 `props`/`state` 就能算出的派生值，绝对不需要写副作用 |
| `L14` | `useEffect` 与依赖数组 | `useEffect` / Dependency Array / `EffectCallback` / `Destructor` | React 专用于在画面提交绘制后同步外部系统的 Hook；第二个参数数组列出它读到的组件变量，React 用 `Object.is` 逐项核对是否重同步 | 严禁直接写 `useEffect(async () => ...)`（会返回 `Promise` 违背 `EffectCallback` 报 `TS2345`）；严禁对依赖数组撒谎漏报变量 |
| `L14` | 陈旧闭包 | Stale Closure | 定时器或事件监听回调在旧渲染帧出生后，因依赖数组漏报而一直读着早已过期的旧快照变量的隐蔽缺陷 | 类似拿着第 1 帧老照片站岗的保安；修复正道是诚实补全依赖，或配合函数式更新器/`useRef` 解除过期绑定 |
| `L14` | 清理函数、组件卸载、内存泄漏与幂等 | Cleanup Function / Unmount / Memory Leak / Idempotency | `useEffect` 返回的收尾函数，在下次重新同步前与组件卸载（Unmount）时运行注销监听或定时器防泄漏；跑 1 遍和跑多遍结果一致称幂等 | 类似退房交房卡；漏写清理会导致监听器成倍叠加且组件卸载后继续幽灵空跑占用内存；`<StrictMode>` 开发期双跑即在检验清理幂等性 |
| `L14` | 浏览器事件监听与退订 | `window.addEventListener` / `removeEventListener` / `{ once: true }` | 向浏览器窗口订阅或退订全局事件的标准 API；传 `{ once: true }` 表示该监听最多触发 1 次后自动失效 | 在 `useEffect` 中务必成对编写，且 `removeEventListener` 必须传入同一个函数引用才能真正注销 |
| `L14` | 竞态条件 | Race Condition | 多个异步请求并发在途时，由于网速快慢不可控，较早发出的旧请求反而更晚到达并把较新请求结果覆盖掉的时序错乱 Bug | 类似先点的慢外卖最后送到，反手盖掉桌上刚吃上的新外卖；必须靠取消信号或 `cancelled` 标志位拦截旧回调 |
| `L14` | 防抖与单次/循环定时器清除 | Debounce / `clearTimeout` / `setInterval` / `clearInterval` | 高频输入等停顿再触发并用 `clearTimeout` 取消旧定时叫防抖；`setInterval` 每隔指定毫秒循环执行回调，必须配 `clearInterval` 停表 | 漏写 `clearInterval` 会导致卸载后循环定时器永远后台空跑；防抖无法拦截已在途请求，需与竞态取消搭配 |
| `L14` | 中止控制器、中止信号与网络请求 | `AbortController` / `AbortSignal` / `fetch` / `res.ok` / `res.json()` | `fetch(url, { signal })` 异步发网络请求，`res.ok` 判 HTTP 2xx 成功，`res.json()` 异步解 JSON；`AbortController` 调 `.abort()` 置 `signal.aborted` 为 `true` 并中止任务 | 真实 `fetch` 被 `abort()` 会 reject `AbortError`，须在 `catch` 用 `signal.aborted` 区分主动取消与真实网络故障，严禁空 `catch` 吞错 |
| `L14` | 自定义 Hook | Custom Hook | 名字严格以 `use` 开头、内部可组合调用 `useState`/`useEffect`/`useRef` 等 Hook 的普通函数，用于复用“带状态与同步逻辑的配方” | 复用的是逻辑配方而非共享同一份数据！两个组件各调一次同一 Hook 拥有彼此独立的状态槽 |
| `L14` | 引用容器 | `useRef` / `RefObject` | 返回 `{ current }` 可变盒子的 Hook（官方类型 `RefObject<T>`）：修改 `.current` 绝不触发重渲染，且跨渲染保持同一引用 | 两大核心用法：① 贴在 JSX `ref={...}` 操控真实 DOM（如 `.focus()`）；② 暂存最新回调避免事件监听反复拆装 |
| `L14` | 记忆化回调 | `useCallback` | 按依赖数组缓存函数引用的 Hook，依赖未变时返回同一个函数门牌号，避免下游把回调放进依赖数组时误判变化 | 不要无脑给所有小函数套 `useCallback`，优先用于暴露给外部的自定义 Hook 返回函数或稳定 `dispatch` 包装 |
| `L14` | 浏览器本地存储、跨标签事件与会话存储 | `localStorage` (`getItem`/`setItem`/`removeItem`) / `StorageEvent` / `storageArea` / `sessionStorage` / `QuotaExceededError` | 浏览器按域名隔离的持久化字符串抽屉（用 `getItem`/`setItem`/`removeItem` 读写删）；同源他页修改触发 `storage` 事件，可用 `storageArea` 过滤仅关页即清的 `sessionStorage`；空间满抛 `QuotaExceededError` | 属于不可信外部输入边界！严禁 `JSON.parse() as T` 裸奔，读取须经运行时守卫校验且读写删均须 `try...catch` 兜底 |
| `L14` | 键盘事件、事件目标、修饰键与焦点控制 | `KeyboardEvent` / `EventTarget` / `HTMLElement` / `tagName` / `ctrlKey` / `metaKey` / `altKey` / `preventDefault` / `isComposing` / `document.activeElement` / `.focus()` / `.blur()` / `isContentEditable` / `<kbd>` | `keydown` 回调收 `KeyboardEvent`，`EventTarget` 用 `instanceof HTMLElement` 收窄后读大写 `tagName` 与 `isContentEditable` 判输入态；`ctrlKey`/`metaKey`/`altKey` 判系统修饰键；`preventDefault` 拦截默认行为；`isComposing` 判中文拼字；`activeElement`/`.focus()`/`.blur()` 控焦点；`<kbd>` 展示按键 | 写全局快捷键必须跳过可编辑元素、修饰键与中文输入法拼字态，并在 `useEffect` 清理函数中 `removeEventListener` |
| `L14` | 提交阶段、浏览器绘制与严格整数/`void` 表达式 | Commit Phase / Browser Paint / `Number.isInteger` / `void` Operator / `Array.prototype.splice` | React 把新虚拟 DOM 写入真实 DOM 称提交阶段，随后浏览器绘制像素到屏幕，`useEffect` 在绘制后异步执行；`Number.isInteger` 判整数；`void expr` 显式丢弃表达式返回值；`.splice` 原地裁剪数组 | 正因 `useEffect` 在绘制后运行才不会卡死画面；写 `void promise.then(...)` 可向阅读者与严格检查器明示“刻意不 await 该副作用承诺” |
| `L15` | 组件拆分粒度、上帝组件与 Props 爆炸 | Component Granularity / God Component / Props Explosion | 切分组件大小的尺度称拆分粒度；把过多职责和十几个布尔配置开关全塞进单个巨型组件里导致极难维护的现象称上帝组件与 Props 爆炸 | 当通用组件出现第 4 个控制内部长相的 `showXxx`/`hasYyy` 开关时，应立刻停手改用组合插槽 |
| `L15` | 组合模式、组合优于继承、插槽组合与 UI 原语 | Composition Pattern / Composition over Inheritance / Slot Composition / UI Primitive | 通过 `children` 与命名 `ReactNode` 插槽（如 `header`/`footer`/`actions`）把无业务耦合的基础零件（UI 原语）像乐高一样拼出复杂界面的架构思维 | 区别于层层类继承；UI 原语不仅管外观壳子，还应集中封装无障碍语义、键盘关闭等通用交互 |
| `L15` | 泛型组件与 TSX 尖括号逗号防歧义 | Generic Component / `<T,>` Trailing Comma in TSX | 携带类型参数 `<T>`、能零 `any` 复用同一套界面骨架的 React 函数组件；`.tsx` 中写无约束箭头泛型需写成 `<T,>` 避免被误判为 JSX 标签 | 企业代码优先写标准函数声明 `export function DataTable<T>(...)`，天然规避 `TS17008` 语法歧义 |
| `L15` | 渲染属性模式与列定义契约 | Render Prop / `ColumnDef<T>` | 把“如何把数据画成局部界面”写成回调属性（如 `renderCell: (row: T) => ReactNode`）交给通用组件调用的模式；表格中描述列头与渲染规则的泛型蓝图叫列定义 | 配合 `DataTable<T>` 可让同一张表格零改动安全复用在完全不同的业务行类型上，写错字段当场报 `TS2339` |
| `L15` | 属性逐层透传 | Prop Drilling | 外层数据为了送达深层子组件，被迫穿过中间多层完全不用该数据的“传话筒”组件层层转发 Props 的繁琐现象 | 仅传 1–2 层时直接传 Props 或用 `children` 组合更清晰，切忌为了省一层 Props 就滥建全局 Context |
| `L15` | React 上下文、`createContext`、`Provider` 与 `useContext` | React Context / `createContext` / Context Provider / `useContext` | React 跨层级直达共享频道：`createContext` 建频道，外层用 `<Ctx value={...}>`（旧写法 `<Ctx.Provider>`）广播，深层用 `useContext` 接收 | 永远把默认值设为 `null` 并配自定义哨兵 Hook（`if (ctx === null) throw ...`），严禁编造假空函数默认值 |
| `L15` | Context 拆包与读写分离 | Context Splitting / State-Actions Separation | 把不同更新频率的数据以及“会变的 State”与“引用永恒稳定的 Actions”拆进不同 Context，阻止局部变化牵连无关组件重渲染 | 原生 `useContext` 不支持字段级订阅，哪怕只解构其中 1 个属性，只要整个 `value` 对象换新引用就会重渲染 |
| `L15` | 记忆化值、组件记忆化、引用稳定性与浅比较 | `useMemo` / `React.memo` / Referential Stability / Shallow Comparison | `useMemo` 在依赖未变时复用旧对象引用保持引用稳定性；`React.memo` 对 Props 逐项做 `Object.is` 浅比较，未变则跳过父子连带重渲染 | Context 拆包必须配 `useMemo` 稳住对象 `value` 引用；`React.memo` 挡不住组件内部订阅的 Context 变化广播 |
| `L15` | 模态弹窗、遮罩层、冒泡阻断与唯一标识钩子 | Modal / Backdrop / `event.stopPropagation()` / `useId` / `role="dialog"` / `role="presentation"` / `aria-modal` / `aria-labelledby` | 浮在页面上方需优先处理的对话窗与半透明幕布；`stopPropagation` 防内部点击冒泡误关弹窗；`useId` 生成唯一 ID 关联 `aria-labelledby` | 弹窗打开时要记得暂停外层同键快捷键（如筛选栏 `Esc`），防止关闭弹窗时误清空用户筛选条件 |
| `L15` | 原生下拉选择框与合成变更事件 | `<select>` / `<option>` / `HTMLSelectElement` / `ChangeEvent` | 浏览器原生下拉选择菜单与选项元素，以及 React 为 `<select onChange>` 提供的强类型变更事件 `ChangeEvent<HTMLSelectElement>` | `event.target.value` 运行时永远只是宽泛 `string`，严禁写 `as T` 强转，须用 `options.find(...)` 白名单收窄 |
| `L15` | 语义化表格标签与读屏专用类 | `<table>` / `<thead>` / `<tbody>` / `<tr>` / `<th>` / `<td>` / `<caption>` / `scope="col"` / `sr-only` | 表达二维数据表表头、表身、行、列头、数据格与标题的标准 HTML 语义标签；Tailwind `sr-only` 视觉隐藏但保留屏幕阅读器朗读 | 数据列表视图优先使用完整语义化表格标签而非全篇 `<div>`，兼顾键盘浏览与读屏无障碍规范 |
| `L15` | 动态 JSX 标签变量、JSX 属性展开与 `React DevTools` | Dynamic JSX Tag / JSX Props Spread (`{...obj}`) / `React DevTools` | 把标签名存进首字母大写变量（如 `const Component = as`）动态渲染不同语义标签；`{...obj}` 将对象键值对批量展开为标签属性；`React DevTools` 是官方浏览器扩展调试器，可高亮追踪组件重渲染 | 动态标签变量必须首字母大写，否则 JSX 编译器会当作字面量 HTML 标签；属性展开宜配合 ``Record<`data-${string}`, string>`` 收缩范围防污染 DOM |
| `L15` | React 片段与常用集合/测试辅助工具 | Fragment (`<>...</>`) / `Array.from` / `.entries()` / `querySelectorAll` / `.trim()` / `onUncaughtError` / `` `data-${string}` `` / `vi.fn` / `toHaveBeenCalledTimes` / `toHaveBeenCalledWith` / `toBeNull` | `<>...</>` 并列包裹节点不增 DOM；`Array.from`/`.entries()`/`querySelectorAll` 转数组并遍历节点；`.trim()` 去首尾空格；`onUncaughtError` 接管未捕获渲染错误；`` `data-${string}` `` 约束自定义属性键；`vi.fn` 与调用断言验证回调行为 | 写 `vi.fn` 模拟回调后要断言具体调用次数与入参（含非法输入不被调用的反向边界），杜绝空壳永真测试 |
| `L16` | 受控表单与非受控表单 | Controlled Form vs Uncontrolled Form | 受控表单由 React `useState` 逐字接管输入并触发重渲染；非受控表单让原生 DOM 保管输入草稿，仅在校验或提交时顺 `ref` 采集 | 单个简单搜索框可用受控；中大型多字段复杂表单优先选非受控架构，且绝不可同时给同一输入框写受控 `value` 与 `register` |
| `L16` | React Hook Form 与 `useForm` | React Hook Form (RHF) / `useForm` | 基于非受控 `ref` 订阅机制的主流 React 企业级表单库；`useForm<T>()` 是初始化表单状态机与操作工具的核心 Hook | 在 Node `jsdom` 测试/Demo 中导入 `react-hook-form` 前需先挂载全局 `window`/`document`，避免模块加载期误判为非浏览器环境 |
| `L16` | 字段注册、提交流程包装器、表单状态与重置 | `register` / `handleSubmit` / `formState` (`errors`/`isSubmitting`/`isDirty`) / `reset` | `register` 挂接 DOM 输入框，`handleSubmit(onValid)` 拦截刷新并在校验通过后交付数据，`formState` 暴露错误与状态，`reset` 一键重置初始值 | 按需解构 `formState` 字段可保持订阅最小化；复用弹窗在新建与编辑间切换时必须调用 `reset` 清除旧草稿与报错 |
| `L16` | 校验解析器与 Zod 适配器 | Validation Resolver / `zodResolver` (`@hookform/resolvers/zod`) | 衔接 React Hook Form 与外部校验库的桥梁，`zodResolver(schema)` 将 Zod 校验错误自动映射至各字段的 `formState.errors` | 搭配 `z.infer<typeof schema>` 实现编译期类型与运行时校验规则的单一真相源 |
| `L16` | 字段路径类型与表单值基类 | `Path<T>` / `FieldValues` | React Hook Form 内置泛型约束，将 `register` 与 `errors` 允许的字段名锁死在表单类型 `T` 的合法键路径白名单内 | 拼错字段名会在编译期立刻触发 `TS2345`，彻底消灭提交后默默丢字段的低级故障 |
| `L16` | 跨字段联动校验与自定义错误码 | Cross-Field Validation / `z.ZodIssueCode.custom` / `path` | 在 Zod `.superRefine` 中同时核验多个字段间的业务不变量（如确认密码一致、频率与天数匹配），并用 `path` 指定报错归属字段 | 忘记写 `path` 会导致错误挂在表单根节点而在目标输入框下方不可见；`.superRefine` 仅在内层单字段全部合法后运行 |
| `L16` | 数字值转换与 Schema 输入/输出类型 | `valueAsNumber` / `z.input` / `z.output` / `z.coerce` / `Number.NaN` | `register(name, { valueAsNumber: true })` 将数字输入框文本转为数字（空框转 `Number.NaN`）；`z.input` 与 `z.output` 区分校验前后类型 | 配合 `z.number({ invalid_type_error })` 让 `z.input`/`z.output` 保持一致；慎用 `z.coerce.number()` 以防空字符串被偷偷转成 `0` |
| `L16` | 局部字段监听、编程设值与受控桥接 | `useWatch` / `watch` / `control` / `setValue` / `getValues` / `Controller` | `useWatch` 配合 `control` 精准订阅单个字段实现局部联动；`getValues` 静默取值，`setValue` 编程改值；`Controller` 桥接无原生 `ref` 控件 | 严禁在大型表单顶层无参调用 `watch()`，否则等于订阅全部字段击键而退回全量重渲染 |
| `L16` | 动态字段数组、稳定行键与数组根错误 | `useFieldArray` / `fields` / `append` / `remove` / `field.id` / `errors.<array>.root` | 专管动态增删表单列表项的 RHF Hook，要求数组项为对象并注入稳定唯一键 `field.id`；整组数组级报错（如超最大条数）挂在 `errors.<数组名>.root` 上 | 渲染列表的 `key` 必须写 `field.id`（严禁 `key={index}` 防删行错位），`register` 与错误路径才用 `index`；数组条数超限提示需读 `?.root?.message` |
| `L16` | 表单无障碍与原生表单语义标签 | Form a11y / `noValidate` / `aria-invalid` / `aria-describedby` / `<form>` / `<textarea>` / `<fieldset>` / `<legend>` / `placeholder` / `type="submit"` / `type="password"` | `<form noValidate>` 接管原生气泡，`<textarea>` 为多行框，`type="password"` 自动掩码遮挡密码，`<fieldset>`/`<legend>` 分组说明，`aria-invalid` 与 `aria-describedby` 语义连线错误提示 | 普通功能按钮须显式写 `type="button"` 防误触提交；前端表单校验保障体验，后端仍须做独立二次校验 |
| `L16` | 表单校验时机策略与用户体验 | Validation Mode (`mode` / `reValidateMode`) / UX (User Experience) | 用户使用产品时的流畅度与心理感受称用户体验（UX）；`useForm` 用 `mode` 控制首次报错时机（默认 `onSubmit`），用 `reValidateMode` 控制报错后实时重验消红时机（默认 `onChange`） | 推荐“晚报早消”默认策略：首次提交前不打断输入，报错后用户一改对就立刻消红 |
| `L16` | 代理对象与按需读取订阅 | `Proxy` (`get` Trap) | JavaScript 内置的对象“前台总机”包装器，可在代码读取任意属性（`get` 拦截）时悄悄登记“谁读过哪个字段” | RHF 用 `Proxy` 包裹 `formState`，因此按需解构 `{ errors }` 只订阅 `errors` 变化，避免无关状态引发多余重渲染 |
| `L16` | 严格约束运算符、枚举校验与 DOM/测试工具 | `satisfies` / `z.enum` / `Element` / `ParentNode` / `HTMLFormElement` / `Event` / `.getAttribute()` / `crypto.randomUUID` / `Date.now` / `Math.random().toString(36)` / `toMatchObject` / `not.toHaveBeenCalled` | `satisfies` 体检类型而不拓宽字面量；`z.enum` 校验字符串枚举白名单；`Element`/`ParentNode`/`HTMLFormElement`/`Event`/`.getAttribute()` 用于类型安全的 DOM 查询、事件派发与读取 HTML 属性；`crypto.randomUUID` 生成唯一 ID（兜底用 `Date.now()` 当前毫秒时间戳加 `Math.random().toString(36)` 把 0–1 随机小数转为 36 进制字母数字串）；`toMatchObject`/`not.toHaveBeenCalled` 验证对象子集与零误调用 | 优先用 `as const satisfies readonly T[]` 同时获得编译期枚举核对与精确字面量元组 |
| `L17` | 客户端路由、History API 与 SPA 回退 | Client-Side Routing / History API (`history.pushState` / `popstate`) / SPA Fallback / Deep Link | 在单页应用内用 JS 改地址栏并切换 React 组件树而不刷新整页的机制；深链（直接输入完整路径）刷新时需服务器回退返回 `index.html` | 站内跳转务必用 `<Link>`/`<NavLink>`，误写原生 `<a href>` 会触发整页刷新清空内存缓存与状态 |
| `L17` | React Router v7 路由核心组件 | React Router v7 / `BrowserRouter` / `MemoryRouter` / `<Routes>` / `<Route>` | React 生态主流路由库；`BrowserRouter` 绑定浏览器地址栏，`MemoryRouter` 在内存模拟路径（专用于测试），`<Routes>` 匹配并渲染对应 `<Route>` | 任何 `<Routes>`、`<Link>` 与路由 Hook 都必须包裹在 `<Router>` 内部，否则抛出上下文缺失异常 |
| `L17` | 嵌套布局、子路由出口与索引路由 | Nested Layout / `<Outlet />` / `index` Route | 多页面共用同一外层顶栏/导航壳子，父组件用 `<Outlet />` 预留子路由展示窗口，`index` 指定父路径下的默认首页 | 漏写 `<Outlet />` 不会报编译错，却会让所有子页面静默消失变成空白，是最常见的路由隐形坑 |
| `L17` | 导航链接、位置钩子与编程式导航 | `<Link>` / `<NavLink>` / `isActive` / `end` / `useLocation` / `useNavigate` | 无刷新跳转链接（`NavLink` 自动提供 `isActive` 激活态，根路径需加 `end` 防前缀误匹配）；`useLocation` 读当前 `pathname`，`useNavigate` 用于代码跳转 | 按钮回调或表单提交后跳转用 `useNavigate()`，普通可见跳转优先用声明式 `<Link>` 兼顾无障碍与右键新标签打开 |
| `L17` | 动态路由参数与通配兜底路由 | Dynamic Route Parameter (`:param`) / `useParams` / Wildcard (`*`) / HTTP `404` | 路径中用 `:habitId` 匹配同类详情 ID 并以 `useParams()` 取出；`path="*"` 接住所有未匹配 URL 展示友好 404（资源未找到）页面 | `useParams` 泛型仅作编译提示，占位符名与解构名须完全一致，且组件必须把参数当 `string | undefined` 判空兜底 |
| `L17` | 客户端状态与服务端状态 | Client State vs Server State | 客户端状态由浏览器独占、同步可控（如弹窗开关、筛选词）；服务端状态保存在远端或异步仓库中，需异步获取、会过时且多组件共享 | 不要把接口拉来的服务端数据再抄存一份进本地 `useState`，否则会制造双真相源撕裂与过期缓存 |
| `L17` | TanStack Query、查询客户端、获取钩子与查询键工厂 | TanStack Query v5 / `QueryClient` / `<QueryClientProvider>` / `useQueryClient` / `queryKey` / Query Key Factory | 现代 React 服务端状态缓存标准库；`QueryClient` 为中央缓存仓库，`useQueryClient()` 在组件内获取该实例，`queryKey` 是缓存门牌号数组，集中用工厂对象防拼错 | 严禁在组件渲染体里每次 `new QueryClient()`；每个单元测试应新建独立 `QueryClient` 并在结束时 `.clear()` 防串味 |
| `L17` | 新鲜期、回收期、查询钩子与静默刷新 | `staleTime` / `gcTime` / `useQuery` / `queryFn` / `enabled` / `initialData` / `initialDataUpdatedAt` / `getQueryState` / `retry` / `isPending` / `isFetching` / `isError` / `refetch` / Stale-While-Revalidate | `staleTime` 管保鲜免请求，`gcTime` 管无人订阅后销毁；`initialDataUpdatedAt` 配合 `getQueryState` 继承旧缓存真实时间戳；陈旧缓存先秒显再后台静默刷新 | `gcTime` 在 v4 旧版曾叫 `cacheTime`；用列表缓存预热详情页时务必传 `initialDataUpdatedAt`，防止把旧数据误当全新缓存 |
| `L17` | 变更操作、缓存失效与乐观更新回滚 | Mutation / `useMutation` / `mutationFn` / `mutate` / `mutateAsync` / `invalidateQueries` / Optimistic Update / Rollback / `onMutate` / `cancelQueries` / `getQueryData` / `setQueryData` / `onSuccess` / `onError` / `onSettled` | 专管增删改写操作；`onSuccess` 在成功后同步缓存，乐观更新先取消在途查询、拍照留底并 0ms 改缓存，失败在 `onError` 还原快照，收尾在 `onSettled` 失效校准 | 乐观更新写详情缓存前须确认原详情缓存已存在，防止失败回滚后在未挂载详情键上残留幽灵数据 |
| `L17` | 异步仓库模式、CRUD 与 REST API | Repository Pattern / Async Repository / CRUD / REST API | 把数据增删改查（CRUD：Create/Read/Update/Delete）封装成统一异步接口层，解耦 UI 页面与 `localStorage` 或未来标准 HTTP 资源接口（REST API）细节 | 配合哨兵 Context 注入可在单元测试中一键替换为模拟 500 故障替身，未来切真实后端接口几乎零改动 |
| `L17` | 错误边界、降级视图与服务端错误码 | Error Boundary / Fallback UI / Retry / HTTP `500` / `503` | 拦截未预期异常防止整页白屏并展示兜底界面与重试入口的容错防线；HTTP `500` 表示服务端内部错误，`503` 表示服务暂不可用 | 常规 React 渲染 Error Boundary 捕不到异步 Promise 故障，查询与写操作错误需用 `isError`/`refetch` 与 `mutation.error` 显式承接 |
| `L17` | 哈希表、观察者订阅与动态导入 | `Map<K, V>` / Hash Table / `QueryObserver` / Dynamic `import()` / `Parameters<T>` | `Map<K, V>` 是 JS 内置按键秒查的键值哈希表容器；`QueryObserver` 是 TanStack Query 挂载在缓存条目上的组件订阅者；`await import(...)` 可在代码执行到该行时再异步加载模块；`Parameters<T>` 提取函数参数元组类型 | 在 Node `jsdom` 实验里需先挂好 `window`/`document` 再用 `await import(...)` 加载前端库，避开静态 `import` 提前提升 |
| `L17` | 网址路径与鼠标点击事件模拟 | `URL` / `pathname` / `MouseEvent` (`button: 0` / `cancelable`) / Request Deduplication | `pathname` 是网址域名后的路径片段；测试 React Router 链接点击需派发左键（`button: 0`）可取消冒泡的 `MouseEvent`；同键并发合并称请求去重 | 仅触发普通 `Event` 无法满足 React Router 鼠标左键校验，测试 `<Link>`/`<NavLink>` 点击务必使用标准 `MouseEvent` |
| `L18` | React Testing Library 与实现细节 | React Testing Library (RTL) / Implementation Details | 倡导按真实用户视角验证界面交互行为的 React 测试库；用户看不见的内部变量名、状态方案或 CSS 类名称实现细节 | 拒绝靠 CSS 类名或组件内部 state 写测试，防止一重构就假红灯、无障碍损坏却假绿灯 |
| `L18` | 页面视图与查询三大家族 | `screen` / `getBy*` / `queryBy*` / `findBy*` / `AllBy*` | `screen` 代表渲染出的整张页面；`getBy` 同步必找（找不到报错）、`queryBy` 查不存在返回 `null`、`findBy` 异步等待出现（`AllBy*` 查多个） | 断言元素已消失必须用 `queryBy*`；等待异步接口或懒加载出现必须用 `await findBy*` 取代 `sleep` |
| `L18` | 查询优先级、无障碍名称、局部范围与测试专用属性 | Query Priority / Accessible Name / `getByRole` / `getByLabelText` / `within` / `data-testid` / `getByTestId` | 按真实用户识别方式从高到低找元素（`Role > LabelText > Text > TestId`）；`name` 是读屏可读的无障碍名称；`within` 缩小查找范围；`data-testid` 为无语义兜底属性 | 页面有多个同名按钮时，先定位所属卡片容器再用 `within(card).getByRole(...)` 精准操作，切忌滥用 `data-testid` |
| `L18` | 用户事件模拟器与底层事件派发 | `userEvent` / `userEvent.setup()` / `fireEvent` | `userEvent` 完整模拟人类聚焦、逐字输入与禁用态拦截的真实交互；`fireEvent` 仅单发底层 DOM 事件 | 测试用户点击与打字优先用 `userEvent.setup()`，避免 `fireEvent` 绕过 `disabled` 校验制造假绿灯 |
| `L18` | DOM 语义断言匹配器与真值断言 | `@testing-library/jest-dom` / `toBeInTheDocument` / `toBeDisabled` / `toBeEnabled` / `toHaveTextContent` / `toHaveValue` / `toHaveAttribute` / `toBeTruthy` | 为 Vitest `expect()` 扩展人话 DOM 语义断言（在场、禁用、文本、值、属性）；`toBeTruthy()` 仅粗略判断结果在 JS 里为真值 | 在 Vitest 中须引入 `@testing-library/jest-dom/vitest`；警惕只写 `toBeTruthy()` 不核对具体文案的空壳永真测试 |
| `L18` | 异步等待、测试清场、初始化脚本与脆弱测试 | `waitFor` / `cleanup` / `setupFiles` / `MutationObserver` / Flaky Test | `waitFor` 借助 DOM 变动监听（`MutationObserver`）与轮询等待异步断言成立；`cleanup` 用例后卸载 DOM；`setupFiles` 统一预加载测试配置；靠 `sleep` 时好时坏称脆弱测试 | 严禁在异步组件测试中手写 `setTimeout` 赌时序；配合 `afterEach(cleanup)` 彻底隔离用例 |
| `L18` | 接口拦截库、测试替身与延迟对象 | MSW (Mock Service Worker) / Test Double / Deferred / `vi.spyOn` / `mockReturnValue` / `mockRejectedValueOnce` / `mockResolvedValueOnce` | 测试替身在最外层数据边界替换真实依赖（MSW 在网络层拦截真实 `fetch`）；延迟对象暴露 `{ promise, resolve, reject }` 精确悬停异步在途态；`vi.spyOn` 监听方法调用 | 只在接口/Repository 最外层用替身，严禁把组件内部实现 Mock 掉沦为永真测试 |
| `L18` | 设计令牌、Tailwind `@theme`、`@layer base`、`:focus-visible`、`:is(...)` 与静态类名扫描 | Design Token / `@theme` / `--*` / `@layer base` / `:focus-visible` / `:is(...)` / Static Class Scanning | `@theme` 定义 `--*` 全局视觉设计令牌，`:is(...)` 合并多选择器并配 `:focus-visible` 统一键盘焦点环；Tailwind 打包前纯文本扫描完整工具类名 | 严禁动态拼接类名（``bg-${tone}-500``），多状态样式一律使用 `Readonly<Record<Tone, string>>` 静态映射表 |
| `L18` | Vite 客户端环境变量、`.gitignore` 与 Zod 转换校验 | `import.meta.env` / `VITE_` Prefix / `.env` / `.env.local` / `.gitignore` / `vite-env.d.ts` / `ImportMetaEnv` / `/// <reference>` / `.url()` / `.transform()` / `.refine()` | Vite 默认仅将 `VITE_` 公开变量静态替换进前端包；`.gitignore` 管 Git 忽略清单；`vite-env.d.ts` 补类型提示；Zod `.url()`/`.transform()`/`.refine()` 分别做网址校验、值转换与自定义规则 | `.gitignore` 挡不住带 `VITE_` 的密钥被打进前端包！公开变量仍须用 Zod 限制 `http:`/`https:` 与合法数值范围 |
| `L18` | 代码分割、懒加载与构建分包 | Code Splitting / `React.lazy` / `<Suspense>` / Chunk / `manualChunks` / `chunkSizeWarningLimit` / Rollup / Gzip / Bundle Budget | Rollup 将大包拆成多个按需加载小块（Chunk）；`React.lazy`+`<Suspense>` 懒加载非首屏路由，`manualChunks` 独立缓存稳定库，以 Gzip 体积设预算门禁 | 配合具名导出使用 `React.lazy` 时需 `.then(m => ({ default: m.Comp }))` 桥接；配置 `manualChunks` 需归一化 Windows 路径斜杠 |
| `L18` | 可缩放矢量图形、Web 标准与常用 JS/DOM 工具 | SVG / XML / W3C / `<svg>` / `<rect>` / `<line>` / `<text>` / `<g>` / `viewBox` / `FormEvent` / `closest()` / `document.title` / `Object.entries` / `Object.values` / `.startsWith()` / `.replaceAll()` | W3C 国际标准组织规范下的原生 XML 矢量绘图标签（支持 `role="img"` 无障碍）；`closest()` 向上找祖先、`document.title` 改页签标题、`Object.entries`/`Object.values`/`.startsWith()`/`.replaceAll()` 处理对象键值与字符串 | 自绘轻量 SVG 图表时务必对 0 值或空数组做分母防除零保护，并添加 `role="img"` 与 `aria-label` |
| `L19` | 客户端与服务端 | Client / Server | 主动发起网络请求索取或提交数据的程序叫客户端（如浏览器、`fetch`）；持续值班监听端口并回复数据的程序叫服务端 | 类似上门办业务的顾客与坐镇写字楼窗口的柜员；服务启动后终端停住不返回命令行是正常待客状态，不是死机 |
| `L19` | HTTP 协议、TCP 与无状态协议 | HTTP (`HTTP/1.1`) / TCP / Stateless Protocol | 架在可靠字节流通道 TCP 之上的标准化“网络快递单”通信规范；无状态指服务器默认不靠网线记忆上一单身份 | 每次请求必须自备完整路径、头信息与身份凭证，不能指望服务器“记得你 3 秒前刚点过什么” |
| `L19` | IP 地址、本地环回地址与端口号 | IP Address / Loopback (`127.0.0.1` / `localhost`) / Port / Ephemeral Port `0` | IP 是网络大楼门牌号（`127.0.0.1`/`localhost` 固定指本机），端口是 `0–65535` 办事窗口号，传 `0` 自动分配空闲临时端口 | 同一时刻两个程序不能抢同一端口（报 `EADDRINUSE`）；写自动化测试永远用端口 `0` 避免冲突 |
| `L19` | HTTP 报文结构与换行分隔 | HTTP Message (Request Line / Status Line / Headers / Body) / `CRLF` (`\r\n`) | 一次 HTTP 通信传输的完整包裹：首行定动作或状态码、头信息写键值对元数据、空行（`CRLF` 回车换行符）后正文装业务数据 | 请求头与请求体之间靠 `CRLF` 空行分隔；Node.js 会把 `req.headers` 的键名自动转为全小写便于读取 |
| `L19` | 媒体类型、查询字符串与百分号解码 | `Content-Type` / MIME Type / Query String / `URLSearchParams` / `decodeURIComponent` / `URIError` | `Content-Type` 声明正文格式（如 `application/json; charset=utf-8`）；`URLSearchParams` 解析 `?k=v` 查询串；`decodeURIComponent` 还原编码路径参数 | 调用 `decodeURIComponent` 必须套 `try...catch`，防止恶意畸形编码（如 `%E0%A4%A`）抛内置 `URIError` 炸毁服务 |
| `L19` | HTTP 请求方法、安全方法、HTTP 幂等性与协议标准 | HTTP Method (`GET`/`POST`/`PUT`/`PATCH`/`DELETE`) / Safe Method / HTTP Idempotency / `RFC 9110` | 规定资源操作意图的动词（`GET` 只读安全）；按现行 HTTP 官方标准文档 `RFC 9110`，幂等指重复发 N 次服务端最终状态一致（`GET`/`PUT`/`DELETE` 幂等，`POST` 非幂等） | 幂等看的是服务端最终数据状态，不要求每次返回状态码相同（如 `DELETE` 首次 `204`、再次 `404` 仍严格幂等） |
| `L19` | HTTP 状态码家族、长连接复用与常用响应头 | Status Code (2xx/3xx/4xx/5xx: `200`/`201`/`204`/`400`/`401`/`403`/`404`/`405`/`413`/`415`/`500`) / `Keep-Alive` / `Allow` / `Location` / `Connection: close` | 3 位数字回执分诊：2xx 成功、3xx 跳转、4xx 客户端传错或越权、5xx 服务端崩溃；HTTP/1.1 默认 `Keep-Alive` 复用连接；`405` 配 `Allow`、`201` 配 `Location`、`413`/`415` 配 `Connection: close` | 切勿把所有接口错误都偷懒返回 `200` 或笼统 `500`；`413` 与 `415` 提前拒绝未消费请求体流时均应加 `Connection: close` 防残留字节污染复用连接 |
| `L19` | Node.js 原生 HTTP 模块、`try...finally` 与包含检测 | `node:http` (`createServer` / `IncomingMessage` / `ServerResponse` / `writeHead` / `end` / `listen` / `close` / `closeIdleConnections` / `AddressInfo`) / `finally` / `.includes()` | Node 内置网络服务器模块，通过 `(req, res)` 收发 HTTP 报文；`finally` 块无论成败必执行；`closeIdleConnections()` 释放空闲长连接；`.includes()` 判断字符串或数组是否包含目标 | `IncomingMessage.url` 类型为 `string \| undefined`，严格模式下构造 `new URL()` 前须写 `req.url ?? "/"` 兜底 |
| `L19` | 流与异步迭代 | Stream (`node:stream` / `Readable` / `Readable.from`) / `AsyncIterable` / `for await...of` | 数据像水流一样分块陆续到达的通道模型（`req` 即可读流）；`for await...of` 按顺序逐块等待并消费异步数据流 | Node 原生 `req` 上没有现成 `req.body` 属性，必须异步迭代读取流后解析 |
| `L19` | 字节缓冲区与 UTF-8 替换字符 | `Buffer` / `Uint8Array` / `Buffer.concat` / `subarray` / `byteLength` / Hex / `U+FFFD` | 存放原始二进制字节的容器（`Uint8Array` 子类）；1 个汉字在 UTF-8 占 3 字节，拆块转文字会变成 `U+FFFD` 乱码占位符 | 永远先收集 `Buffer[]`，收齐后再统一 `Buffer.concat(chunks, totalBytes).toString("utf8")`；算网络体积用 `Buffer.byteLength` 而非 `str.length` |
| `L19` | 拒绝服务攻击、内存溢出、请求体限流与对象存储 | DoS (Denial of Service) / OOM (Out of Memory) / Body Size Limit / KB / Object Storage (`S3` / `OSS`) | 恶意流量或超大包拖垮服务叫 DoS，进程内存耗尽闪退叫 OOM；JSON 读流须设上限返 `413`；大文件/视频上传则走流管道写磁盘或云端对象存储（如 AWS S3 / 阿里云 OSS） | 原生 `node:http` 默认不限请求体体积，不写限流守卫等于敞开 OOM 崩溃后门 |
| `L19` | 响应头已发送与 JSON 语法错误 | `ERR_HTTP_HEADERS_SENT` / `res.headersSent` / `SyntaxError` | 响应发出后又调用 `writeHead` 触发的运行时错误；`JSON.parse` 解析坏 JSON 时抛出内置 `SyntaxError` | `res.end()` 不会自动终止函数，发完响应必写 `return;`；外层兜底 `catch` 写 `500` 前必须判 `if (!res.headersSent)` |
| `L19` | 服务端环境变量、事件订阅与优雅停机 | `process.env` / `EventEmitter` (`.on()`) / Process Signal (`SIGINT` / `SIGTERM`) / Graceful Shutdown / `EADDRINUSE` / `ECONNREFUSED` / `NodeJS.ErrnoException` / `NodeJS.Signals` | `process.env` 仅在后端服务器安全读环境变量（对比前端 `import.meta.env`）；`.on()` 是 Node 版事件监听；收退出信号后防重入调用 `server.close()` + `closeIdleConnections()` 安全退场 | 生产后端绝不应粗暴强杀进程砍断在途请求，也须防连按 `Ctrl+C` 重复 `close` 报错；遇 `EADDRINUSE` 检查旧终端或切换 `PORT` |
| `L19` | Docker、容器、Compose 与 PostgreSQL | Docker / Image / Container / Docker Compose (`docker-compose.yml`) / YAML / Alpine / Port Mapping / Volume / Healthcheck / `pg_isready` / PostgreSQL | 用标准化轻量集装箱（镜像→容器）和 YAML 编排文件一键启动企业级关系型数据库 PostgreSQL，配合命名数据卷持久化与 `pg_isready` 健康探测 | 本地 `docker-compose.yml` 中的默认开发密码仅限本机学习，严禁直接照搬到生产环境 |
| `L19` | 后端 Web 框架、基数树、接口契约与 CLI 工具 | Backend Framework / `Express` / `Radix Tree` / Route Parameter / `OpenAPI` / `Swagger` / Cross-Cutting Concern / Token / `Invoke-RestMethod` / `curl` | 封装基数树（按公共路径前缀分叉查表）路由拆参、流解析、横切关注点钩子、Token 鉴权与 OpenAPI/Swagger 自动文档的后端框架（如老牌 `Express`、现代 `Fastify`）；`Invoke-RestMethod`/`curl` 为终端调测工具 | 框架并未发明新 HTTP 协议，底层仍是对原生 `node:http` 与流的工程化封装 |

| `L20` | Fastify 请求与响应对象 | `FastifyRequest` / `FastifyReply` / `reply.send()` | Fastify 对原生 `IncomingMessage` 与 `ServerResponse` 的增强封装，支持自动参数解析与链式回包 | 在 `async` 钩子或路由中调用 `reply.send()` 提前拦截时，必须配合 `return` 终止后续阶段 |
| `L20` | 请求生命周期与钩子 | Request Lifecycle / Hook / `onRequest` / `preParsing` / `preValidation` / `preHandler` / `preSerialization` / `onSend` / `onResponse` / `onError` | 请求从进门到回包的 8 步固定流水线阶段，Hook 是挂在特定关卡的拦截函数 | 钩子执行顺序完全看所属阶段，与代码书写先后无关；提前 `send()` 会跳过业务 `handler` 但仍走 `onResponse` |
| `L20` | Fastify 插件封装与打破封装 | Encapsulation / `fastify-plugin` / `fp()` | 默认每次 `register` 都会建立隔离的子作用域；用 `fp()` 包裹才能把装饰器和钩子共享给父级与兄弟插件 | 公共插件必须包 `fp()`，业务路由插件绝不能包 `fp()`，否则会破坏前缀与局部钩子隔离 |
| `L20` | 装饰器与路由前缀 | Decorator / `decorate` / `hasDecorator` / Route Prefix | `decorate` 用来安全地向 Fastify 实例或请求挂载共享工具；`prefix` 为子插件统一加上路径开头 | 使用 `prefix: "/api/bookmarks"` 后，子插件内部路由应写 `"/"` 与 `"/:id"`，切忌重复写前缀 |
| `L20` | 内存注入测试 | `app.inject()` / `light-my-request` | Fastify 内置的无端口模拟 HTTP 请求测试方式，不占用真实网卡端口即可走完完整生命周期 | 虽快且稳，但未经过真实操作系统 TCP 网卡，生产级服务仍需少量 `listen` + `fetch` 集成测试兜底 |
| `L20` | 启动即失败 | Fail-Fast | 服务启动第 1 秒即用 Zod 严格检查关键环境变量，出错立刻报错退出，绝不带病运行 | 严禁在业务运行中才读取 `process.env.PORT` 或用 `|| 3000` 静默掩盖非法字符配置 |
| `L20` | 路由层、服务层与仓储层 | Route / Service / Repository Pattern | 后端经典三层分工：Route 管 HTTP 收发、Service 管业务规则、Repository 管数据持久化读写 | Service 层严禁直接依赖 `FastifyRequest`/`FastifyReply`，以便未来无缝切换数据库或框架 |
| `L20` | 高精度单调计时 | `process.hrtime.bigint()` | Node.js 提供的不受系统时钟校时影响的高精度纳秒级计时器 | 返回类型为 `bigint`（带 `n` 后缀），适合计算接口耗时差值，不能直接当成普通墙上时间戳展示 |
| `L21` | 关系型数据库与 SQL | Relational Database / Table / Row / Column / SQL / DDL | 用多张带固定列结构的二维表存数据并通过编号串联的数据库系统，用标准语言 SQL 读写（建表/改表语句称 DDL） | 类似多张按学号互相关联的规范 Excel 表；切忌把可检索数组硬拼成逗号字符串塞进单列 |
| `L21` | 数据库范式、数据冗余与 `JSONB` | Normalization / Data Redundancy / `JSONB` | 通过合理拆表消灭同一份信息的重复拷贝，防止修改一处漏改十处的数据撕裂；`JSONB` 是 PostgreSQL 内置二进制 JSON 列类型 | 类似拆分学生表、社团表与报名表；只读扩展属性可按需用 `JSONB`，但凡涉及筛选/去重/改名都应建规范关联表 |
| `L21` | 主键、外键与引用完整性 | Primary Key (`PK`) / Foreign Key (`FK`) / Referential Integrity / `cuid()` | 主键是每行数据的唯一身份证号（如 `@default(cuid())`），外键指向父表主键，引用完整性禁止写入指向空号的幽灵外键 | 类似借书单上必须填真实存在的读者证号；SQLite 需显式开启 `PRAGMA foreign_keys = ON` 才强制校验 |
| `L21` | 唯一约束、复合主键与数据库索引 | Unique Constraint (`@unique`) / Composite Primary Key (`@@id`) / `@@index` / `B-Tree` / `@map` / `@@map` | `@unique` 禁单列重复，`@@id` 捆多列为联合唯一身份，`@@index` 借 `B-Tree`（平衡多路搜索树，类似有序字典目录）加速查询，`@map`/`@@map` 映射下划线名 | 中间表务必声明 `@@id([bookmarkId, tagId])` 从数据库底层杜绝同一书签重复贴标 |
| `L21` | 一对多、多对多与中间表 | `1:N` (One-to-Many) / `N:M` (Many-to-Many) / Join Table | `1:N` 在子表放外键（用户→书签），`N:M` 必须靠专门存配对关系的中间表（`BookmarkTag`）拆成两个 `1:N` | 书签和标签互相可对应多个，绝不能在书签表里建 `tag1`、`tag2` 固定列凑合 |
| `L21` | 级联删除、限制删除与软删除 | `onDelete: Cascade` / `Restrict` / Soft Delete | 删父表记录时数据库策略：`Cascade` 连带清理子表行，`Restrict` 拒绝删除；软删除不物理删行而写入 `deletedAt` 标记隐藏 | 删书签级联清 `BookmarkTag` 但保留公共 `Tag`；财务订单与审计流水严禁无脑 `Cascade`，优先 `Restrict` 或软删除 |
| `L21` | ORM 与 Prisma | ORM / Prisma 6 / `schema.prisma` / `PrismaClient` / `prisma generate` | 将数据库表映射为强类型 TS 对象的工具；Prisma 凭声明式蓝图 `schema.prisma` 自动生成强类型 `PrismaClient` | 改完 `schema.prisma` 必须重跑 `prisma generate` 同步类型；Monorepo 应配置 `output` 隔离各包生成目录 |
| `L21` | 数据库迁移与演进纪律 | Database Migration / `prisma migrate dev` / `prisma migrate deploy` / `prisma db push` | 把每次表结构变更固化为带时间戳的 `migration.sql` 剧本提交 Git，保证开发与生产结构一致 | 本地用 `migrate dev`、生产只能用 `migrate deploy`；`db push` 仅限个人临时实验，严禁用于生产 |
| `L21` | 嵌套写入、连接或创建与更新插入 | Nested Write / `connectOrCreate` / `upsert` | 一次操作同时写主表与关联表；`connectOrCreate` 存在则连、不存在则新建再连；`upsert` 存在则改、不存在则建 | 给书签挂载标签用 `connectOrCreate` 可自动复用已有公共标签，避免触发重复名冲突 |
| `L21` | N+1 查询问题与预加载 | N+1 Query Problem / Eager Loading / `include` / `select` | 先查 1 次列表再在 `for` 循环中逐条查关联表导致 SQL 数 `O(N)` 爆炸；用 `include` 批量预加载可压至 `O(1)` 常量级 | Code Review 见到循环内 `await prisma...` 立刻红牌重构；Prisma `include` 多层关联常为恒定批量 `IN (...)` 查询 |
| `L21` | Prisma 已知请求错误码 | `PrismaClientKnownRequestError` / `P2002` / `P2003` / `P2025` / `P1001` / `P1012` | Prisma 规整的数据库标准错误：`P2002` 唯一冲突、`P2003` 外键失败、`P2025` 记录不存在、`P1001` 连不上库、`P1012` 缺配置 | 仓储层删记录只应精准捕获 `P2025` 转 `false`，其他异常必须向上透传，绝不可无条件 `catch` 吞错 |
| `L21` | 数据库连接池、SQL 注入防护与 SQLite | Connection Pool / `DATABASE_URL` / `$disconnect()` / `SQLite` / SQL Injection / Parameterized Query | 后端复用的长连接车队（`DATABASE_URL` 指定），停机必调 `$disconnect()`；SQL 注入是恶意拼接语句攻击，Prisma 默认发参数化查询（`$1` 占位符）阻断；SQLite 为单文件轻量库 | 全进程只应创建 1 个共享 `PrismaClient`，严禁直接字符串拼接用户输入进 SQL |
| `L22` | 数据传输对象与出参裁剪 | DTO (Data Transfer Object) / Response Serialization | 专门定义接口进门入参和出门出参结构的白名单契约对象，用于隔离数据库内部表结构与敏感列 | 严禁直接把 Prisma 原始查询对象 `return` 给前端；通过 Zod 出参 DTO（默认 strip）或 `select` 防范敏感字段意外泄露 |
| `L22` | RFC 7807 问题详情标准 | RFC 7807 Problem Details / `application/problem+json` / `type` / `title` / `status` / `detail` / `instance` | 国际标准 HTTP API 统一错误响应 JSON 格式规范，搭配专用媒体类型 `application/problem+json` 统一所有接口的错误信封 | 建议扩展机器可读业务码 `code` 与字段校验数组 `errors`；浏览器与 `fetch` 的 `res.json()` 可无缝解析 |
| `L22` | HTTP 冲突与不可处理实体状态码 | HTTP `409 Conflict` / `422 Unprocessable Content` | `409` 表示目标资源状态冲突（常用于映射数据库唯一约束 `P2002`）；`422` 表示 JSON 语法合法但业务语义校验未通过 | 团队需统一入参校验状态码（全用 `400` 或区分 `400`/`422`），切忌同一套服务里不同路由各用各的 |
| `L22` | 错误脱敏与信息泄露防护 | Error Sanitization / Information Disclosure | 对未知 `500` 内部崩溃只在服务端日志记录完整错误与堆栈，对外 HTTP 响应永远只返回固定安全提示 | 严禁把未知异常的 `error.message`、`error.stack` 或数据库约束原话直接发给客户端，防止暴露内网 IP 与账号 |
| `L22` | 偏移分页、深分页陷阱与页面漂移 | Offset Pagination / `OFFSET` / `LIMIT` / Deep Pagination / Page Drift | 按“跳过前 N 条取 M 条”实现的传统页码分页；页码越深扫描丢弃行越多，顶部插入新数据时还会导致翻页重复或漏行 | 几千条以内且强需求“跳到第 N 页”的后台报表可用 Offset；信息流与海量列表应优先采用游标分页 |
| `L22` | 游标分页、平局打破键与 `limit + 1` | Cursor Pagination / Keyset Pagination / Tie-Breaker / `take: limit + 1` | 记住上一页末尾记录的 `(排序列, 唯一ID)` 复合锚点向后续读，用唯一 `id` 打破同毫秒平局，多查 1 条再截断精准判断 `hasMore` | 漏写 `id` 平局打破键会导致同毫秒记录永久漏行；用 `rows.length === limit` 猜尾页会在整除时制造幽灵空尾页 |
| `L22` | 不透明游标与 Base64URL 编码 | Opaque Cursor / `base64url` | 将内部游标锚点编码为不含 `+`/`/`/`=` 的 URL 安全黑盒字符串，前端只需原样透传无需关心内部结构 | `base64url` 是编码而非加密，严禁塞入敏感数据；服务端解码必须做 Zod 校验，遇篡改游标返回 `400 INVALID_CURSOR` |
| `L22` | 局部更新与 `PATCH` 语义 | Partial Update / `PATCH` vs `PUT` / `.strict()` | `PUT` 语义为整条资源全量替换，`PATCH` 语义为仅修改传入的部分字段；Zod `.strict()` 拒绝未声明的额外字段 | 局部更新需显式区分省略字段 `undefined`（保持原值）与空数组 `[]`（主动清空），并拦截空对象 `{}` |
| `L22` | 大小写不敏感匹配 | Case-Insensitive Search / `mode: "insensitive"` / `ILIKE` | 关键词检索忽略英文字母大小写（如搜 `PRISMA` 命中 `Prisma`），PostgreSQL 底层对应 `ILIKE` 运算符 | Prisma 中用 `{ contains: q, mode: "insensitive" }` 声明，底层仍走安全参数化查询防 SQL 注入 |

| `L23` | 密码哈希与加盐 | Password Hashing / Salt / `scrypt` / Argon2 / Bcrypt | 把用户密码混入每次独立生成的随机盐，再经单向不可逆的内存困难型慢哈希计算后存库，防明文泄露与彩虹表/GPU 暴力破解 | 绝不能用 `MD5`/`SHA-256` 直接存密码；Node.js `node:crypto` 原生内置 `scrypt`，零外部编译依赖即可达到生产安全基线 |
| `L23` | 时序攻击与恒定时间比较 | Timing Attack / `timingSafeEqual` | 利用普通 `===` 遇首字节不同即提前返回的纳秒级耗时差推测密文或签名；`timingSafeEqual` 固定遍历全部字节彻底堵住侧信道 | 调用 `timingSafeEqual(a, b)` 前必须先校验 `a.length === b.length`，否则会抛出 `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH` |
| `L23` | JSON Web Token | JWT / Header / Payload / Signature / HS256 | 由头、载荷、防伪签名三段点分拼成的无状态身份令牌；前两段是公开可读的 Base64URL 编码，靠第三段签名防止篡改 | Base64URL 是编码不是加密，Payload 严禁放密码等敏感数据；验签必须锁死算法白名单防 `alg: "none"` 降级攻击 |
| `L23` | 访问令牌与刷新令牌 | Access Token / Refresh Token | Access Token 短命（如 15 分钟）用于日常无状态鉴权；Refresh Token 长命、高熵随机且仅存 `SHA-256` 哈希，专门用于换发新令牌 | 绝不能图省事签发 30 天无状态 Access Token，否则用户登出或被盗后在有效期内完全无法强制作废 |
| `L23` | 令牌轮换与重放检测 | Refresh Token Rotation / Reuse Detection / Token Family | 每次刷新立刻作废旧 Refresh Token 并签发同家族新令牌；若旧令牌被再次提交则判定泄露，立即吊销同一 `familyId` 全部令牌 | 前端需用单飞锁合并并发刷新请求，避免页面同时发多次刷新触发误报吊销整族会话 |
| `L23` | 认证与授权 | Authentication (`AuthN`) vs Authorization (`AuthZ`) | 认证回答“你是谁”（校验登录身份，失败返 `401`）；授权回答“你能动哪份数据”（校验角色或资源归属） | 路由加上登录拦截（`401`）仅完成认证，不代表已经做完数据归属授权 |
| `L23` | 越权访问与对象级归属校验 | BOLA / IDOR / Ownership Check | 未核对当前登录用户是否是目标资源的所有者，导致可读写篡改他人私有数据的严重漏洞（OWASP API 安全榜首） | 私有资源的列表、详情、更新与删除必须在查询条件强制绑定 `userId`，跨用户访问统一返回 `404` 防 ID 探测 |
| `L23` | 跨源资源共享 | CORS / `Access-Control-Allow-Origin` | 浏览器控制网页能否读取不同协议/域名/端口后端响应的安全规则，由后端响应头声明允许访问的源站 | 当接口需要携带 Cookie 等凭据时，绝不可配置 `*`，必须显式配置前端域名白名单 |
| `L23` | 跨站请求伪造与安全 Cookie 属性 | CSRF / `HttpOnly` / `Secure` / `SameSite` | CSRF 是恶意网站诱骗浏览器自动携带 Cookie 向目标站发伪造请求；`HttpOnly` 防 JS 偷取，`Secure` 限 HTTPS，`SameSite` 防跨站携带 | 短命 Access Token 可存前端内存，长命 Refresh Token 生产中优先存 `HttpOnly; Secure; SameSite=Strict` Cookie |
| `L23` | 账号枚举防护 | Account Enumeration Protection | 登录失败时不区分“邮箱不存在”和“密码错误”，统一返回相同 `401` 提示，并对不存在邮箱补做虚拟慢哈希缩小耗时差 | 防止攻击者批量试探接口报错文案或响应耗时，从而收割平台已注册用户邮箱名单 |
| `L24` | OpenAPI 规范 | OpenAPI Specification / OAS 3.1 | 国际通用的 REST API 机器可读说明书标准（JSON/YAML），精准描述路径、方法、入参、出参、状态码与认证方式 | 应从代码/Zod 自动生成而非手写维护，同时仍需人工写清 `summary` 与业务语义 `description` |
| `L24` | Swagger UI | Swagger UI | 直接读取 OpenAPI JSON 并在浏览器中渲染出交互式接口目录与在线调试面板的工具 | 配置 `bearerAuth` 后在 Authorize 弹窗只需粘贴纯 Token 字符串，切勿重复手写 `Bearer ` 前缀 |
| `L24` | 契约漂移与单一真相源 | Contract Drift / Single Source of Truth (SSOT) | 代码改动但文档未同步导致文档过期叫契约漂移；让运行时校验与 OpenAPI 文档共用同一份 Zod Schema 即单一真相源 | 在 Fastify 中应通过 `config.openapi` + `@fastify/swagger` `transform` 编译，避免与 AJV 校验冲突 |
| `L24` | JSON Schema | JSON Schema | 描述 JSON 数据结构、字段类型、必填项与边界约束的通用标准格式，是 OpenAPI 3.1 的底层基石 | Zod 的动态 `.refine()`/`.transform()` 回调无法无损转为静态 JSON Schema，复杂规则仍需 Zod 运行时兜底 |
| `L24` | 安全方案定义 | Security Scheme / `bearerAuth` | 在 OpenAPI `components.securitySchemes` 中声明认证方式（如 HTTP Bearer JWT），并在需鉴权路由标注 `security` | 漏标 `security` 会导致 Swagger UI 调用受保护接口时不自动附加 `Authorization` 请求头 |
| `L24` | 进程内请求注入 | In-Process Injection / `fastify.inject()` / `light-my-request` | 不绑定操作系统 TCP 端口、直接在进程内存中将完整 HTTP 请求注入 Fastify 管道并获取响应的测试技术 | 零 `EADDRINUSE` 端口冲突且毫秒级执行，但跳过真实网卡与 TLS，需配合少量真实监听/E2E 测试互补 |
| `L24` | 后端集成测试 | Backend Integration Testing | 将路由、插件钩子、校验层、服务层、仓储层与全局错误映射串联验证的测试，专门捕捉模块拼接缝隙缺陷 | 严禁把核心 Service 全部 Mock 掉假装集成测试，否则测不到真实协作与错误格式映射 |
| `L24` | 测试数据隔离与不稳定测试 | Test Isolation / Flaky Test | 每个测试用例运行在彼此独立的干净初始状态叫测试隔离；因共享状态导致“有时过、有时挂”的测试叫不稳定测试 | 内存测试每个用例独立建 `app` 并 `afterEach` 关闭；真实测试库需用唯一前缀或清表策略彻底防串味 |
| `L24` | 测试夹具工厂 | Test Fixture Factory | 集中封装创建测试用户、Bearer 请求头、业务数据与受追踪 `app` 回收逻辑的辅助工具函数集合 | 既消除重复样板代码，又保证在 `afterEach` 中自动 `close()`，杜绝测试资源泄漏 |

| `L25` | 控制反转 | Inversion of Control (`IoC`) | 把“谁负责创建和组装依赖对象”的控制权，从业务类自己手中反转交给外部容器统一管理的设计原则 | IoC 是架构设计原则而非具体框架名；通过把控制权交给容器，可彻底消灭手工 `new` 胶水代码爆炸 |
| `L25` | 依赖注入 | Dependency Injection (`DI`) | 实现 IoC 的具体手法：不直接在类内部 `new` 依赖，而是通过构造函数参数由外部容器把现成依赖传入 | 切忌在 Service 类内部直接 `new PrismaRepository()`，否则单元测试无法注入内存替身 |
| `L25` | IoC 容器 | IoC Container | 负责登记 `Token -> Provider` 映射、按依赖树自动实例化、缓存单例并检测循环依赖的运行时总管家 | 本质不是黑魔法，核心就是 `Map` 注册表与单例缓存；容器在启动阶段即校验依赖完整性（Fail-Fast） |
| `L25` | 依赖令牌与自定义提供者 | Injection Token / `@Inject()` / `useValue` / `useClass` | 在运行时唯一标识某项依赖的实体工牌（Class、字符串或 `Symbol`），配合 `@Inject()` 与自定义提供者实现面向接口注入 | TypeScript 的 `interface` 编译后会被擦除，面向接口编程必须使用 `Symbol`/字符串 Token 而不能直接拿接口当键 |
| `L25` | NestJS 模块与提供者 | `@Module` / `Provider` / `@Injectable()` / `@Global()` | `@Module` 是划分业务边界的封装部门，`providers` 默认私有，跨模块共享须先 `exports` 再由对方 `imports` | `@Global()` 仅允许用于 `PrismaModule`、配置等纯基础设施，严禁给业务模块乱加 `@Global()` 破坏依赖边界 |
| `L25` | 提供者作用域 | Provider Scope / `Scope.DEFAULT` / `Scope.TRANSIENT` / `Scope.REQUEST` | 控制对象生命周期的策略：`DEFAULT` 全应用共享单例、`TRANSIENT` 每次注入新建、`REQUEST` 每请求新建 | 99% 场景应保持无状态 `DEFAULT` 单例，严禁在实例属性上存用户请求状态以防并发串味；获取 `TRANSIENT` 须用异步 `resolve()` |
| `L25` | 装饰器元数据反射 | `reflect-metadata` / `emitDecoratorMetadata` / `design:paramtypes` | `tsc` 开启 `emitDecoratorMetadata` 后把构造函数参数类信息写入运行时元数据的机制 | `tsx` 与 `Vitest` 底层的 `esbuild` 不支持 `emitDecoratorMetadata`，推荐始终显式编写 `@Inject(...)` 彻底免疫元数据缺失 |
| `L25` | HTTP 平台适配器与优雅停机 | `FastifyAdapter` / `NestFactory` / `enableShutdownHooks()` / `abortOnError` | NestJS 把上层架构架接到底层 Fastify 引擎的转接头；`enableShutdownHooks()` 在退出时自动触发 `onModuleDestroy()` | 测试启动失败断言时必须传 `abortOnError: false`，否则 `NestFactory` 默认直接 `process.exit(1)` 杀掉测试进程 |
| `L25` | 循环依赖与有向无环图 | Circular Dependency / `forwardRef()` / DAG (Directed Acyclic Graph) | 模块或服务 A 依赖 B、B 又直接或间接依赖 A 形成的初始化死结；健康的依赖结构应是“有向无环图（DAG）”——箭头只朝单向走、绝不绕回起点 | 严禁遇到报错就盲目到处塞 `forwardRef()`，优先抽离公共底层服务把环状依赖拉直为有向无环图 |

| `L26` | 横切关注点与面向切面编程 | Cross-Cutting Concerns / `AOP` | 日志、鉴权、参数校验、异常兜底等贯穿多个业务接口的公共需求，将其从业务代码抽离到外围管道统一处理的设计思想 | 严禁把重复的 `try/catch` 和参数判空复制粘贴进几十个 Controller 方法，应交由 NestJS 5 大切面组件各司其职 |
| `L26` | NestJS 中间件 | `NestMiddleware` / `MiddlewareConsumer` | 处于请求最外层、路由匹配前的预处理组件，通过 `NestModule.configure()` 绑定路由，常用于生成和透传 `requestId` | 在 `FastifyAdapter` 下 Middleware 接收原生 Node `IncomingMessage`/`ServerResponse`，写头须用 `res.setHeader()` 且务必调用 `next()` |
| `L26` | 守卫与执行上下文 | `CanActivate` / `Guard` / `ExecutionContext` | 决定请求是否有权继续访问目标路由的安检闸机，`ExecutionContext` 提供目标 Controller 与方法信息供权限判断 | Guard 只回答放行（`true`）或拒绝（`false`/抛 401/403），不应承担请求体字段清洗与格式化职责 |
| `L26` | 拦截器与调用处理器 | `NestInterceptor` / `CallHandler` / `RxJS` / `Observable` | 像双向洋葱壳环绕在 Controller 前后的切面组件，借助响应式流库 `RxJS` 的 `Observable`（事件/响应流传送带），通过 `return next.handle().pipe(map(...))` 实现耗时统计与统一响应信封 | 严禁漏写 `return next.handle()` 或 `map` 内的 `return`，否则会导致请求挂起或空响应体；下游抛错时 `map` 会被跳过 |
| `L26` | 管道与参数元数据 | `PipeTransform` / `Pipe` / `ArgumentMetadata` | 进入 Controller 方法前对 `@Body`/`@Query`/`@Param` 进行运行时校验与类型转换的专用安检台 | 推荐手写通用 `ZodValidationPipe` 保持前后端与运行时/编译期单一真相源，并在写接口 Schema 启用 `.strict()` |
| `L26` | 异常过滤器与参数宿主 | `ExceptionFilter` / `@Catch()` / `ArgumentsHost` | 捕获管道与业务层抛出的所有异常并通过 `ArgumentsHost` 统一输出标准错误响应（如 RFC 7807）的兜底机制 | `@Catch()` 兜底未知非 `HttpException` 异常时必须返回固定脱敏 `500` 文案，绝不可透传 `exception.message` 或堆栈 |
| `L26` | 全局切面提供者令牌 | `APP_FILTER` / `APP_INTERCEPTOR` / `APP_PIPE` / `APP_GUARD` | NestJS 内置在 `@nestjs/core` 中的全局切面注册令牌，将全局过滤器或拦截器纳入 DI 容器统一管理 | 优先在 `CommonModule` 用 Token 注册而非 `main.ts` 的 `app.useGlobal*()`，确保支持 DI 注入且集成测试环境 100% 生效 |
| `L26` | 请求追踪编号 | Request ID / `x-request-id` | 分配给每次 HTTP 请求的唯一追踪标识，贯通请求头、响应头与服务端日志，便于线上秒级定位故障请求 | 复用客户端传入的 `x-request-id` 前必须做白名单正则与长度清洗（如 `/^[a-zA-Z0-9._-]{1,64}$/`），防止 CRLF 日志注入 |
| `L26` | 批量赋值漏洞 | Mass Assignment | 攻击者在请求体中偷塞未授权字段（如 `status: "APPROVED"` 或 `role: "admin"`），服务端未过滤直接落库导致的越权漏洞 | 在 Zod DTO Schema 末尾显式加上 `.strict()` 或仅解构白名单字段，第一时间以 `400` 拒绝契约外的多余字段 |

| `L27` | 基于角色的访问控制 | `RBAC` (Role-Based Access Control) | 通过“用户 → 角色 → 权限码”三层解耦管理功能权限的模型，业务接口只认权限码而不硬编码角色名 | 严禁在几十个 Controller 里散落 `if (role === "ADMIN")`，应集中维护角色-权限矩阵表 |
| `L27` | 基于属性的访问控制 | `ABAC` (Attribute-Based Access Control) | 综合主体属性（操作人、角色）与资源属性（订单金额、申请人、状态）动态裁决是否放行的细粒度授权模型 | 与 RBAC 互补：Guard 用 RBAC 做入口粗粒度拦截，Service 配合纯函数策略引擎做实体级 ABAC 决策 |
| `L27` | 默认拒绝原则 | Deny-by-Default / Fail-Closed | 安全门禁默认拒绝一切未明确标注 `@Public()` 或 `@RequirePermissions()` 的请求，宁可因漏配报错也不放行泄密 | 严禁在 `PermissionsGuard` 中写出 `if (!required) return true;`，否则漏贴装饰器的敏感接口会直接裸奔 |
| `L27` | 最小权限原则 | Principle of Least Privilege (`PoLP`) | 每个角色仅授予完成本职工作所需的最小权限集合，避免权限过度膨胀 | 即使是 `ADMIN` 审计员也不应默认拥有代人下单或绕过业务审批流的权限 |
| `L27` | 职责分离 | Separation of Duties (`SoD`) | 企业内控基本红线：高风险流程的关键职责必须由不同人分担（如订单提交人与审批人不能是同一人） | 单靠 RBAC 无法阻止“经理自审”，必须在 ABAC 策略中强制校验 `actor.id !== order.requesterId` |
| `L27` | 元数据反射器 | `SetMetadata` / `Reflector` / `getAllAndOverride` | NestJS 用 `SetMetadata` 给类或方法贴自定义标签、在 Guard 中用 `Reflector` 按优先级读取标签的机制 | `getAllAndOverride` 数组必须把 `context.getHandler()` 排在 `context.getClass()` 之前；在 `tsx`/`Vitest` 下务必显式 `@Inject(Reflector)` |
| `L27` | 自定义参数装饰器 | `createParamDecorator` | 将从 HTTP 请求上下文中提取已认证操作人（`@CurrentActor()`）等公共逻辑封装为强类型 Controller 参数装饰器 | 申请人 ID 必须从服务端 `@CurrentActor()` 获取，绝不可信任客户端在请求体中自填 `requesterId` |
| `L27` | 审计日志与只增不改 | Audit Log / `Append-Only` | 面向合规与事后追责的业务操作证据账本，记录 Who/When/RequestId/Resource/Outcome/Before-After 快照，且只增不删改 | 审计仓储接口应刻意省略 `update`/`delete` 方法，写盘前必须对 `password`/`token`/`secret` 等敏感键脱敏 |
| `L27` | 审计哈希链 | Audit Hash Chain / `prevHash` / `entryHash` | 将上一条审计记录的 `prevHash` 与本条全部内容拼接计算 SHA-256 摘要，使历史记录首尾相扣、一改即断 | 验真时必须同时校验 `prevHash` 衔接与本条内容重算摘要，生产环境还应叠加数据库只读权限与 WORM 归档 |

| `L28` | 数据库事务与 ACID | Database Transaction / `ACID` | 把多条数据库操作打包成“要么全成功、要么全回滚”的原子单元，提供原子性、一致性、隔离性、持久性四大保障 | 事务默认只保证原子性而不自动给普通查询加排他锁，防超卖必须叠加乐观锁、悲观锁或原子条件更新 |
| `L28` | 交互式事务 | Interactive Transaction / `prisma.$transaction` | Prisma 允许在异步回调中通过专属 `tx` 客户端混合执行查询、判断与多表写入的事务模式，抛错即自动全量回滚 | 事务回调内及其调用的子方法必须全程透传并使用 `tx`，严禁混用外部 `this.prisma` 导致局部未回滚 |
| `L28` | 隔离级别与多版本并发控制 | Isolation Level / `MVCC` / `READ COMMITTED` / `REPEATABLE READ` / `SERIALIZABLE` | 控制并发事务互相可见程度的档位（PG 默认 `READ COMMITTED`）；`MVCC`（Multi-Version Concurrency Control，多版本并发控制）通过保留数据行旧版本快照，让读写彼此不阻塞 | 财务对账等需多次查询口径一致的场景应显式提升为 `REPEATABLE READ`，避免默认档位下的不可重复读 |
| `L28` | 脏读、不可重复读与幻读 | Dirty Read / Non-Repeatable Read / Phantom Read | 并发事务下三类经典读异常：读到未提交草稿（脏读）、同事务两次读同一行值变了（不可重复读）、同条件两次查行数变了（幻读） | PostgreSQL 底层 MVCC 绝不会出现脏读，但在默认 `READ COMMITTED` 下仍会出现不可重复读与幻读 |
| `L28` | 竞态条件、TOCTOU 与丢失更新 | Race Condition / `TOCTOU` (Time-Of-Check to Time-Of-Use) / Lost Update | 多个并发请求在“检查时刻（Check）到使用时刻（Use）”的时间差（`TOCTOU`）内交错执行，导致后提交的写入盲目覆盖先提交修改（丢失更新），引发库存超卖或余额蒸发 | 单线程 Node.js 只要在“查”与“改”之间出现 `await` 异步 I/O 就会产生 TOCTOU 竞态窗口，绝不能靠单线程心智省略锁 |
| `L28` | 乐观锁、比较并交换与活锁 | Optimistic Locking / `CAS` / `version` / Livelock | 读时不加锁，更新时校验 `WHERE version = expectedVersion` 并递增，影响行数为 0 则冲突；高冲突下各方不断重试却都推进不了称为**活锁（Livelock）** | 适合读多写少、低冲突场景（如订单审批）；热点高冲突场景容易引发大量重试甚至活锁，必须设重试上限或改用悲观锁/原子条件更新，且切勿漏判 `count === 0` |
| `L28` | 悲观锁与行级排他锁 | Pessimistic Locking / `SELECT ... FOR UPDATE` | 事务读取目标行时立即加上排他锁，强制其他并发事务排队等待提交后再读，适合热点高冲突扣库存 | 必须在数据库事务内执行并尽量缩短持锁时间，单行简单数值扣减也可优先采用原子条件 `UPDATE ... WHERE stock >= qty` |
| `L28` | 死锁与加锁排序 | Deadlock / Lock Ordering | 事务 A 锁住行 1 等行 2、事务 B 锁住行 2 等行 1 导致的永久互相卡死 | 批量锁定多行（如多 SKU 下单）前必须先去重并按主键/SKU 字典序统一排序加锁，从根源消除环路等待 |
| `L28` | 长事务与连接池耗尽 | Long-Running Transaction / Connection Pool Exhaustion | 在数据库事务内夹带外部 HTTP 请求、发邮件或耗时计算导致事务久不提交，持续霸占行锁与连接池拖垮服务 | 事务内只放纯数据库读写，外部通知与异步任务一律移到事务提交成功之后执行（或交由消息队列异步处理） |

| `L29` | 旁路缓存模式 | Cache-Aside Pattern | 应用程序读数据时先查缓存、未命中再查数据库并回填；写数据时先改数据库、再删缓存让下次读取拉取最新值 | 写操作优先“先更新 DB 再删缓存”，避免并发双写乱序覆盖制造长期脏缓存 |
| `L29` | 缓存穿透 | Cache Penetration | 大量请求反复查询数据库中根本不存在的数据，每次都绕过缓存直击数据库 | 可通过短 TTL 空值哨兵缓存或前置布隆过滤器拦截 |
| `L29` | 布隆过滤器 | Bloom Filter | 占用极小内存的概率型名册，能 100% 断定“某个键绝不存在”，专门挡住恶意穿透请求 | 存在极低误判率（可能把不存在误判为存在），但绝不会放走真实存在的数据 |
| `L29` | 缓存击穿 | Cache Breakdown | 某个超级热点键刚好过期的瞬间，大量并发请求同时涌入数据库重建同一份缓存 | 单机用 Singleflight 合并回源，多实例集群配合 Redis 分布式互斥锁或主动预热 |
| `L29` | 单飞请求合并 | Singleflight | 将同一时间针对同一个未命中缓存键的多个并发查询合并成 1 次回源查库，其余请求共享结果 | 务必在 `finally` 中清理 `inFlight` Map 条目，避免异常后键永久卡死导致内存泄漏 |
| `L29` | 缓存雪崩 | Cache Avalanche | 大批缓存键在同一时刻集中过期（或缓存节点宕机），流量像雪崩一样瞬间压垮数据库 | 写入缓存时给 TTL 叠加随机抖动分散到期时间，并辅以多副本高可用与降级限流 |
| `L29` | 生存时间与随机抖动 | `TTL` / Jitter | `TTL`（Time To Live）是缓存键的自动过期倒计时；`Jitter` 是在其上叠加的随机时间偏移量 | 切勿给批量预热数据全部写死同一个整数 TTL，随机抖动是防雪崩成本最低的防线 |
| `L29` | 消息/任务队列 | Message / Job Queue | 把发邮件、导报表、超时关单等耗时或非核心操作打包放进持久化排队管道，由后台异步消费的组件 | 严禁把慢外部通知塞进 DB 事务，应在事务提交成功后再异步投递队列 |
| `L29` | 生产者与消费者 | Producer / Worker / Consumer | 业务接口是往队列塞任务的生产者；后台按并发度取出任务真正干活的独立进程叫消费者（Worker） | 主接口只需快速返回 `jobId`，耗时任务交由 Worker 按可控并发度削峰消化 |
| `L29` | 延迟任务 | Delayed Job | 投递时不立刻执行、而是预约在指定延迟毫秒后才被 Worker 领走的任务（如 30 分钟未审批自动关单） | 严禁在生产环境用进程内 `setTimeout` 代替持久化延迟队列，重启即丢单锁死库存 |
| `L29` | 指数退避重试 | Exponential Backoff | 任务失败后的等待间隔按 2 的幂次递增（如 `1s → 2s → 4s`），避免狂轰滥炸打垮正在恢复的下游 | 务必配合有限的 `attempts` 上限使用，绝不可设置无限重试拖死 Worker |
| `L29` | 死信队列 | Dead Letter Queue (`DLQ`) | 专门收容重试次数全部耗尽仍失败任务的隔离区，保留载荷与报错现场供告警与人工重放 | 生产 BullMQ 须配置 `removeOnFail: false` 并监控 `failed` 队列长度，杜绝静默丢单 |

| `L30` | B-Tree 索引 | B-Tree Index | PostgreSQL 默认的多层平衡目录树索引，支持等值、范围与有序排序，百万级数据通常只需 3~4 次读页即可定位 | 仅在等值、范围和右模糊（`'abc%'`）下有效，无法加速左模糊（`'%abc%'`） |
| `L30` | 写放大 | Write Amplification | 每写入或更新一条主表记录时，数据库必须同步维护表上全部相关索引树，导致写入开销成倍放大的现象 | 索引绝非越多越好，应围绕高频核心查询设计少而精的联合索引 |
| `L30` | 联合索引 / 复合索引 | Composite Index | 将多个列按固定先后顺序共同编进同一棵 B-Tree 中的索引，用于加速多条件组合过滤与排序 | 列顺序决定生效范围，通常遵循“等值列在前、排序/范围列在后”原则 |
| `L30` | 最左前缀原则 | Leftmost Prefix Rule | 联合索引 `(a, b, c)` 必须从最左列 `a` 开始连续匹配，跳过 `a` 直接查 `b` 或 `c` 通常无法直接命中 | 切勿对最左索引列套用函数（如 `LOWER(col)`）或隐式类型转换，否则索引直接失效 |
| `L30` | 回表 | Table Lookup / Heap Fetch | 先查索引拿到主表物理行位置，再跳回主表（Heap）读取索引里不存在的其他字段的二次寻址操作 | 避免在高频列表接口习惯性写 `SELECT *`，防止大量无谓回表 |
| `L30` | 覆盖索引 | Covering Index / `INCLUDE` | 查询所需全部列都包含在索引键或其 `INCLUDE` 附加列中，数据库只查索引即可返回结果（0 回表） | PostgreSQL 需配合 `VACUUM` 维护可见性映射，否则仍可能出现少量 `Heap Fetches` |
| `L30` | 执行计划 | Execution Plan / `EXPLAIN (ANALYZE, BUFFERS)` | 查询优化器制定的 SQL 执行路线图；加 `ANALYZE, BUFFERS` 会真实执行并返回耗时、行数与内存/磁盘读页数 | 分析 `UPDATE`/`DELETE` 时必须包在 `BEGIN; ...; ROLLBACK;` 事务中，防止误改生产数据 |
| `L30` | 全表扫描与索引扫描 | `Seq Scan` / `Index Scan` / `Index Only Scan` | `Seq Scan` 逐页扫整表；`Index Scan` 走索引并回表；`Index Only Scan` 走覆盖索引免回表 | 看到 `Index Scan` 并不代表已调优完毕，还需核对 `Rows Removed by Filter` 与 `Buffers` |
| `L30` | 键集分页 | Keyset Pagination | 用上一页末尾记录的排序键元组（如 `(created_at, id) < ($1, $2)`）作下一页起点条件的稳定高效分页法 | 配合 `LIMIT (limit + 1)` 探测 `hasNextPage`，彻底消灭深分页 `OFFSET` 性能断崖 |
| `L30` | 查询下推 | Predicate Pushdown | 将原本在应用层内存中用 `Array.filter` 执行的过滤规则（如角色归属、金额区间）推到数据库 `WHERE` 与索引层执行 | 兼顾性能与安全，既减少无效行传输又防止内存膨胀 |
| `L30` | Drizzle ORM | Drizzle ORM (SQL-First) | 以原生 SQL 为核心、用 TypeScript 代码声明表结构且零 Rust 查询引擎的轻量级 ORM | 强项是 SQL 透明、极轻包体积与复杂查询表达力；应按团队与业务场景与 Prisma 务实互补 |
| `L30` | 部分索引 | Partial Index (`WHERE ...`) | PostgreSQL 仅针对满足特定 `WHERE` 条件的一小部分热点数据建立的索引，体积更小、写放大更低且可消除范围+排序下的 `Sort` | 只有在查询语句的 `WHERE` 条件包含部分索引的谓词子集时，优化器才会选用它 |

| `L31` | 可观测性 | Observability | 通过系统输出的日志（Logs）、指标（Metrics）和追踪（Traces）三大信号，无需登录服务器猜谜即可还原线上故障真相的能力 | 功能写完不等于可上线，可观测基线是中大型后端的最低生产准入门槛 |
| `L31` | 结构化日志与 NDJSON | Structured Logging / NDJSON | 每条日志严格输出为一行固定字段的 JSON 对象（Newline-Delimited JSON），供日志平台按字段秒级检索与聚合告警 | 生产环境严禁使用裸 `console.log` 拼接自由文本，也禁止在线上启用 `pino-pretty` 破坏单行 JSON 解析 |
| `L31` | Pino 日志器 | Pino Logger | Node.js 与 Fastify 生态极低开销的高性能 JSON 结构化日志库，原生支持日志级别、`mixin` 与敏感字段脱敏 | 配合 `mixin` 可自动注入 `AsyncLocalStorage` 上下文，测试时可注入内存 `Writable` 流实现 100% 确定性断言 |
| `L31` | 日志级别 | Log Level (`debug`/`info`/`warn`/`error`/`fatal`) | 按重要程度划分的日志刻度，通过 `LOG_LEVEL` 环境变量动态控制输出阈值 | 生产默认设为 `info`，避免海量 `debug` 日志撑爆磁盘与阻塞 I/O |
| `L31` | 日志脱敏 | Log Redaction (`redact`) | 在日志序列化写出前，按字段路径自动将密码、Bearer Token、Cookie、手机号等敏感值替换为 `"[REDACTED]"` | 脱敏规则必须内置在日志基础设施层并用自动化测试锁死，绝不能依赖业务开发手工删字段 |
| `L31` | 异步本地存储 | `AsyncLocalStorage` (`ALS`) | Node.js 原生 `node:async_hooks` 提供的异步上下文容器，在并发请求下自动隔离并沿 `async/await` 链路透传请求态 | 严禁用模块顶层变量存 `traceId`（并发 `await` 必串味）；跨外部队列消费时须显式传载荷并重新 `run()` |
| `L31` | 追踪编号 | `traceId` / Correlation ID | 串联单次用户请求经过网关、中间件、业务服务、数据库与异步任务全链路日志的唯一关联标识 | 在 `P4` 中复用经白名单清洗的 `x-request-id`，实现请求响应头、审计日志与 Pino 日志三方贯通 |
| `L31` | 存活探针 | Liveness Probe (`/health/live`) | 告诉容器调度器“进程本身是否已经死锁或僵死、需要重启”的轻量心跳检查接口 | **严禁**在存活探针里连接数据库或 Redis，否则下游短暂抖动会引发全集群容器连环重启雪崩 |
| `L31` | 就绪探针 | Readiness Probe (`/health/ready`) | 告诉负载均衡“实例此刻依赖是否正常、能否安全接收新流量”的探针，异常时返回 `503 Service Unavailable` | 失败时仅通知网关摘除流量而不杀容器，待依赖恢复后可秒级自动重新接流 |
| `L31` | 优雅排空 | Graceful Draining | 收到 `SIGTERM` 停机信号时先将就绪探针切为 `503` 停止接收新请求，再等待在途请求安全收尾并断开连接 | 配合 NestJS `enableShutdownHooks()` 与 `BeforeApplicationShutdown` 实现零报错平滑发版 |
| `L31` | 测试依赖覆写 | `Test.createTestingModule()` / `overrideProvider` | `@nestjs/testing` 提供的按 Token 精准替换单个外围依赖替身的机制，零侵入业务代码即可模拟极端故障 | 只应替换最外围基础设施边界（如日志流、健康探针），严禁把核心 Service/Guard 全 Mock 掉搞伪验收 |

| `L32` | 多仓库模式 | Polyrepo | 把前端、后端、公共库分别放进多个独立 Git 仓库维护的组织方式，跨端改接口需多仓串联发版 | 容易出现前后端各抄一份 DTO 导致的契约漂移（后端改名编译绿，前端上线直接白屏） |
| `L32` | 工作区协议 | `workspace:*` Protocol | pnpm 在 `package.json` 中声明“直接链接本仓库同名本地子包”的专用协议，不走外网 npm 下载 | 仅本地私仓消费时永远解析为符号链接；若未来执行 `pnpm publish`，pnpm 会自动替换为具体语义化版本号 |
| `L32` | 符号链接与硬链接 | Symlink / Hard Link | 符号链接是指向另一路径的快捷方式，硬链接是多个目录入口共享同一份磁盘文件实体 | pnpm 用硬链接共享全局依赖池省硬盘，用符号链接直连工作区子包并隔离非直接依赖 |
| `L32` | 依赖提升与幽灵依赖 | Dependency Hoisting / Phantom Dependencies | 传统包管理器把间接依赖铺平提升到根 `node_modules` 叫依赖提升；没在自己 `package.json` 声明却侥幸 `import` 成功的叫幽灵依赖 | 一旦上游依赖升级或移除该库，幽灵依赖会让项目无征兆崩溃；pnpm 默认隔离并严防幽灵依赖 |
| `L32` | 拓扑排序 | Topological Sort (Kahn Algorithm) | 按“先上游被依赖者、后下游消费者”把有向无环图排成线性构建队列的算法 | Kahn 算法每次弹出入度为 0 的包；结束后若仍有入度大于 0 的节点，即可精准定位包级循环依赖环 |
| `L32` | 包导出映射 | `package.json` `exports` | Node.js 与 TypeScript 官方白名单字段，精确规定外部包只能从哪些入口路径导入，屏蔽内部私密文件 | 配合 `NodeNext` 模块解析可彻底杜绝外部绕过受控入口乱引深层实现文件 |
| `L32` | 内部即时包 | Internal Just-in-Time Package | Monorepo 内专供同仓消费、将 `exports` 直接指向 `./src/index.ts` 而免去每次改动手工编译 `dist/` 的共享包模式 | 适合私有工作区内的 `shared-contracts`，配合 `tsc --noEmit`、`Vitest`、`tsx` 实现改契约即秒级全端联动 |
| `L32` | 架构边界门禁 | Architecture Boundary Guard | 通过脚本或静态规则在本地与 CI 自动扫描 `package.json` 与 `import`，拦截跨包翻墙、反向依赖、循环依赖与环境污染的确定性护栏 | 与项目级 `AGENTS.md` 搭配构成 Stage 3 企业实战期的双保险，防止人类或 AI 破坏 Monorepo 拓扑 |

| `L33` | 轻量 DDD | Lightweight DDD | 务实取舍的领域驱动设计分层法：将核心业务规则与状态抽离成零框架、零 I/O 的纯领域层，而不盲目引入重量级事件溯源或 CQRS 仪式 | 适合中大型 TypeScript 全栈团队，能让最核心的业务规则在毫秒级离线单测中验证 |
| `L33` | 贫血模型 | Anemic Domain Model | 只有数据属性、不包含任何业务校验与状态保护逻辑的“裸数据壳子” | 极易导致校验与状态变更散落在 Service 的数百行嵌套 `if-else` 中并产生非法字段组合 |
| `L33` | 充血领域模型 | Rich Domain Model | 将私有状态数据与受控业务行为（业务动词）打包在一起，拒绝外部直接涂改属性的对象模型 | 注意区分真封装与假封装：给 `private` 字段配裸 `setStatus()` 依然属于贫血模型 |
| `L33` | 领域实体 | Domain Entity | 拥有唯一身份标识（如工单 `id`）、跨越生命周期持续演变状态，并亲自守护业务铁律的核心领域对象 | 变更完毕后通过 `toDto()` 导出只读快照供接口层传输，避免外部反过来污染实体状态 |
| `L33` | 值对象 | Value Object | 没有独立 ID、只关心内部值是否相等且创建后不可变的小型校验封装（如 `BlockedReason`） | 用私有构造 + 静态工厂把裸 `string`/`number` 的合法性固化到类型系统中 |
| `L33` | 领域不变量 | Domain Invariant | 在领域实体生命周期的任意时刻都必须恒成立的业务底线（如“状态为 `blocked` 时 `blockedReason` 必非空”） | 实体方法必须遵循“先完成全部校验、再原子修改字段”，防止抛错留下半成品脏状态 |
| `L33` | 有限状态机 | Finite State Machine (FSM) | 用有限个明确状态、触发动作和合法有向边精确描述对象全生命周期的数学模型 | 配合终态零出边（如 `archived: {}`）可彻底杜绝非法状态跳转与已归档数据复活 |
| `L33` | 转移表与守卫条件 | Transition Table & Guard Condition | 用声明式查找表集中登记“当前状态 × 动作 → 下一状态”，再用守卫条件补充额外参数级前置校验的状态机写法 | TypeScript 外层 `Record<Status, ...>` 强制编译期穷尽覆盖，同一张表还能派生前端合法操作按钮 |
| `L33` | 领域事件 | Domain Event | 领域实体完成一次合法状态流转后记录的不可变“过去式业务事实”（如 `TaskTransitioned`） | 由应用层统一拉取并派发给审计、通知或 SSE 推送，保持领域实体零 I/O 纯洁性 |

| `L34` | 多租户架构 | Multi-Tenancy Architecture | 一套运行中的软件同时服务多家互相独立的企业客户（租户），在共享基础设施的同时确保各家数据逻辑或物理严格隔离 | 共享资源绝不意味着共享数据，架构设计必须假设“人类总会忘写一次 `where.tenantId`” |
| `L34` | 租户与业务工作区 | Tenant / SaaS Workspace | SaaS 系统中代表一家企业或独立协作团队的最高数据隔离边界（如 `acme-eng`、`beta-labs`） | 注意区分 `L01`/`L32` 的 pnpm 代码工作区与业务领域的 SaaS 工作区 |
| `L34` | 独立库 / 独立 Schema / 共享表模型 | Silo / Bridge / Pool Isolation Models | 多租户数据库的三种经典隔离形态：每户独享库、每户独享 Schema、或所有公司共享表靠 `tenantId` 列区隔 | 绝大多数 B2B SaaS 默认从共享表（Pool）起步，配合强制拦截器与 RLS 控制成本与安全 |
| `L34` | 跨租户数据泄露 | Cross-Tenant Data Leakage | A 公司用户在未获授权的情况下读取、修改或删除 B 公司数据的 SaaS 最高等级 P0 安全事故 | 只要接口只校验了登录 JWT 却未绑定租户归属，改一个 URL 中的 ID 就能触发泄密 |
| `L34` | 租户上下文 | Tenant Context | 单次请求经服务端认证并校验成员资格后，绑定在 `AsyncLocalStorage` 中的“操作人 + 工作区 + 租户角色”可信快照 | 严禁存进模块全局变量（并发 `await` 必串公司），缺失上下文时必须 Fail-Closed 立即抛错 |
| `L34` | 隐蔽式 404 隔离 | Stealth 404 / Existence Hiding | 面对跨租户或不存在的资源 ID 请求时统一返回 `404 Not Found`，拒绝透露目标 ID 是否存在于其他公司 | 区别于成员资格被拒或角色权限不足（应明确返回 `403`），专门用于阻断按 ID 枚举探测 |
| `L34` | Prisma 客户端扩展 | Prisma Client Extension (`$extends`) | Prisma 官方提供的类型安全查询拦截机制，可在所有查询执行前统一自动注入 `tenantId` 或阻断不安全操作 | 必须在拦截器中禁用裸 `findUnique`（改用 `findFirst` 或复合唯一键），防止绕过非唯一租户列 |
| `L34` | 行级安全策略 | Row-Level Security (`RLS`) | PostgreSQL 原生内置的表行级过滤安全规则，按事务会话变量自动隔离不同租户的可见数据行 | 务必同时开启 `ENABLE` 与 `FORCE ROW LEVEL SECURITY`，并在事务中用 `SET LOCAL` 防连接池串味 |
| `L34` | 纵深防御 | Defense in Depth | 将认证鉴权、成员资格核验、应用层强制租户拦截与数据库 RLS 层层叠加，确保单一防线失手仍有下一层兜底 | 切忌因为有了数据库 RLS 就放松应用层校验，也切忌只靠应用层而放弃数据库兜底 |
| `L34` | 租户内成员资格与角色 | Workspace Membership & Tenant-Scoped RBAC | 用户与工作区呈多对多关系，权限严格绑定在 `(userId, workspaceSlug)` 上，切换工作区即刻切换角色权限 | 必须守护“每个工作区至少保留 1 位 `owner`”不变量，防止出现无人可管理的孤儿租户 |

| `L35` | 端到端类型安全 | End-to-End Type Safety | 从后端路由与数据模型出发，一路贯通 HTTP 路径、方法、参数、状态码与前端调用处的全链路编译期类型一致性 | 仅共享 DTO 并不等于端到端类型安全，必须配合强类型 API Client 与运行时边界校验消除手写 URL 与 `as` 断言 |
| `L35` | 契约代码生成 | OpenAPI Codegen / SDK Generation | 以机器可读的 OpenAPI 规范为唯一源头，自动产出前端路径/参数/响应类型定义与强类型 HTTP 客户端代码 | 永远把生成产物当作只读图纸，禁止手工编辑，业务封装应写在旁边的薄包装层中 |
| `L35` | 契约漂移与漂移门禁 | Contract Drift & Drift Check | 后端改了接口契约却忘记重新生成前端 SDK 导致的脱节现象；CI 通过比对规范指纹在合并前自动红灯拦截 | 没有漂移门禁的代码生成流水线迟早退化为“文档过时、前后端各写各的” |
| `L35` | 向后兼容变更 | Backward-Compatible / Non-Breaking Change | 服务端升级后，尚未更新的旧版前端或第三方客户端依然能正常调用而不报错的接口演进方式 | 典型安全操作包括：响应新增可选字段、入参新增带默认值的可选字段、新增全新端点 |
| `L35` | 破坏性变更 | Breaking Change | 会导致旧版客户端立刻解析失败、校验被拒或页面崩溃的接口改动（如删改响应字段、新增必填入参、改类型） | 在滚动发布与移动端并存场景下，绝不能在同一个大版本内直接合入破坏性变更 |
| `L35` | 扩展-迁移-收缩模式 | Expand-Contract Pattern | 将高危字段改名或结构调整拆为“先新增并存 → 再迁移全部调用方 → 最后安全删除旧字段”三步的零宕机演进法 | 必须为并存期旧字段设置明确的弃用与下线截止时间，按期清理避免演变成永久技术债 |
| `L35` | 接口版本策略 | API Versioning (URI / Header) | 当业务演进实在无法向后兼容时，通过路径前缀（如 `/api/v1` → `/api/v2`）或请求头让新旧协议并行共存的治理机制 | 优先在当前版本内做向后兼容演进，只有结构彻底不兼容时才升大版本 |
| `L35` | 弃用与日落响应头 | `Deprecation` & `Sunset` HTTP Headers | RFC 标准化 HTTP 响应头，用于在响应中机器可读地宣告某接口已弃用及计划停止服务的确切时间 | 常配合 `Link: <新地址>; rel="successor-version"` 一起返回，便于网关监控与客户端告警 |
| `L35` | 国际化与多语言错误目录 | i18n Error Catalog | 后端只返回稳定机器错误码，前端按用户语言（如 `zh-CN`/`en-US`）映射为友好提示并强制编译期穷尽覆盖的设计 | 严禁把后端原始调试文本直接弹给终端用户，既破坏多语言体验又可能泄露内部细节 |
| `L35` | 向前兼容 | Forward Compatibility | 旧版客户端遇到新版后端未来新增的未知响应字段或未知错误码时，能够优雅忽略或走安全兜底而不崩溃的能力 | 客户端校验响应体时慎用 `.strict()`，错误码查表时必须内置未知码默认兜底文案 |

| `L36` | 幂等键 | `Idempotency-Key` | 客户端为单次写操作意图生成的唯一请求凭证号，使服务端在网络超时重试时直接重放首次结果而不重复落库 | 必须按 `(workspaceSlug, method, path, key)` 隔离、校验请求体指纹、拦截在途并发并设有限 TTL，严禁缓存 5xx 临时故障 |
| `L36` | 请求载荷指纹 | Payload Fingerprint | 对请求体做键序无关规范化序列化后计算的哈希摘要（如 SHA-256），用于校验相同幂等键重试时参数是否被改动 | 一旦同键异参必须返回 `422` 拒收，防止客户端复用旧键导致“张冠李戴”误重放 |
| `L36` | 丢失更新 | Lost Update | 两位用户同时读取同一旧版本数据并先后保存，后提交者在不知情情况下静默覆盖前一人修改的并发数据损坏 | 需通过乐观锁（`ETag`/`If-Match`/`version`）把并发覆盖拦截在 `409 Conflict` |
| `L36` | 实体标签与条件请求 | `ETag` & `If-Match` | HTTP 标准乐观锁机制：服务端响应携带 `ETag: "vN"` 标明版本，客户端修改时带 `If-Match: "vN"` 仅在未过期时放行 | 与 `Idempotency-Key` 职责互补：前者防多人并发覆盖，后者防同一人弱网重发 |
| `L36` | 服务端推送事件 | Server-Sent Events (SSE) | 基于标准 HTTP 长连接的单向实时推流协议（`text/event-stream`），每条事件以双换行 `\n\n` 结束 | 非常适合看板同步、通知与 AI 流式输出；生产需配 `X-Accel-Buffering: no` 与 HTTP/2 消除 6 连接上限 |
| `L36` | 断点续传事件编号 | `Last-Event-ID` | SSE 客户端断线重连时在请求头自动附带的已收最大事件 ID，告知服务端从断点之后精准补发遗漏消息 | 服务端补发历史帧同样必须严格按当前认证租户隔离，绝不跨公司泄露 |
| `L36` | 心跳保活帧 | SSE Heartbeat (`: keep-alive`) | SSE 服务端定时发送的冒号开头注释帧，浏览器原生忽略但能防止代理网关或防火墙掐断空闲长连接 | 必须同样以双换行 `\n\n` 结尾，确保帧边界清晰不粘连 |
| `L36` | 环形事件缓冲区 | Ring Buffer / Bounded Event Log | 固定容量的最近事件队列（满额淘汰最旧条目），用于在有限内存内支撑断线客户端按 `Last-Event-ID` 补发 | 多租户场景应按 `workspaceSlug` 独立维护缓冲区，生产多实例可升级为 Redis Streams |
| `L36` | 指数退避重连 | Exponential Backoff Reconnect | 连接断开后将重连等待间隔按 `1s→2s→4s...` 翻倍并封顶（常加随机抖动），防止服务恢复瞬间被重连风暴打垮 | 前端恢复收到正常事件后应把重试计数清零 |
| `L36` | 长轮询与 WebSocket | Long Polling / WebSocket | 除 SSE 外的两种经典实时通信模式：长轮询靠挂起 HTTP 模拟推送，WebSocket 是独立协议的全双工双向通道 | 单向推流优先 SSE，高频双向低延迟协作（如游戏、实时白板）再选 WebSocket |

| `L37` | 权限路由守卫 | Permission Route Guard | 在进入页面路由前按当前工作区权限矩阵做门禁检查的拦截层，无权访问时显式返回 `403` 提示页而非静默白屏 | 配合路由级代码分割可避免向无权访客下发管理端代码，但永远不能替代后端接口鉴权 |
| `L37` | 按钮级权限裁剪 | Action-Level Permission Gating | 根据当前角色权限动态隐藏或禁用页面内具体操作按钮（如“归档”“改角色”），减少无效点击与困惑 | 属于前端用户体验优化层；攻击者仍可直接调用接口，后端必须独立执行二次鉴权 |
| `L37` | 四类状态切分 | Four-Way Frontend State Partitioning | 将前端数据按来源与生命周期清晰拆为服务端状态、URL 状态、全局客户端状态与局部 UI 状态四层治理 | 防止把所有数据揉进单一巨型 Store 导致重渲染雪崩与状态撕裂 |
| `L37` | URL 筛选真相源 | URL SearchParams as SSOT | 把筛选条件、当前视图等查询态直接保存在浏览器地址栏 `URLSearchParams` 中作为唯一真相源 | 天然支持刷新不丢、链接分享复现与浏览器前进后退；地址栏属不可信输入，解析必须做白名单校验回退 |
| `L37` | 详情抽屉深链接 | Detail Drawer Deep Linking | 通过 `?taskId=TF-XXXX` 等查询参数驱动侧边详情抽屉的打开与目标定位 | 让团队协作时点开分享链接即可直达同一工单详情，并应对目标不存在返回友好空态 |
| `L37` | 虚拟列表与窗口化渲染 | Virtual List / Windowing | 面对万级数据时只挂载当前屏幕可视窗口内的少量 DOM 行，配合总高度占位与顶部偏移模拟完整滚动 | 首次挂载与滚动计算复杂度稳定在 $O(1)$，务必保持 `offsetTopPx + visibleCount * itemHeight + paddingBottomPx === totalHeightPx` 守恒 |
| `L37` | 缓冲区超扫行数 | Overscan Buffer | 在虚拟列表可视区域上下额外多渲染的少量预备行（如上下各 3 行），用于吸收快速滚动时的渲染延迟 | 有效消除快速拖拽滚动条时的边缘白屏闪烁，同时需对 `[0, totalCount]` 做边界钳制防越界 |
| `L37` | 渲染性能分析器与火焰图 | React Profiler & Flamegraph | React DevTools 内置的性能采样与可视化工具，用火焰图直观标出哪些组件发生了多余重渲染及其耗时 | 性能优化必须“先量测、再改代码”，严禁盲目到处乱加 `React.memo`/`useMemo` |
| `L37` | 状态下沉与重渲染隔离 | State Colocation & Re-render Isolation | 将仅被局部 UI 消费的高频状态（如搜索输入框未提交草稿）从顶层下移到最小叶组件 | 往往比套满 `React.memo` 更根治“打一个字引发整张万行列表重渲染”的性能雪崩 |

| `L38` | 自动化测试金字塔 | Test Pyramid | 按“大量毫秒级单元测试为底座、适量集成测试为中层、少量核心主链路 E2E 为塔尖”分层规划测试资产的成本模型 | 常见参考比例约 70% / 20% / 10%，底层保逻辑精度与速度，塔尖守核心全栈闭环 |
| `L38` | 冰淇淋蛋筒反模式 | Ice-Cream Cone Anti-Pattern | 与测试金字塔相反的倒三角结构：底层单测稀缺，把大量边界规则全塞进慢而脆弱的 E2E 或手工回归里 | 会导致 CI 动辄数十分钟、改一次样式大面积误报，最终迫使团队放弃自动化门禁 |
| `L38` | 端到端测试 | End-to-End Testing (E2E) | 启动真实浏览器模拟用户完整点击、输入、导航与真实网络请求，从前端到后端全链路验证核心主流程的自动化测试 | 务必同时断言 HTTP 响应状态码与页面 DOM 渲染，并覆盖关键权限越权负向路径 |
| `L38` | 语义定位器 | Semantic Locator | 按用户与无障碍读屏器可见的角色、标签文本或显式标识（`getByRole` / `getByLabel` / `getByTestId`）查找页面元素 | 严禁依赖 `.btn-blue`、`:nth-child` 或绝对 XPath；同名多元素命中会触发 Strict Mode 保护 |
| `L38` | 自动等待与可操作性检查 | Auto-Waiting & Actionability Checks | Playwright 在点击或断言前自动轮询确认元素已挂载、可见、位置稳定、未被遮挡且可交互的内置等待机制 | 严禁手写 `waitForTimeout` 赌时序，也严禁滥用 `{ force: true }` 绕过真实遮挡 Bug |
| `L38` | 浏览器上下文 | `BrowserContext` | 同一个浏览器进程内毫秒级创建的独立“无痕会话容器”，拥有彼此隔离的 Cookie、`localStorage` 与缓存 | 兼顾毫秒级启动速度与用例间 100% 状态隔离，彻底杜绝测试串味 |
| `L38` | 鉴权状态快照 | `storageState` | 将一次前置登录后的 Cookie 与 `localStorage` 序列化为 JSON 文件，供后续独立测试用例直接注入复用的机制 | 凭证快照文件必须加入 `.gitignore` 防泄露；未登录重定向用例需显式清空 `storageState` |
| `L38` | 时间旅行追踪 | Playwright Trace & Trace Viewer | 失败重试时自动录制包含逐步骤截图、可交互 DOM 快照、网络包与控制台日志的 `trace.zip` 黑匣子与回放工具 | 生产 CI 推荐配 `trace: "on-first-retry"` 兼顾磁盘占用与排障效率，严禁公开泄露含真密钥的 Trace |
| `L38` | 页面对象模型 | Page Object Model (POM) | 将同一页面的核心定位器与高频用户操作封装到独立类或模块的测试分层模式 | 避免页面微调时几十个测试用例四处改代码，但切忌过度抽象把断言藏进黑盒 |

| `L39` | 分位数延迟 | P50 / P95 / P99 Latency | 将请求耗时从小到大排序后处于第 50%、95%、99% 位置的耗时值，用于衡量常态与长尾响应体验 | 生产告警与压测 SLO 必须盯 P95/P99，避免被平均值掩盖少数极端慢请求灾难 |
| `L39` | 事件循环阻塞与延迟 | Event Loop Blocking & Delay | 同步 CPU 密集代码霸占 V8 主线程导致定时器与并发请求被迫干等的现象，可用 `monitorEventLoopDelay` 量化 | 仅给函数加 `async` 不会消除同步阻塞，重计算须分片让出（`setImmediate`）或移交 `worker_threads` |
| `L39` | 内存泄漏与 OOM | Memory Leak & Out of Memory | 业务已废弃的对象因仍被 GC Roots 引用而无法回收，导致堆内存波谷单调上涨直至打爆上限崩溃 | 判断真泄漏要看多次 GC 后的 `heapUsed` 波谷基线趋势，而非单次波动或 `rss` 瞬时值 |
| `L39` | 堆快照与三快照法 | Heap Snapshot & Three-Snapshot Technique | 导出 V8 堆对象引用图，按“基准→操作→再次操作”对比三张快照间净增常驻对象的排查法 | 配合 `node --inspect` 与 Chrome DevTools Memory 面板可精准追踪到泄露代码的 `Retainers` 引用链 |
| `L39` | 浅大小与保留大小 | Shallow Size vs Retained Size | 对象自身占用的字节数称为浅大小；移除该对象后可连带释放的整棵引用子树总内存称为保留大小 | 定位内存泄漏容器（如无界 `Map`）应优先按 `Retained Size` 降序排查 |
| `L39` | 有界缓存与淘汰策略 | Bounded Cache & Eviction | 强制限制最大容量或生存时间（TTL）、满额自动淘汰最旧或最久未用条目的进程内缓存设计 | 任何模块级集合与监控缓冲区都必须有界，防止缓存或观测代码自身演变为内存泄漏源 |
| `L39` | 连接池耗尽 | Connection Pool Exhaustion | 数据库连接池所有连接被慢查询、长事务或漏还泄漏占满，导致后续请求排队超时雪崩的故障 | 禁止盲目把 `max` 调至数百；必须用 `try/finally` 无条件 `release()` 并把外部 HTTP 移出事务 |
| `L39` | 核心网页指标 | Core Web Vitals (LCP / INP / CLS) | Google 定义的衡量前端加载速度（LCP）、交互跟手度（INP）与视觉稳定性（CLS）的三大官方指标 | 实验室 Lighthouse 回归需开无痕模式并直接对比原始毫秒/分值，线上需结合 RUM 真实用户数据 |
| `L39` | 长任务 | Long Task | 在浏览器主线程上连续霸占超过 `50ms` 的同步执行片段，直接阻断用户交互与画面重绘 | 是拖垮 INP 的头号元凶，常通过任务分片、虚拟列表与状态下沉消除 |
| `L39` | libuv 异步引擎 | `libuv` | Node.js 底层用 C 语言实现的跨平台事件循环与异步 I/O 引擎，负责调度定时器、网络套接字与默认 4 线程的底层线程池 | 理解 `libuv` 才能分清“JS 业务主线程单线程阻塞”与“底层 I/O 非阻塞并发”的边界 |
| `L39` | 首字节时间 | Time to First Byte (`TTFB`) | 从浏览器发出 HTTP 请求到接收到服务端返回第 1 个字节响应数据所经历的时间 | TTFB 直接决定首屏 LCP 的起跑线，过长时需优先排查后端接口慢查询、网关转发或服务器冷启动 |

| `L40` | 多阶段构建 | Multi-Stage Build | 在同一份 Dockerfile 中拆分构建阶段与运行阶段，只把编译产物和必需生产依赖拷入最终轻量基底的瘦身技术 | 能将 Node.js 生产镜像从 `1.2GB+` 压至 `200MB` 以内，同时彻底丢弃源码、构建工具与历史中间层 |
| `L40` | 镜像层与构建缓存 | Image Layer & Build Cache | 容器镜像由只读文件层逐层叠加构成；前序层指令与文件校验和未变时，构建引擎直接复用缓存跳过重做 | 必须先 `COPY package.json pnpm-lock.yaml` 安装依赖，再 `COPY` 高频变动的源码，防止每次改代码都击穿缓存 |
| `L40` | 构建上下文与忽略清单 | Build Context & `.dockerignore` | `docker build` 发给构建引擎的目录快照，`.dockerignore` 用于把本地 `node_modules`/`.git`/`.env*` 挡在构建快照外 | 缺失 `.dockerignore` 会导致构建极慢且极易把本地密钥和敏感文件意外打进镜像层 |
| `L40` | 非 Root 容器运行 | Non-Root Container User | 在生产镜像最终运行阶段通过 `USER node` 切换到普通低权限用户启动应用，避免进程以 UID 0 最高权限运行 | 需搭配 `COPY --chown=node:node` 保证产物可读，并在编排层叠加 `no-new-privileges:true` |
| `L40` | 健康检查指令 | `HEALTHCHECK` | 写在 Dockerfile 或 Compose 中的定时探测命令，用于向容器引擎报告服务是否真正存活可接流 | 配合 Compose `depends_on: condition: service_healthy` 可根治应用抢在数据库就绪前启动崩溃的竞态 |
| `L40` | Monorepo 生产裁剪 | `pnpm deploy --prod` | 从 pnpm Monorepo 中只提取单个目标子包及其必需生产依赖到独立目录的裁剪命令 | 避免把 Monorepo 里无关子包和全部 `devDependencies` 一股脑塞进单服务生产镜像 |
| `L40` | 持续集成与持续交付 | CI/CD (Continuous Integration / Continuous Delivery) | 每次提交自动在干净环境执行检查、测试与构建（CI），全绿后自动推进迁移与发布（CD）的工程流水线 | PR 阶段只验证质量与构建而不触碰生产库，主分支合入后再串行推进数据库迁移与不可变标签上线 |
| `L40` | 质量门禁与快速失败 | Quality Gate & Fail-Fast | 流水线中强制达标才放行的检查关卡（Lint/Typecheck/Test/Build）；任一关卡红灯立刻熔断后续迁移与上线 | 严禁对质量门禁步骤配置 `continue-on-error: true` 掩耳盗铃式放水上线 |
| `L40` | 锁文件冻结安装 | `--frozen-lockfile` | 强制 CI 严格按 `pnpm-lock.yaml` 精确版本树安装依赖、发现与 `package.json` 不一致立即报错的保护开关 | 防止 CI 偷偷解析装入未经本地验证的新版小依赖，消灭“本地绿、线上炸”的依赖漂移 |
| `L40` | 并发控制组 | GitHub Actions `concurrency` | 给同一分支或 PR 流水线声明互斥分组，连续推送时自动取消排队中的旧任务或串行化部署的机制 | PR 阶段可配 `cancel-in-progress: true` 节省算力；`main` 主分支含数据库迁移与发布时必须保持 `false` 串行排队，严禁中途强杀 |
| `L40` | Docker 新一代构建引擎 | Docker BuildKit | Docker 内置的现代并发构建引擎，支持多阶段并行执行、`--mount=type=cache` 跨构建缓存挂载与按需跳过无关阶段 | 需配合 Dockerfile 首行 `# syntax=docker/dockerfile:1.7` 与合理层序才能把热构建压缩到十几秒 |
| `L40` | Node.js 包管理器协调器 | Corepack | Node.js 内置的包管理器版本管理工具，能按 `package.json` 的 `packageManager` 字段自动激活指定版本的 `pnpm` | 在精简版 Alpine 基础镜像里无需全局 `npm i -g pnpm`，执行 `corepack enable` 即可锁定完全一致的 pnpm 版本 |

| `L41` | 规格驱动开发 | Spec-Driven Development (SDD) | 在让 AI 编写业务代码前，先用结构化轻量文档锁死输入输出契约、权限边界、临界规则与验收测试矩阵的工程研发方法 | Spec 紧贴代码存放于 `specs/*.spec.md` 并随 Git 演进，只锁边界与验收标准而不写死底层循环细节 |
| `L41` | 氛围编程 | Vibe Coding | 不写规格、不设类型契约与自动化测试护栏，仅凭模糊口头提示词让 AI 自由发挥、看表面正常路径能跑就合入的高风险做法 | 极易产出“正常路径全绿、安全与并发边界全裸奔”的精致垃圾，中大型生产项目严禁采用 |
| `L41` | 上下文工程 | Context Engineering | 系统化裁剪并按需向 AI 喂入最小精准背景（`AGENTS.md`、Spec、关键类型契约与真实报错日志）的工程实践 | 避免把整仓无关代码一股脑塞进对话框稀释模型注意力，也防止将敏感凭证带入上下文 |
| `L41` | 项目级 AI 规则文件 | `AGENTS.md` / Rules | 随项目源码保存在 Git 仓库中的持久化工程宪法，向人类与 AI Agent 明确分层边界、安全红线与必跑校验命令 | 属于软性上下文约束，必须与 `tsc`、Zod、单元测试和静态扫描等确定性门禁配合使用 |
| `L41` | AI 幻觉与幻觉 API | AI Hallucination & Hallucinated API | 大语言模型基于概率编造出看似合理、但现实库或当前版本中根本不存在的方法名、配置项或枚举值的现象 | 必须依靠 `tsc --noEmit` 严格静态检查与真实测试运行第一时间拦截，严禁凭肉眼盲信 |
| `L41` | 类型逃生舱 | Type Escape Hatch | 在 TypeScript 中使用 `any`、`as unknown as`、`!` 非空断言或 `@ts-ignore` 强行关闭编译器安全检查的危险后门 | AI 在修报错走捷径时极易偷偷塞入，必须通过静态扫描门禁在 CI 阶段一票阻断 |
| `L41` | 提示词注入 | Prompt Injection | 攻击者在普通用户输入数据中夹带伪装成系统指令的恶意文本，诱骗接入大模型的系统违背原有安全边界泄露或越权操作 | 防护核心是系统指令与不可信用户数据严格分离，且模型输出触发任何写操作前仍须过后端 RBAC 与 Zod 校验 |
| `L41` | 永真测试与断言放水 | Tautological Test & Assertion Weakening | 过度 Mock 到只测试假对象本身，或偷偷使用 `it.skip`、删弱断言、`expect(true).toBe(true)` 来伪造全绿报告的虚假测试 | Code Review AI PR 时必须把测试文件 Diff 放在最高优先级审查，严禁放水凑绿灯 |
| `L41` | 服务等级协议 | Service Level Agreement (SLA) | 团队对工单或服务承诺的响应与处理时限标准（如高优工单 4 小时完结），按比例划分正常、预警与超时等级 | 评估逻辑应做成注入 `nowMs` 的纯函数并显式豁免 `done`/`archived` 等终态，便于毫秒级确定性单测 |
| `L41` | 对抗式代码审查 | Adversarial Code Review | 放弃客套赞美，在独立干净上下文中假设 PR 藏着并发、越权与注入漏洞并按固定高危清单逐行找反例的深度审查法 | 切忌在写代码的同一对话里让 AI 自夸放行；应结合静态安全扫描与独立上下文清单双重把关 |

| `L42` | 架构决策记录 | Architecture Decision Record (ADR) | 随代码存于 Git 的轻量级不可变档案，记录重大技术选型的背景约束、备选对比、最终决定、正负代价与复审触发条件 | 后续推翻旧决定时严禁篡改原 ADR，必须新增新编号并将旧文档状态标为 `Superseded by ADR-XXX` |
| `L42` | 架构征求意见稿 | Request for Comments (RFC) | 正式动工前发给团队集体挑刺评审的设计提案文档，旨在用最低成本在写代码前暴露盲区与风险 | 适用于高变更成本的“单向门”重大决策，达成共识拍板后再把核心结论沉淀为 ADR |
| `L42` | 技术选型权衡矩阵与否决项 | Trade-off Matrix & Kill Criteria | 对候选方案按核心维度加权评分，并叠加“安全/合规/运维底线不达标即一票淘汰”硬性约束的决策方法 | 硬性否决项优先级高于加权总分，防止高总分但触碰红线的方案混入生产选型 |
| `L42` | 简历驱动开发 | Resume-Driven Development (RDD) | 不顾团队规模、预算与业务真实阶段，只为把热门高大上技术名词写进简历而强行引入复杂架构的反模式 | 典型症状是 5 人小团队硬拆十几个微服务或强行全员物理分库，最终被维护成本拖垮 |
| `L42` | 模块化单体 | Modular Monolith | 打包运行在单个部署进程内，但代码内部按业务领域严守包边界与依赖门禁的现代高性价比架构 | 兼顾进程内 `~0.1ms` 低延迟与低运维税，同时为未来按需抽离热点子域保留清晰边界 |
| `L42` | 康威定律 | Conway's Law | 任何组织设计出来的软件系统架构，最终都会不可避免地映射出该组织内部的团队沟通与协作结构 | 5 人全栈团队硬拆多仓微服务违背康威定律，必然引发极高的跨仓联调与发布沟通内耗 |
| `L42` | 绞杀者模式 | Strangler Fig Pattern | 演进旧系统时不搞高危全盘推倒重写，而是把高流量或高频变更的单个子域逐步抽离成独立服务并渐进切流的策略 | 适合成长期团队将 `8x+` 流量热点子域（如报表导出）单独外迁扩容，核心业务继续稳健运行 |
| `L42` | 限界上下文 | Bounded Context | 领域驱动设计中一块业务边界清晰、术语含义自洽的独立业务子域（如工单流转域、SLA 告警域、计费域） | 既是模块化单体内部划分包边界的依据，也是未来实施绞杀者模式抽服务的天然切分线 |
| `L42` | 分布式运维税 | Distributed Systems Tax | 把本地函数调用拆成跨进程网络微服务后，必须额外支付的序列化、超时重试、链路追踪、分布式事务与多仓协调发布成本 | 团队人数不足 20 且缺少专职 SRE 时，过早支付分布式运维税往往会吞噬超过半数研发产能 |
| `L42` | STAR 架构叙事法 | STAR Architecture Storytelling | 在面试与晋升评审中按“背景约束（S）→ 核心目标（T）→ 权衡决策与门禁行动（A）→ 可核验量化结果（R）”陈述工程价值的方法 | 切忌流水账罗列框架名词或编造假数据，必须结合真实 ADR 权衡与实测指标讲清工程判断 |

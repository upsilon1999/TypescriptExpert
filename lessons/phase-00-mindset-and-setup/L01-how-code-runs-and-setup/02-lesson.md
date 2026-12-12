# `L01`：`代码到底是怎么跑起来的？开发环境零踩坑搭建`

> **所属阶段**：`Phase 0 - 编程核心心智、运行原理与环境破冰` | **预计耗时**：`60–75 分钟` | **难度**：`★☆☆☆☆`
> **前置课程**：`无（全套教程第 1 课，零基础起点）` | **关联 Demo**：[L01-D01](../../../demos/L01-D01-first-talking-ts-program/README.md)、[L01-D02](../../../demos/L01-D02-node-runtime-vs-browser/README.md) | **关联项目**：`无（本课配综合小实验）`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用自己的话讲清“写下的代码文件”是如何经过工具检查并由引擎运行，最终在屏幕上打印出结果的。
- [ ] 说出 **浏览器** 和 **Node.js** 两种运行环境的核心区别，明白为什么网页专用代码（如 `document`）不能直接塞进 Node.js 里跑。
- [ ] 在自己的电脑上独立校验好 **VS Code、Node.js（`>= 22.14.0`）与 `pnpm`（`>= 10.0.0`）**，并熟练使用 `pwd`、`ls`、`cd` 确认当前所在文件夹。
- [ ] 在终端里跑通本课两个最小化 TypeScript Demo，并在“动手改错实验”中看懂报错里的文件名、行号与错误提示。
- [ ] 掌握新手期与 AI 协作的“助教宪法”：学会让 AI 翻译报错和讲解概念，而不是直接伸手要整段答案。

### 课前 1 分钟环境检查
> **还没有安装过 Node.js 或 pnpm？** 完全没关系！你可以直接跳过这里，先读到第 **3.3 节**跟着完成安装，再回来执行下面这条检查命令。

如果你已经提前装好了环境，请在仓库根目录（即包含 `package.json` 的 `TypescriptExpert` 文件夹）打开终端，运行以下命令确认版本达标：

```powershell
# 查看 Node.js 版本（要求 >= v22.14.0）与 pnpm 版本（要求 >= 10.0.0）
node -v
pnpm -v
```

如果终端分别输出类似 `v22.14.0`（或更高版本，如 `v24.0.0`）以及 `10.22.0`（或更高的 `10.x` 版本），说明你的起跑线已经准备就绪！

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

几乎每一个编程初学者，在打开电脑准备写“人生第一行代码”时，都会撞上下面这三堵让人瞬间怀疑人生的墙：

1. **双击文件没反应**：照着网上文章新建了一个叫 `index.ts` 的文件，写了几行英文，满心欢喜地保存并双击——结果电脑只用记事本把它打开了，根本没有“运行”！
2. **命令敲完就报错**：鼓起勇气打开黑漆漆的命令行窗口，一字不差地照抄了 `pnpm run ...`，屏幕却蹦出一行红字 `找不到 package.json` 或 `不是内部或外部命令`，完全不知道错在哪。
3. **满屏红字直接劝退**：好不容易跑起来了，不小心漏打了一个引号，终端立刻吐出一串带数字和英文的红色文字。你觉得“我是不是把电脑弄坏了”，干脆把报错整段丢给 AI 说“帮我改好”，结果代码能跑了，脑子还是空白的。

今天这第 1 课不急着教你死记硬背复杂的语法规则，而是先帮你把**“代码怎么跑起来”“工具箱怎么装对”“终端怎么不迷路”“报错怎么一眼看懂”**这四块地基彻底夯实。只要今天这一关顺畅跨过去，后面 41 课的学习体验会轻松十倍。

---

## 3. 核心概念精讲

### 3.1 代码到底是怎么跑起来的？

很多人以为代码文件像手机里的 App 一样，写完自己就会动。其实并不是。先认识今天最核心的 4 个名词：

> **新术语解释**：
> - **源代码 / 源码（Source Code）** —— 程序员用人类能读懂的英文关键词和标点符号写出来的纯文本指令清单（比如 `.ts` 或 `.js` 文件）。它本质上就是一份普通文字稿，本身不会自动执行。
> - **JavaScript（简称 JS）** —— 网页浏览器和服务端都能直接执行的通用编程语言，是今天全栈开发的主力底座。
> - **TypeScript（简称 TS）** —— 在 JavaScript 基础上增加了“提前核对数据规则”能力的加强版语言（你可以先把它理解成“自带安检员的 JavaScript”）。
> - **运行时 / 运行环境（Runtime）** —— 真正负责读懂代码并指挥电脑屏幕、内存、磁盘干活的“幕后发动机”。

我们可以用**“做菜”**来建立直觉：
- **源代码（`.ts` 文件）** = 你写在纸上的**菜谱**。菜谱写得再工整，放在桌子上也不会自己变成一盘菜。
- **代码编辑器（如 VS Code）** = 你写菜谱用的**智能写字台和荧光笔**。它能把关键词涂上漂亮颜色、帮你标出拼写红波浪线，但它**不是厨师**，本身不负责炒菜。
- **运行时（如浏览器或 Node.js）** = 真正掌勺的**厨师**。把菜谱交到厨师手里，厨师才会从第 1 行读到最后一行，把结果（做好的菜 / 终端里打印的文字）端出来给你看。

在 TypeScript 开发里，还多了一位细心的**“起飞前安检员”（类型检查工具 `tsc`）**，整个链路长这样：

```mermaid
flowchart LR
  SRC["源代码文件<br/>(例如 src/index.ts)"]
  CHECK["检查分支：tsc --noEmit<br/>(只做语法与规则安检，不运行)"]
  RUN["执行分支：tsx -> Node.js 运行时<br/>(快速转换并逐行执行)"]
  OUT["终端屏幕输出结果"]

  SRC --> CHECK
  SRC --> RUN --> OUT
```

> **类比边界提醒**：现实中的厨师看到菜谱里写错一个字（比如把“放盐”写成“放延”），往往能靠生活经验猜着往下做；但计算机运行环境极其死板，**哪怕少一个引号、多一个中文逗号或拼错一个字母，它都会立刻停工并抛出报错信息**，绝不替你“猜意思”。这是机器严谨性的体现，后面你会发现它反而能帮我们省掉大量隐患。

---

### 3.2 浏览器 vs Node.js：同一门语言，两套工具箱

很多新手会困惑：“既然学的是 TypeScript / JavaScript，为什么又要装一个叫 Node.js 的东西？Node.js 是一门新编程语言吗？”

答案是：**不是新语言！Node.js 是另一座舞台（运行环境）。**

> **新术语解释**：
> - **浏览器（Browser）** —— 平时用来上网看页面的软件（如 Chrome、Edge、Safari），它内部自带一套能执行 JavaScript 代码的引擎，以及操作网页画面所需的工具。
> - **Node.js** —— 一个把 JavaScript 引擎从浏览器里“拆出来”独立包装好的软件，让你可以在不打开网页的情况下，直接用电脑桌面或服务器运行代码。
> - **宿主环境（Host Environment）** —— 给编程语言提供专属外部工具箱的运行舞台。**浏览器**和 **Node.js** 就是最常见的两种宿主环境。

同样用生活来类比：
- 同样是说**中文**（同一门编程语言 JS/TS）：
  - 当你站在**商场展示柜台（浏览器）**里工作，你手边配有画笔、弹窗、按钮和网页画布（程序里叫 `window` 窗口对象和 `document` 网页文档对象），但出于安全限制，你**不能**随便翻看顾客电脑硬盘里的私人文件夹。
  - 当你走进**电脑后台操作间（Node.js）**里工作，这里没有网页画布（找不到 `window` 和 `document`），但你拥有读取系统信息、拼装文件路径、读写本地硬盘文件、启动后台网络服务（程序里叫 `process` 进程对象、`node:path` 等）的专属工具箱。

```mermaid
flowchart TD
  LANG["同一门语言核心<br/>(变量 / 数学运算 / 逻辑判断 / 函数)"]
  B["宿主环境 1：浏览器 (Browser)<br/>专属工具箱：window, document, 网页按钮与样式"]
  N["宿主环境 2：Node.js<br/>专属工具箱：process, node:path, 读写本地文件, 启动后端服务"]

  LANG --> B
  LANG --> N
```

> **类比边界提醒**：虽然浏览器和 Node.js 都能运行 JavaScript，但它们对某些新语法或模块加载方式的支持进度并不总是 100% 同步；此外，浏览器不能直接读懂带有类型标注的 `.ts` 源码，实际开发时都会由构建工具（如 Vite 或 `tsc`）先把 `.ts` 转换成标准 `.js`（关于“转换和类型检查到底怎么分工”，我们会在 `L02` 专题讲透）。

---

### 3.3 开发环境零踩坑搭建（VS Code + Node.js + pnpm）

先看清我们要安装的 3 个工具各自干什么活，做到心中有数、不盲目乱点“下一步”：

> **新术语解释**：
> - **代码编辑器 / 集成开发环境（Code Editor / IDE，本教程使用 VS Code）** —— 专门用来写代码、浏览项目文件夹、查看报错提示的智能笔记本。
> - **包管理器（Package Manager，本教程使用 pnpm）** —— 用来统一给项目下载、管理现成工具包并执行快捷命令的“软件管家”。
> - **依赖（Dependency）** —— 你的项目需要借用的、由官方或开源社区已经写好的现成工具代码包（例如帮我们检查类型的 `typescript`、帮我们直接运行 `.ts` 文件的 `tsx`）。
> - **长期支持版（LTS，Long-Term Support）** —— 官方承诺长期维护修复漏洞、最稳定的软件版本，企业开发和学习一律优先选它。

| 工具名称 | 核心职责（一句话记牢） | 本课程锁定版本要求 | 官方获取方式 |
| :--- | :--- | :--- | :--- |
| **VS Code** | 写代码、看目录、标红提示错误 | 最新稳定版即可 | 官网 `code.visualstudio.com` 下载安装 |
| **Node.js** | 在电脑本地运行 JS/TS 代码的发动机 | **`>= 22.14.0`**（推荐 22 LTS 或 24） | 官网 `nodejs.org` 下载 LTS 安装包 |
| **pnpm** | 安装项目依赖、运行统一校验脚本的管家 | **`>= 10.0.0`**（推荐 `10.22.x`） | 装好 Node.js 后在终端启用安装 |

#### 一步步安装与核验（零跳步）

1. **安装 VS Code**：从官网下载对应你操作系统（Windows 或 macOS）的安装包，按默认选项一路安装。安装完成后打开它，点击左上角菜单 `File -> Open Folder`（中文界面为 `文件 -> 打开文件夹`），选中本教程仓库文件夹 `TypescriptExpert`。
2. **安装 Node.js（`>= 22.14.0`）**：从官网下载对应系统的 LTS 安装包并按默认选项安装。**关键提醒**：装完 Node.js 后，务必把之前打开的终端窗口**全部关闭再重新打开**，否则系统可能还没识别到新装的命令。
3. **打开 VS Code 内置终端**：在 VS Code 顶部菜单点击 `Terminal -> New Terminal`（快捷键：`Ctrl + ~`，就是键盘左上角 `Esc` 下方的波浪号键），窗口底部会弹出一个命令行面板。
4. **安装或启用 `pnpm`**（如果此前未安装过，Windows / macOS 通用）：
   在终端输入以下命令安装：
   ```powershell
   npm install -g pnpm@10.22.0
   ```
   *说明：`npm` 是安装 Node.js 时自动附带的基础包管理器，这里借用它把更好用的 `pnpm` 安装到全局（`-g` 表示 global，让电脑任何目录都能直接敲 `pnpm`）。*
5. **在仓库根目录安装本教程所需的基础工具依赖**（如检查类型的 `typescript`、直接运行器 `tsx`，以及后续实战阶段用于自动化测试的 `vitest`）：
   ```powershell
   pnpm install
   ```
6. **逐项验收环境版本**：
   ```powershell
   node -v
   pnpm -v
   # pnpm exec 表示“运行本仓库内部安装好的开发工具”
   pnpm exec tsc --version
   pnpm exec tsx --version
   ```
   当你看到终端依次打印出类似下面的版本号（且没有红色报错），恭喜你，环境搭建大功告成！
   ```text
   v24.0.0
   10.22.0
   Version 5.9.3
   tsx v4.23.15
   node v24.0.0
   ```
   *(注：你的具体小版本号如 `v22.14.0`、`Version 5.8.2` 可能略有不同，只要满足 `Node >= 22.14.0`、`pnpm >= 10.0.0` 且四条命令都有版本号输出即为完全正常。)*

---

### 3.4 终端与“工作目录 / 路径”生存基本功

第一次面对黑框框（终端）觉得发怵非常正常——其实你不需要背几百条命令，Phase 0 只需要死死记住 **3 条指路命令**和 **1 个核心心智**。

> **新术语解释**：
> - **终端 / 命令行（Terminal / CLI，Command-Line Interface）** —— 通过输入文字指令直接指挥电脑执行任务的窗口。Windows 下默认常用 **PowerShell**（微软现代命令行终端），macOS / Linux 下常用 `zsh` 或 `bash`。
> - **当前工作目录（Working Directory）** —— 终端此刻“正站着”的那个文件夹位置。所有不写盘符的简写路径，电脑都会默认从这个文件夹出发去找。
> - **绝对路径（Absolute Path）与相对路径（Relative Path）** —— 绝对路径是从磁盘最顶层写起的完整门牌号（如 Windows 的 `E:\workspace\TypescriptExpert\package.json` 或 macOS 的 `/Users/alice/TypescriptExpert/package.json`）；相对路径是从当前工作目录出发的“相对指路”（如 `demos/L01-D01-first-talking-ts-program/src/index.ts`）。

**生活化类比**：想象你站在一个巨大的多层档案室里，**当前工作目录**就是你此刻正扶着的那一层抽屉。如果你对助手说“帮我拿 `package.json`”（相对路径），助手只会翻你手扶着的这一个抽屉，绝不会跑遍整栋大楼帮你搜！如果抽屉不对，助手就会直接汇报“找不到文件”。

> **类比边界提醒**：你在终端 A 里用 `cd` 切换了文件夹，**新开一个终端 B 时它不会记住终端 A 的位置**，而是会重新站回默认起点目录。每次敲项目命令前，先瞄一眼命令提示符前面显示的路径是不是 `TypescriptExpert`，能省掉 80% 的莫名报错！

#### 每天必用的 3 条终端命令（Windows PowerShell 与 macOS/Linux 通用！）

好消息是，下面这 3 个核心命令在 Windows PowerShell 和 macOS/Linux 终端里写法完全一致：

| 命令 | 英文含义 | 作用（人话） | 使用示例 |
| :--- | :--- | :--- | :--- |
| `pwd` | Print Working Directory | “我现在站在哪个文件夹？” | 输入 `pwd` 回车，立刻打印当前完整路径 |
| `ls` | List | “当前文件夹里有哪些文件和子文件夹？” | 输入 `ls` 回车，列出目录清单 |
| `cd <目标>` | Change Directory | “走到另一个文件夹去” | `cd demos`（进入子文件夹）；`cd ..`（退回上一层文件夹） |

*小贴士：Windows 路径常用反斜杠 `\`（例如 `demos\L01-D01-...`），macOS/Linux 用正斜杠 `/`（例如 `demos/L01-D01-...`）。在现代 PowerShell 以及 TypeScript 代码中，大多数场景直接写正斜杠 `/` 也能顺畅识别，更省心。*

---

## 4. 最小化独立 Demo 演练

> 为了避免一上来就被复杂的项目结构干扰，我们把本课最核心的 2 个知识点做成了两个极简、独立可运行的 Demo。接下来请你亲手运行它们，再亲手把它们“改坏”看看会发生什么！

在敲命令之前，先花 30 秒看懂马上要用的命令里几个常见词，不留任何黑盒：

> **新术语解释**：
> - **`package.json` 与脚本命令（Scripts）** —— 每个小项目根目录下的“身份证与快捷指令表”，采用 **JSON（一种用大括号和键值对写配置信息的纯文本格式）** 编写。里面 `scripts` 区域提前配置好了像 `typecheck`、`start` 这样的短名字，帮你省去每次手敲一长串参数。
> - **工作区 / 多包仓库（Workspace / Monorepo）** —— 把本教程里几十个独立小 Demo 和 6 个实战项目统一收纳在同一个大仓库里管理的工程方式。正因为仓库里有很多小包，所以我们用 `pnpm --filter <包名> run <脚本名>` 来精确点名：“只对某一个指定的包执行命令”。
> - **类型检查（Type Checking）与 `tsc`** —— `tsc` 是 TypeScript 官方编译器工具。执行 `tsc --noEmit` 相当于请安检员通读代码、核对语法和类型规则，但不输出额外文件也不运行程序（`--noEmit` 的意思就是“只检查，不生成文件”）。
> - **直接运行器（`tsx`）** —— 开发阶段非常趁手的小工具，能一键把 `.ts` 文件在内存中快速转换成 JS 并交给 Node.js 执行，让你立刻看到运行结果。

---

### 4.1 Demo 1：你的第一行会说话的 TypeScript 程序

- **所在目录**：`demos/L01-D01-first-talking-ts-program/`
- **本 Demo 只讲透一件事**：亲眼见证“源码文件 → `tsc` 静态检查 → `tsx` 交给 Node.js 运行 → 终端按从上到下顺序打印输出”的完整闭环，并通过主动制造报错学会读懂报错信息。

#### 第 1 步：先运行看效果
请先确认你的终端当前正停在仓库根目录 `TypescriptExpert`（如果不确定，敲 `pwd` 看一眼），然后依次执行下面两条命令：

```powershell
# 1. 先做起飞前安检（静态语法与类型检查）
pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck

# 2. 真正运行程序，看它在终端开口说话
pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run start
```

**预期输出：**
- 第 1 条 `typecheck` 命令如果没有发现任何问题，会安静地执行完毕并返回空结果（在命令行世界里，**“没有报错消息就是最好的消息”**）。
- 第 2 条 `start` 命令运行后，你的终端应输出与下面**完全一致**的结果：

```text
=== 实验 1：你的第一行会说话的 TypeScript 代码 ===
你好，TypeScript 新同学！欢迎来到 TypeScript 全栈学习之旅。
全套课程共 42 课，你正在拿下第 1 课，距离结业还有 41 课。

=== 实验 2：计算机像流水线一样从上到下执行 ===
步骤 1：读懂源代码里的文字和符号
步骤 2：按从上到下的顺序逐条算出结果
步骤 3：把结果打印到终端屏幕上给你看

=== 实验 3：检查程序是否成功到达终点 ===
状态：程序已顺利执行完毕（没有中途崩溃）。
```

#### 第 2 步：逐段拆解代码（零跳步）
现在请在 VS Code 左侧文件树中打开 `demos/L01-D01-first-talking-ts-program/src/index.ts`，下面是它的完整源码（共 34 行）：

```ts
/**
 * L01-D01：你的第一行会说话的 TypeScript 程序
 *
 * 本 Demo 只聚焦 1 件事：
 * 亲眼见证“源码文件 -> tsc 类型检查 -> tsx 交给 Node.js 执行 -> 终端按顺序打印结果”的完整过程。
 */

// === 实验 1：定义几条基本信息，让程序在终端开口说话 ===
console.log("=== 实验 1：你的第一行会说话的 TypeScript 代码 ===");

const learnerName = "TypeScript 新同学";
const totalLessons = 42;
const completedLessons = 1;
const remainingLessons = totalLessons - completedLessons;

console.log(`你好，${learnerName}！欢迎来到 TypeScript 全栈学习之旅。`);
console.log(
  `全套课程共 ${totalLessons} 课，你正在拿下第 ${completedLessons} 课，距离结业还有 ${remainingLessons} 课。`,
);

// === 实验 2：计算机像流水线一样，严格从上到下逐行执行 ===
console.log("\n=== 实验 2：计算机像流水线一样从上到下执行 ===");

const step1 = "步骤 1：读懂源代码里的文字和符号";
const step2 = "步骤 2：按从上到下的顺序逐条算出结果";
const step3 = "步骤 3：把结果打印到终端屏幕上给你看";

console.log(step1);
console.log(step2);
console.log(step3);

// === 实验 3：明确告知程序已安全执行到最后一行 ===
console.log("\n=== 实验 3：检查程序是否成功到达终点 ===");
console.log("状态：程序已顺利执行完毕（没有中途崩溃）。");
```

别被英文和符号吓到，如果第一眼觉得陌生非常正常，我们逐段拆开看：

> **新术语解释**：
> - **变量（Variable）** —— 给一份数据起一个“标签名”（如 `learnerName`、`totalLessons`），方便后面随时按名字取用。这里的 `const` 用来声明一个不需要重新贴到别的值上的标签。
> - **字符串（String）** —— 用成对引号（双引号 `"..."`、单引号 `'...'` 或反引号 `` `...` ``）包起来的“一段文字”。

- **第 1–8 行（`/** ... */` 和 `// ...`）**：这是**注释**，是程序员留给自己或同事看的中文备注，运行引擎执行代码时会自动跳过注释，绝不影响程序结果。
- **第 9 行（`console.log(...)`）**：命令引擎“把括号里的内容打印到终端屏幕上”。你可以把 `console.log` 理解成代码的“传声筒”。
- **第 11–14 行**：给四份数据贴上名字标签——名字是 `"TypeScript 新同学"`，总课数是 `42`，已完成 `1`，然后让电脑现场做减法算出 `remainingLessons`（`42 - 1 = 41`）。
- **第 16–19 行（反引号 `` `...` `` 和 `${...}`）**：反引号包裹的文字叫做模板字符串，里面的 `${learnerName}` 就像填空题的空格，运行的时候电脑会自动把标签对应的真实值填进去拼成完整句子。
- **第 22 行（`"\n=== ..."`）**：`\n` 是一个特殊换行符号，作用是在终端里先空出一行，让实验 1 和实验 2 的输出分段更清爽。
- **第 24–30 行**：按顺序打印步骤 1、2、3，验证在没有跳转语句的情况下，引擎就像工厂流水线一样严格从上往下逐行执行。

#### 第 3 步：动手改错实验（Break-It Lab）

> **新术语解释**：
> - **语法错误（Syntax Error）** —— 写代码时违反了语言的书写格式规矩（比如引号只写了左边没写右边），导致检查工具根本无法拆分句子结构。
> - **报错信息（Error Message）** —— 工具发现代码问题后输出的结构化诊断单，通常包含“哪个文件、第几行第几列、错误编号、具体原因”，是帮你快速修 Bug 的藏宝图。

光看正确代码容易产生“我好像懂了”的错觉，现在我们亲手制造 **2 次真实报错**，彻底治好对红字的恐惧！

##### 改错实验 A：故意删掉一个双引号
1. 打开 `demos/L01-D01-first-talking-ts-program/src/index.ts`，找到第 `11` 行：
   ```ts
   const learnerName = "TypeScript 新同学";
   ```
2. 把末尾的那个双引号 `"` 删掉，临时改成下面这样，然后按 **`Ctrl + S`**（macOS 按 **`Cmd + S`**）保存文件：
   ```ts
   const learnerName = "TypeScript 新同学;
   ```
3. 在终端重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(11,37): error TS1002: Unterminated string literal.
   ```
5. **人话翻译与拆解技巧**（以后看任何 TS 报错都按这 4 段读！）：
   - `src/index.ts` → 哪个文件出事了
   - `(11,37)` → 精确坐标：**第 11 行、第 37 列**
   - `error TS1002` → 错误编号（遇到不认识的可以直接拿编号查资料或问 AI）
   - `Unterminated string literal.` → 原因人话翻译：**“有一段字符串文字没有封口（少了闭合引号）”**。

   > **排错小习惯**：有些时候漏写了闭合引号或右括号，机器直到继续往下读才发现“前面怎么没封口”，因此报错给出的行号可能比你真正漏写的位置**偏后 1–2 行**。以后排查语法错误时，养成“先看报错行，再顺手往前扫 1–2 行”的习惯，能秒杀一大半卡壳！
6. **还原代码**：把末尾双引号补回去并保存，再次运行 `typecheck` 确认恢复无报错。

##### 改错实验 B：故意拼错一个变量名
1. 确认实验 A 已还原后，找到第 `16` 行：
   ```ts
   console.log(`你好，${learnerName}！欢迎来到 TypeScript 全栈学习之旅。`);
   ```
2. 故意把 `learnerName` 拼错成 `learnerNmae`（把 `am` 颠倒成 `ma`），按 `Ctrl + S` / `Cmd + S` 保存：
   ```ts
   console.log(`你好，${learnerNmae}！欢迎来到 TypeScript 全栈学习之旅。`);
   ```
3. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck
   ```
4. **你会看到的真实报错关键词（一次给你 2 条线索！）**：
   ```text
   src/index.ts(11,7): error TS6133: 'learnerName' is declared but its value is never read.
   src/index.ts(16,19): error TS2552: Cannot find name 'learnerNmae'. Did you mean 'learnerName'?
   ```
5. **人话翻译与底层启示**：
   - 第 2 条（第 16 行）：找不到叫 `learnerNmae` 的名字——而且 TypeScript 像贴心同桌一样直接问你：**`Did you mean 'learnerName'?`（你是不是想打 `learnerName`？）**
   - 第 1 条（第 11 行）：正因为第 16 行打错了名字，原本第 11 行定义好的 `learnerName` 变成“声明了却没人读它”（本仓库开启了严格检查，顺手把闲置变量也揪了出来）。
   - 看，红色报错根本不是在骂你，而是在精确告诉你**错在哪一行、甚至怎么改**！
6. **实验收尾**：把第 16 行改回 `${learnerName}` 并保存，再运行一次 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：浏览器 vs Node.js 运行环境工具箱对比

- **所在目录**：`demos/L01-D02-node-runtime-vs-browser/`
- **本 Demo 只讲透一件事**：亲手用代码探测当前运行的 Node.js 环境，验证浏览器专属工具（`window`、`document`）在这里根本不存在，而 Node.js 专属工具（`process`、`node:path`）随时可用。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run typecheck
pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run start
```

**预期输出（在 Node.js `>= 22.14.0` 环境下，你的终端应看到完全一致的结果）：**

```text
=== 实验 1：探测当前运行环境有没有浏览器专属工具 ===
有没有浏览器窗口对象 (window)？  没有（不在浏览器里）
有没有网页文档对象 (document)？ 没有（不在浏览器里）

=== 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===
有没有 Node.js 进程对象 (process)？ 有
Node.js 主版本是否 >= 22？         达标 (>= 22)

=== 实验 3：使用 Node.js 内置 path 工具拼装路径 ===
拼装出的标准课程路径：lessons/phase-00-mindset-and-setup/L01-how-code-runs-and-setup
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L01-D02-node-runtime-vs-browser/src/index.ts`，完整源码共 36 行：

```ts
/**
 * L01-D02：浏览器 vs Node.js 运行环境工具箱对比
 *
 * 本 Demo 只聚焦 1 件事：
 * 证明“浏览器和 Node.js 运行同一门语言，但各自提供的全局工具箱完全不同”。
 */

import path from "node:path";

// === 实验 1：探测当前运行环境有没有浏览器专属工具 ===
console.log("=== 实验 1：探测当前运行环境有没有浏览器专属工具 ===");

// globalThis 代表“当前运行环境默认自带的全局工具箱”
const hasBrowserWindow = "window" in globalThis;
const hasBrowserDocument = "document" in globalThis;

console.log(`有没有浏览器窗口对象 (window)？  ${hasBrowserWindow ? "有" : "没有（不在浏览器里）"}`);
console.log(`有没有网页文档对象 (document)？ ${hasBrowserDocument ? "有" : "没有（不在浏览器里）"}`);

// === 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===
console.log("\n=== 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===");

const hasNodeProcess = "process" in globalThis;
const rawNodeVersion = process.versions.node;
const majorVersionText = rawNodeVersion.split(".")[0] ?? "0";
const majorVersion = Number(majorVersionText);
const isNodeVersionReady = Number.isInteger(majorVersion) && majorVersion >= 22;

console.log(`有没有 Node.js 进程对象 (process)？ ${hasNodeProcess ? "有" : "没有"}`);
console.log(`Node.js 主版本是否 >= 22？         ${isNodeVersionReady ? "达标 (>= 22)" : "未达标 (< 22)"}`);

// === 实验 3：使用 Node.js 内置工具拼装跨平台标准路径 ===
console.log("\n=== 实验 3：使用 Node.js 内置 path 工具拼装路径 ===");

const lessonPath = path.posix.join("lessons", "phase-00-mindset-and-setup", "L01-how-code-runs-and-setup");
console.log(`拼装出的标准课程路径：${lessonPath}`);
```

> **新术语解释**：
> - **内置模块（Built-in Module，如 `node:path`）** —— Node.js 安装时就免费自带的官方工具包，不需要额外花时间用 `pnpm` 下载，直接用 `import`（导入）就能拿来用。

我们把里面几个第一次见到的写法用大白话拆清楚（不需要死背，看懂意图即可）：
- **第 8 行（`import path from "node:path";`）**：向 Node.js 借用它自带的“路径拼装工具 `path`”。
- **第 14–15 行（`"window" in globalThis`）**：`globalThis` 是当前运行环境的“全局工具箱”。`"window" in globalThis` 直译成中文就是：“全局工具箱里有没有叫 `window` 的工具？”——结果是 `false`（没有）。
- **第 17 行（`hasBrowserWindow ? "有" : "没有（不在浏览器里）"`）**：这是一个简写的“如果……就……否则……”判断：如果前面是 `true`（有），就选冒号左边；如果是 `false`（没有），就选冒号右边。
- **第 24–27 行**：从 Node.js 专属的 `process.versions.node`（例如 `"24.0.0"`）里按点号 `.` 切开，并用 `[0]` 取出第 1 段主版本号（编程语言里习惯从 `0` 开始数，所以 `[0]` 代表第 1 段；`?? "0"` 是一个安全兜底：万一切不到内容，就默认用 `"0"` 防止程序崩溃），再转换成数字并用 `&&`（意思是“并且”）确认它既是合法整数又 `>= 22`。
- **第 35 行（`path.posix.join(...)`）**：让 Node.js 内置的 `path` 工具把三个文件夹名拼成标准路径（其中的 `posix` 代表统一使用正斜杠 `/` 的跨平台标准格式，确保你在 Windows 和 macOS 上看到完全一样的输出）。

#### 第 3 步：动手改错实验（Break-It Lab）
现在试试故意在 Node.js 代码里“抄一段网上常见的浏览器代码”，看看会发生什么：

1. 打开 `demos/L01-D02-node-runtime-vs-browser/src/index.ts`，在第 `18` 行下方（紧跟在实验 1 第二条 `console.log` 后面）新增一行：
   ```ts
   console.log(document.title);
   ```
2. 按 `Ctrl + S` / `Cmd + S` 保存，然后运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(19,13): error TS2584: Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'.
   ```
4. **人话翻译与底层启示**：
   > **新术语解释**：**DOM（Document Object Model，文档对象模型）** —— 浏览器把整个网页结构（标题、段落、按钮）抽象成可供代码操作的工具集合，`document` 就是这个工具集合的总入口。

   你看 TypeScript 说得多明白：“第 19 行第 13 列找不到 `document`，你是不是忘了引入 `dom`（浏览器网页库）？”正因为我们是在纯 Node.js 后端/命令行环境里运行，没有浏览器画面，TypeScript 在起飞前就把“拿错工具箱”的低级失误直接拦了下来！
5. **实验收尾**：删掉刚刚新增的 `console.log(document.title);` 并保存，再运行一次 `typecheck` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

细心的你可能会冒出一个非常棒的问题：**“既然 `pnpm ... run start`（底层是 `tsx`）直接就能把 `.ts` 文件跑出结果，为什么每次还要多跑一条 `pnpm ... run typecheck`（底层是 `tsc --noEmit`）？它们俩到底有什么区别？”**

这个问题直接触及了 TypeScript 工程最核心的分工原理：

1. **`tsx` 追求的是“快点把代码跑起来”**：当你执行 `tsx src/index.ts` 时，`tsx` 为了启动速度，只做了一件事——把 `.ts` 文件里写给检查员看的 TypeScript 规则快速“擦掉”变成纯 JavaScript，然后火速塞给 Node.js 引擎执行。**关键事实：`tsx` 在默认运行时并不会做完整的 TypeScript 类型检查！**
2. **`tsc --noEmit` 追求的是“把隐患拦在运行之前”**：当你执行 `tsc --noEmit` 时，TypeScript 官方编译器会逐行扫描你的整个工程，按照根目录的 **TypeScript 规则配置文件（`tsconfig.base.json`）** 里的严格安全标准，把漏写的引号、拼错的名字、用错环境的 `document`、以及后面会学到的各种数据不匹配问题全部抓出来。它只检查、不执行你的业务代码。

> **新术语解释**：**TypeScript 规则配置文件（`tsconfig.json` / `tsconfig.base.json`）** —— 写给 `tsc` 看的“统一安检标准手册”（同样采用 JSON 格式），用来规定编译器开启哪些严格检查规则。本仓库中每个小 Demo 自己的 `tsconfig.json` 都会继承根目录的 `tsconfig.base.json`，确保全套课程始终维持企业级严格标准。
3. **为什么要把“检查”和“运行”分开配合？** 在真实中大型企业里，代码动辄几十万行，工程师写代码时用 `tsx`（或前端的 Vite）秒级启动看效果，同时用 `tsc --noEmit` 作为代码提交和上线前的**硬门禁**。两者各司其职，既保证开发丝滑，又保证上线安全。

至于“不提前做类型检查、只用纯 JavaScript 运行到底会在真实业务里引发什么惨案”，我们下一课 **`L02`** 会用一组震撼的对比实验带你亲眼看透！

---

## 6. 综合小实验：把今天学到的串起来

> Phase 0 暂不构建大型实战项目（实战项目 P1 将从 Phase 1 的 `L05` 正式起航）。本节请你通过一次“微改造 → 检查 → 运行 → 还原 → 一键验收”的完整操作，亲手走完真实工程师的日常开发闭环！

### 操作目标
临时把 `L01-D01` 改造成属于你自己的问候程序，体验自己改动代码并立刻看到反馈的成就感，最后恢复仓库整洁并通过全课自动校验。

### 改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `临时修改后还原` | `demos/L01-D01-first-talking-ts-program/src/index.ts` | 修改学员昵称并运行验证，体验代码可控感 |

### 一步步实操
1. 打开 `demos/L01-D01-first-talking-ts-program/src/index.ts`，找到第 `11` 行：
   ```ts
   const learnerName = "TypeScript 新同学";
   ```
2. 把引号里面的名字改成你自己的昵称（例如 `"小陈"`），按 `Ctrl + S` / `Cmd + S` 保存：
   ```ts
   const learnerName = "小陈";
   ```
3. 在仓库根目录终端依次执行安检和运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck
   pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run start
   ```
4. 确认终端第 2 行输出已经变成了 `你好，小陈！欢迎来到 TypeScript 全栈学习之旅。`！
5. **收尾还原**：为了确保后续回归校验与标准预期一致，请把第 `11` 行改回 `"TypeScript 新同学"` 并保存。

### 本课统一验收命令
在仓库根目录运行全课一键校验脚本（它会自动检查 `L01` 全部 Demo 的文件结构、严格类型检查和运行结果）：

```powershell
pnpm run verify:lesson -- L01
```

当终端最底部打印出 **`✅ 全部校验通过！`** 时，说明你今天的环境和动手实操已 100% 过关！

---

## 7. 高频报错与踩坑 FAQ

### Q1：在终端输入 `node -v` 或 `pnpm -v` 时，提示“不是内部或外部命令”或 `command not found`
- **根因解析**：操作系统在找命令时，会去一份叫 **环境变量 `PATH`（系统用来登记“可执行程序藏在哪些文件夹里”的通讯录）** 的列表里查找。刚刚装完软件时，已经打开着的旧终端窗口不会自动刷新这份通讯录；或者安装时漏选了自动加入 `PATH`。
- **一步步修复法**：
  1. 先把 VS Code 和所有终端窗口**完全关闭**，再重新打开一个新终端重试 `node -v`。
  2. 如果依然找不到 `node`，重新运行一次 Node.js 官方安装包，确认安装向导里 `Add to PATH` 处于勾选状态。
  3. 如果 `node -v` 正常但 `pnpm -v` 找不到，重新执行 `npm install -g pnpm@10.22.0` 后再重开一次终端。

### Q2：Windows 的 PowerShell 运行 `pnpm` 时报错：“无法加载文件 …… 因为在此系统上禁止运行脚本”
- **根因解析**：Windows 为了防止误点恶意脚本，默认把 PowerShell 的脚本执行策略锁得很严，连合法的 `pnpm.ps1` 启动脚本也一起拦住了。
- **一步步修复法**：
  1. 在 PowerShell 终端中运行下面这条命令（只对当前用户生效：允许运行本机已安装或本地创建的未签名脚本，同时要求从互联网下载的远程脚本必须具备可信数字签名，兼顾安全且为官方推荐）：
     ```powershell
     Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
     ```
  2. 如果系统弹出确认询问，输入 `Y` 并回车。
  3. 再次运行 `pnpm -v`，即可恢复正常。

### Q3：运行 `pnpm run verify:lesson -- L01` 时报错 `ERR_PNPM_NO_PKG_MANIFEST`（找不到 `package.json`）
- **根因解析**：你的终端**当前工作目录**没有停在仓库根目录 `TypescriptExpert`（例如停在了 `C:\Users\你的用户名` 或者误停在了某个子文件夹里）。
- **一步步修复法**：
  1. 输入 `pwd` 回车，检查当前路径末尾是不是 `TypescriptExpert`。
  2. 输入 `ls` 回车，确认列表里能看见 `package.json`、`demos`、`lessons`。
  3. 如果不在根目录，用 `cd <你的仓库完整路径>` 切换过来（例如 `cd E:\workspace\TypescriptExpert`），然后再重新运行校验命令。

### Q4：做“动手改错实验”时，明明已经把代码改对了，重新跑 `typecheck` 怎么还是报刚才那个错？
- **根因解析**：这是零基础学员前两周**排名第一**的高频小乌龙——在 VS Code 里改完代码，**忘了保存文件**！此时编辑器标签页文件名旁边通常会有一个小圆点（代表未保存），而终端里的 `tsc` 读取的是硬盘上**上次保存过的旧版本**。
- **一步步修复法**：
  1. 看一眼 VS Code 顶部文件标签页右侧有没有白色/灰色圆点；
  2. 按下 `Ctrl + S`（macOS 按 `Cmd + S`），确认圆点消失后再回终端重跑命令；
  3. 建议顺手在 VS Code 菜单栏勾选 `File -> Auto Save`（自动保存），从此告别忘保存的烦恼。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手尝试，再点开折叠面板核对答案与原理！

### 第一关：基础概念辨析（2 题）

**题 1**：请把下面 4 个工具和它们对应的职责正确配对：
- 工具：A. `VS Code` ｜ B. `Node.js` ｜ C. `tsc --noEmit` ｜ D. `pnpm`
- 职责：
  1. 包管理器，负责安装依赖和执行快捷脚本命令
  2. 代码编辑器，提供高亮和报错提示，但本身不负责运行程序
  3. 运行时发动机，真正负责在电脑本地执行代码
  4. TypeScript 编译器安检员，在运行前扫描语法和类型问题

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`A - 2`，`B - 3`，`C - 4`，`D - 1`。
- **原理解析**：很多初学者把编辑器（VS Code）和运行时（Node.js）混为一谈。记住“写字台（VS Code）写菜谱、管家（pnpm）买配料、安检员（tsc）核对菜谱、厨师（Node.js）下锅炒菜”的分工模型，以后出问题时你就能第一时间判断该查哪个工具。

</details>

**题 2**：小王在网上找到一段 JavaScript 代码 `console.log(window.innerWidth);`，他把这行代码贴进了本课的 Node.js Demo 里运行，结果 `typecheck` 报错找不到 `window`。请用今天学到的概念解释为什么会报错？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为 `window` 是**浏览器宿主环境**专属的窗口工具，用来获取浏览器网页窗口宽度；而本 Demo 运行在 **Node.js 宿主环境**（没有网页窗口），也不包含浏览器的 DOM 类型定义，所以 TypeScript 提前拦截报错。
- **原理解析**：编程语言的核心语法（变量、加减乘除、判断）是通用的，但“全局工具箱”由当前宿主环境决定。写前端网页代码时有 `window` / `document`，写 Node.js 本地或后端代码时有 `process` / `node:path`。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 TypeScript 代码藏着 **2 处**我们在本课亲手演练过的报错，请先不运行，指出它们分别在第几行、会触发什么问题，并写出修复后的正确代码：

```ts
const courseTitle = "TypeScript 全栈自学教程;
const lessonNumber = 1;

console.log(`正在学习：${courseTitle}`);
console.log(`当前课号：L0${lesonNumber}`);
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **第 1 行**：字符串 `"TypeScript 全栈自学教程;` 漏掉了末尾闭合的双引号 `"`，会触发语法错误（`TS1002: Unterminated string literal`）。
  2. **第 5 行**：变量名把 `lessonNumber` 拼错成了 `lesonNumber`（少了一个 `s`），会触发找不到名字错误（`TS2552: Cannot find name 'lesonNumber'. Did you mean 'lessonNumber'?`），同时连带让第 2 行的 `lessonNumber` 触发未使用变量提示（`TS6133`）。

  > **实测小提示**：如果你亲手把上面这段错误代码贴进文件跑 `tsc --noEmit`，由于第 1 行存在未闭合字符串的语法错误，编译器首轮会先拦在语法阶段、只报告第 1 行的 `TS1002`；当你补齐第 1 行双引号并保存后再次检查，编译器才会紧接着报出第 5 行的 `TS2552` 与第 2 行的 `TS6133`。
- **推荐修复写法**：
```ts
const courseTitle = "TypeScript 全栈自学教程";
const lessonNumber = 1;

console.log(`正在学习：${courseTitle}`);
console.log(`当前课号：L0${lessonNumber}`);
```

</details>

**题 4**：小李打开终端后直接输入 `pnpm run verify:lesson -- L01`，终端输出如下信息，请问根因是什么？小李应该先敲哪两条命令确认并修复？

```text
PS C:\Users\XiaoLi> pnpm run verify:lesson -- L01
ERR_PNPM_NO_PKG_MANIFEST  No package.json found in C:\Users\XiaoLi
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：根因是**当前工作目录不对**——终端停在用户主目录 `C:\Users\XiaoLi`，而不是包含 `package.json` 的教程仓库根目录 `TypescriptExpert`。
- **修复步骤**：
  1. 用 `cd` 切换到仓库根目录（例如 `cd E:\workspace\TypescriptExpert`，路径以小李电脑实际存放位置为准）；
  2. 敲 `pwd` 和 `ls` 确认当前目录里能看到 `package.json`，再重新执行 `pnpm run verify:lesson -- L01`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请临时编辑 `demos/L01-D01-first-talking-ts-program/src/index.ts`，在实验 1 的下方新增一个小功能：
- 定义 `minutesPerLesson = 60`（每课预计学习 60 分钟）；
- 计算剩余课程总共还需要多少分钟（`remainingMinutes`）以及折合多少小时（`remainingHours`，用剩余分钟除以 `60`）；
- 打印出一行清晰文字：`按每课 60 分钟估算，剩余 41 课预计还需 2460 分钟（约 41 小时）。`
- 运行 `typecheck` 和 `start` 确认输出完全正确，**完成后记得还原文件并跑一次 `pnpm run verify:lesson -- L01`**。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 复用已有的 `remainingLessons`（`41`），新增 `const minutesPerLesson = 60;`；
  2. 用乘法算出 `remainingMinutes = remainingLessons * minutesPerLesson`；
  3. 用除法算出 `remainingHours = remainingMinutes / 60`；
  4. 用模板字符串把变量拼进 `console.log(...)` 打印出来。
- **参考实现（可直接添加到第 19 行之后进行验证）**：
```ts
const minutesPerLesson = 60;
const remainingMinutes = remainingLessons * minutesPerLesson;
const remainingHours = remainingMinutes / 60;

console.log(
  `按每课 ${minutesPerLesson} 分钟估算，剩余 ${remainingLessons} 课预计还需 ${remainingMinutes} 分钟（约 ${remainingHours} 小时）。`,
);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **源码不会自己跑**：`.ts` 文件只是菜谱，VS Code 是写字台，`tsc` 是安检员，`tsx` + `Node.js` 才是把菜做出来的执行链路。
2. **同一门语言，不同工具箱**：浏览器提供 `window` / `document` 操作网页；Node.js 提供 `process` / `node:path` 操作本地系统与后台服务，两者工具箱互不混用。
3. **敲命令前先看脚下**：80% 的“找不到文件”报错，都是因为终端当前工作目录没停在项目根目录；善用 `pwd`、`ls`、`cd`。
4. **报错不是责骂，是指路牌**：看报错先抓四要素——`文件名`、`行号列号`、`错误编号`、`英文原因`，改完代码别忘按 `Ctrl + S` 保存。
5. **从第 1 天就立好 AI 规矩**：AI 是苏格拉底式助教，不是替你写作业的代练。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 源代码 / 源码（Source Code） | 程序员写的纯文本指令稿，本身不会自动执行 |
| JavaScript（JS） / TypeScript（TS） | JS 是运行底座语言；TS 是自带“提前安检规则”的加强版 JS |
| 运行时 / 宿主环境（Runtime / Host Environment） | 真正执行代码并提供专属工具箱的舞台（如浏览器、Node.js） |
| 浏览器（Browser） / Node.js | 浏览器配网页工具箱（`window`/`document`）；Node.js 配本地系统与服务工具箱（`process`/`node:path`） |
| 代码编辑器（Code Editor / IDE） | 写代码的智能笔记本（如 VS Code），不负责运行程序 |
| 终端 / 命令行（Terminal / CLI） | 通过敲文字指令精准指挥电脑干活的窗口（如 PowerShell） |
| 当前工作目录 / 绝对与相对路径 | 终端此刻站着的文件夹；完整门牌号叫绝对路径，从当前目录出发叫相对路径 |
| 包管理器（pnpm）与依赖（Dependency） | 负责安装项目所需现成工具包（依赖）和运行快捷脚本的软件管家 |
| `package.json` / 脚本（Scripts） / Monorepo | 项目身份证配置文件、快捷指令表、把多个小包统一收纳的多包仓库 |
| 类型检查（`tsc`）、`tsconfig.json` 与直接运行器（`tsx`） | `tsc --noEmit` 按 `tsconfig.json`（安检标准手册）只安检不运行；`tsx` 快速把 `.ts` 转给 Node.js 运行 |
| 语法错误 / 报错信息 / DOM / 环境变量 `PATH` / 提示词（Prompt） | 违反格式规矩的错、结构化诊断单、浏览器网页对象模型、系统找命令的通讯录、发给 AI 的结构化提问指令 |

### 本课 AI 辅助学习守则（阶段一：新手期·确立“AI 助教宪法”）
从今天第 1 课开始，我们就按中大型企业培养新人的高标准使用 AI——**把 AI 当成只讲思路不代写作业的“苏格拉底式随身助教”**：

- **推荐这样用 AI（绿灯行为）**：
  - 遇到看不懂的英文报错，**把完整报错贴给 AI 让它翻译并给线索**，不要直接要答案。直接复制下面这套标准 **提示词（Prompt，即发给 AI 的结构化提问指令）**：
    > “我正在学习 TypeScript（当前阶段：Phase 0 第 1 课，零基础）。我在运行代码时遇到了下面这条完整报错：`[粘贴终端报错]`。请不要直接给我改好的完整代码，而是：① 用大白话告诉我它到底在抱怨哪一行、什么原因；② 给我 1–2 个排查提示，让我自己先动手修。”
  - 某个概念（比如相对路径、宿主环境）觉得绕，让 AI 换一个生活例子再讲一遍。
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接把第 8 节的自测练习题整题发给 AI，复制答案交差；
  - ❌ 遇到报错不看行号、不自己思考，直接让 AI 重写整个文件并糊里糊涂粘回来。

### 下节预告
今天你已经亲手把 TypeScript 跑起来了，也体验了 `tsc --noEmit` 提前抓错的爽感。但你一定好奇：**“如果只写普通 JavaScript、不请 TypeScript 这个安检员，真实业务里到底会炸出什么隐蔽大雷？”** 下一课 **`L02`：TypeScript 为什么存在？编译期检查 vs 运行时执行**，我们用同一段业务逻辑做一场震撼的“JS 线上炸雷 vs TS 保存即拦截”现场对照实验！

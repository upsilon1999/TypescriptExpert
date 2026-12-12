# `L04`：数据在内存里长什么样？值类型、引用类型与作用域心智

> **所属阶段**：`Phase 0 - 编程核心心智、运行原理与环境破冰`（Phase 0 收官课） | **预计耗时**：`60–80 分钟` | **难度**：`★★☆☆☆`
> **前置课程**：[L01 环境搭建](../L01-how-code-runs-and-setup/02-lesson.md)、[L02 编译期 vs 运行时](../L02-why-typescript-compile-vs-runtime/02-lesson.md)、[L03 断点调试与调用栈](../L03-debugging-breakpoints-and-stack-trace/02-lesson.md) | **关联 Demo**：`demos/L04-D01-value-vs-reference-copy/`、`demos/L04-D02-scope-and-shadowing/` | **关联项目**：无（本课第 6 节为 Phase 0 结业综合实验，下一课 `L05` 正式开启实战项目 P1）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用“手抄便利贴 vs 储物柜钥匙”心智模型，准确区分**原始类型（值类型）**与**引用类型（对象/数组）**在内存里的存储与赋值行为。
- [ ] 彻底说清 `const` 锁死的到底是什么、为什么 `{ name: "小明" } === { name: "小明" }` 返回 `false`，以及函数传参修改对象属性带来的**副作用**。
- [ ] 在本地运行浅拷贝（`{ ...obj }`）与深拷贝（`structuredClone()`）对照实验，亲手复现嵌套对象的“隔山打牛”事故并用深拷贝彻底隔离。
- [ ] 准确判断 `const`/`let` 在 `{}` **块级作用域**与**词法作用域链**中的可见边界，一眼识破**变量遮蔽（Shadowing）**暗坑，并理解为何现代 TypeScript 一律淘汰 `var`。

### 课前 1 分钟环境检查
在项目根目录（`TypescriptExpert`）打开终端，运行以下命令确认前序环境与 `L03` 均处于健康状态：

```powershell
node -v; pnpm -v; pnpm run verify:lesson -- L03
```

确认 Node.js 版本 `>= 22.14.0`、pnpm 版本 `>= 10.0.0`，且末尾打印 `✅ 全部校验通过！` 即可开课。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课（`L03`）你已经能像侦探一样打断点透视变量了。但很多初学者写出第一段稍微真实一点的业务代码后，都会撞上两件让人怀疑电脑闹鬼的“灵异事件”：

**灵异事件 1（隔山打牛）**：
你在做一个“修改用户收货地址预览”的功能，为了不改坏原始订单 `originalOrder`，你贴心地先把它赋给了一个新变量 `draftOrder`，然后只改了 `draftOrder.city`：

```ts
// 仅作痛点展示，无需单独创建文件
const originalOrder = { user: "小明", city: "上海" };
const draftOrder = originalOrder;
draftOrder.city = "北京";

console.log(originalOrder.city); // 你以为还是 "上海"，结果居然打印出 "北京"！
```

你全程没碰过 `originalOrder`，`tsc --noEmit` 也 100% 零报错，可原订单就这么凭空被改坏了！

**灵异事件 2（凭空消失的加分）**：
你在写积分奖励逻辑，判断如果是 VIP 就加 20 分，代码长这样：

```ts
// 仅作痛点展示，无需单独创建文件
let finalScore = 80;
const isVip = true;
if (isVip) {
  let finalScore = 80 + 20;
  console.log("块内加完分：", finalScore); // 打印 100
}
console.log("最终得分：", finalScore); // 居然还是 80？！那 20 分人间蒸发了！
```

这两个问题**既不是语法错，也不是 TypeScript 失灵**，而是因为你脑子里还缺少一张地图——**数据在计算机内存里到底是怎么摆放的，以及变量在花括号里的可见边界长什么样**。今天这节课，我们就把这张底层内存地图画透，为你打通 Phase 0 的最后一块核心拼图！

---

## 3. 核心概念精讲

### 3.1 内存工作台的两大阵营：原始值（便利贴）vs 引用类型（储物柜钥匙）

在 `L01` 我们讲过，源码只是安静躺在硬盘上的文本文件；当你运行程序时，Node.js 会向操作系统申请一块高速临时工作台，把运行期间产生的变量和对象全部放上去。

> **新术语解释**：
> 1. **内存（Memory / RAM）** —— 程序运行时计算机用来临时存放变量、对象和调用栈数据的“高速工作台”。读写极快，但程序退出或电脑关机后，工作台上的数据就会被清空。
> 2. **栈内存（Stack Memory）与堆内存（Heap Memory）** —— JavaScript 引擎（V8）把内存工作台分成两个分工明确的区域：**栈内存**像你手边排列整齐的“桌面小格子”（结合 `L03` 讲的调用栈，函数每次调用都会压入一层小格子），专门放体积小、大小固定的数据；**堆内存**像后面宽敞的“大仓库储物柜区”，专门放体积大、随时可能增删字段的复杂数据。
> 3. **原始类型 / 值类型（Primitive Type）** —— 直接把数据本体写在栈内存小格子里的基础数据类型。日常开发最常用的有 5 种：`string`（字符串）、`number`（数字）、`boolean`（布尔）、`undefined`（未定义）以及下面刚登场的 `null`。
> 4. **空值（`null`）** —— 程序员**主动写上去**、用来明确表达“这里故意为空、暂时没有任何对象”的原始值。注意区分：`undefined` 通常是“还没填 / 查无此字段”的系统默认空缺，而 `null` 是“我明确把它设成了空”。
> 5. **引用类型（Reference Type）与引用 / 内存地址（Reference / Memory Address）** —— 对象（`{ ... }`）、数组（`[ ... ]`）和函数都属于引用类型。它们的本体住在堆内存的某个储物柜里，而栈内存里的变量小格子放不下整个柜子，所以格子里只存着一把指向该柜子的**门牌号钥匙**——这把钥匙就叫**引用（内存地址）**。

#### 生活化类比：手抄便利贴 vs 配同号储物柜钥匙

- **原始值赋值（`let scoreB = scoreA;`）= 手抄一张新便利贴**：
  `scoreA` 是一张写着 `80` 的便利贴。当你写 `let scoreB = scoreA` 时，电脑拿出一张空白便利贴，把 `80` 照抄上去贴在 `scoreB` 格子上。此后你把 `scoreB` 涂改成 `95`，`scoreA` 那张纸连碰都没被碰到，依然是 `80`。
- **引用类型赋值（`const profileB = profileA;`）= 去楼下配一把同号钥匙**：
  当你写 `const profileA = { name: "小明", city: "上海" }` 时，引擎在堆内存仓库里租了一个 `0x101 号储物柜`（`0x101` 是用来示意柜子编号的十六进制门牌号，无需背诵），把小明的资料放进柜子，然后把“101 号钥匙”交到栈变量 `profileA` 手里。
  当你再写 `const profileB = profileA` 时，引擎**并没有**重新买一套家具再租一个新柜子，而是**原样复制了 `profileA` 手里的那把“101 号钥匙”交给 `profileB`**！
  现在 `profileA` 和 `profileB` 手里各拿一把 `101 号钥匙`，打开的是**同一个储物柜**。所以当你执行 `profileB.city = "北京"` 时，实际上是拿着 101 号钥匙打开柜子把上海改成了北京——随后不管谁拿 `profileA` 的钥匙开门，里面自然已经变成 `"北京"` 了！

```mermaid
flowchart LR
  subgraph STACK["栈内存 (桌面小格子)"]
    direction TB
    S1["scoreA : 80<br/>(原始值直接存本体)"]
    S2["scoreB : 95<br/>(独立手抄副本)"]
    S3["profileA : 钥匙 0x101"]
    S4["profileB : 钥匙 0x101<br/>(配了同一把钥匙!)"]
    S5["profileC : 钥匙 0x202<br/>(全新另一把钥匙)"]
  end

  subgraph HEAP["堆内存 (大仓库储物柜区)"]
    direction TB
    H1["储物柜 0x101<br/>name: '小明'<br/>city: '上海' → '北京'"]
    H2["储物柜 0x202<br/>name: '小明'<br/>city: '北京'"]
  end

  S3 -->|"指向同一柜子"| H1
  S4 -->|"指向同一柜子"| H1
  S5 -->|"指向新柜子"| H2
```

> **类比边界提醒**：真实计算机内存里当然没有金属铜钥匙，栈格子里存放的是指向堆内存块的二进制内存地址编号；此外，如果有一天没有任何变量再拿着 `0x101` 的钥匙，你也不用像现实租柜子那样手动去退租——V8 引擎内置的**垃圾回收（Garbage Collection，简称 GC，自动清理不再被任何变量引用的废弃堆内存的“幕后保洁员”）**会自动把这块空间回收（内存泄漏排查将在 `L39` 专题深入）。

---

### 3.2 `const` 的真相与对象 `===` 比较的秘密

看懂“便利贴与储物柜钥匙”后，两个困扰无数新手的反直觉问题瞬间就能迎刃而解！

> **新术语解释**：
> 1. **常量绑定（`const`）与可变性（Mutability）** —— `const` 声明锁死的是“变量标签本身不能被重新赋值成新值或新钥匙”；而**可变性**指对象和数组在默认情况下允许你通过已有钥匙直接原地修改内部属性或元素（例如 `profileB.city = "北京"`）。
> 2. **引用相等与值相等（Reference Equality vs Value Equality）** —— 用严格相等运算符 `===` 比较两个原始值时，比较的是**内容相不相等**（`80 === 80` 为 `true`）；但用 `===` 比较两个对象或数组时，JavaScript **完全不看柜子里的内容长什么样**，只比较**两把钥匙的编号是不是同一个（引用相等）**！

#### 生活化类比：把钥匙焊死在手腕上

- 很多新手看到 `const`（英文 Constant，常量），误以为 `const profileA = { name: "小明", city: "上海" }` 意味着整个对象被冻成冰块、里面的字段全都不能改。
- **真相完全不同**：`const` 的真实作用是**用一根铁链把“101 号钥匙”焊死在 `profileA` 的手腕上**——
  - ❌ **绝对禁止换钥匙**：你不能写 `profileA = { name: "王五", city: "广州" }`，因为这相当于想把手腕上焊死的 `0x101` 钥匙扯下来换成 `0x303` 钥匙，TypeScript 编译器会立刻弹出 `TS2588` 拦住你！
  - ✅ **允许开门改柜子里的东西**：你依然可以顺着焊在手腕上的 `0x101` 钥匙打开柜门，把里面的 `city` 改成 `"北京"`（`profileA.city = "北京"`）！
- **同样的钥匙逻辑解释 `===`**：
  - `profileA === profileB` → 两把钥匙都是 `0x101`（指向同一个储物柜）→ **`true`**！
  - `profileA === profileC` → 尽管 `0x101` 和 `0x202` 两个柜子里都放着 `{ name: "小明", city: "北京" }`，长相一模一样，但钥匙编号不同 → **`false`**！

> **类比边界提醒**：日常写 TypeScript 时请养成一条黄金习惯——**默认优先用 `const`，只有明确需要给变量本身重新赋值（如循环计数、累加金额 `finalScore = ...`）时才用 `let`**。至于“如何连柜子里面的属性也不让人随便改”，单靠 `const` 做不到，我们会在 `L06` 用 TypeScript 的 `readonly`（只读）修饰符彻底解决它！

---

### 3.3 函数传参的副作用，以及浅拷贝 vs 深拷贝

明白了引用共享，就能看透开发中非常隐蔽的一类事故：把一个对象传给函数，结果原对象被函数偷偷改坏了。

> **新术语解释**：
> 1. **副作用（Side Effect）** —— 函数除了计算并返回结果之外，还顺手修改了外部传入的对象、外部变量或外部环境状态的行为。未经明确约定就原地修改入参对象，是中大型项目里最难排查的 Bug 源头之一。
> 2. **展开运算符（Spread Operator，`...`）** —— 写在对象 `{ ...obj }` 或数组 `[...arr]` 里的三个点语法，作用就像“把原袋子倒扣摊开”，把原对象/数组**第一层**的所有属性或元素抄进一个新大括号/新中括号里。
> 3. **浅拷贝（Shallow Copy）** —— 用 `{ ...obj }` 或 `[...arr]` 造出来的副本。它只为**最外层**租了一个新储物柜；如果原对象里面还套着子对象（如 `address: { city: "上海" }`）或子数组（如 `tags: ["VIP"]`），拷贝过去的依然只是指向内层旧柜子的**同号子钥匙**！
> 4. **深拷贝（Deep Copy）与 `structuredClone`** —— 从最外层到最内层，把所有嵌套的子对象、子数组一层一层全部重新租新储物柜、彻底斩断一切共享引用的克隆方式。现代 Node.js（`>= 17`，本教程锁定 `>= 22.14`）与主流浏览器原生内置了全局函数 `structuredClone(obj)`，一行即可完成标准深拷贝。

#### 生活化类比：换了个新背包，但背包里还是同一把保险箱钥匙

想象 `nestedAccount` 是一个背包，里面装着：
- 一张写着名字的便利贴：`name: "小刚"`
- 一把指向家庭住址保险箱的子钥匙：`address`（钥匙 `0x205`）
- 一把指向标签盒子的子钥匙：`tags`（钥匙 `0x206`）

1. **浅拷贝 `const shallowCopy = { ...nestedAccount }`** = 买了一个**新背包**，把 `name` 便利贴重抄了一份放进去，但把 `0x205` 和 `0x206` 两把子钥匙**原样配了一份**塞进新背包！
   - 改 `shallowCopy.name` → 只改了新背包里的便利贴，原背包不受影响；
   - 改 `shallowCopy.address.city` 或往 `shallowCopy.tags` 追加内容 → 用同一把子钥匙打开了同一个保险箱，**原背包的嵌套数据再次惨遭“隔山打牛”**！
2. **深拷贝 `const deepCopy = structuredClone(safeAccount)`** = 不仅买了新背包，还把里面的住址保险箱和标签盒子也全部原样新买一套（`0x305`、`0x306`），彻底各过各的日子！

```mermaid
flowchart LR
  subgraph SHALLOW["浅拷贝：{ ...nestedAccount } (只隔离第一层)"]
    direction TB
    O1["nestedAccount (0x201)<br/>name: '小刚'"]
    C1["shallowCopy (0x202 新壳)<br/>name: '小刚(浅拷贝)'"]
    SUB1["共享内层 address (0x205)<br/>city: '上海' → '深圳' (被污染!)"]
    O1 -->|"共用旧钥匙 0x205"| SUB1
    C1 -->|"共用旧钥匙 0x205"| SUB1
  end

  subgraph DEEP["深拷贝：structuredClone(safeAccount) (逐层彻底隔离)"]
    direction TB
    O2["safeAccount (0x301)<br/>name: '小丽'"]
    C2["deepCopy (0x302 新壳)<br/>name: '小丽(深拷贝)'"]
    SUB2["原内层 address (0x305)<br/>city: '上海' (安全未变)"]
    SUB3["新内层 address (0x306)<br/>city: '深圳' (互不干扰)"]
    O2 --> SUB2
    C2 --> SUB3
  end
```

> **类比边界提醒**：`structuredClone()` 虽然极其好用，但它并不是万能魔法——**它只能克隆纯数据（对象、数组、数字、字符串、日期等），不能克隆函数（Function）或浏览器 DOM 节点**。如果你往一个带函数（方法）的对象上调用 `structuredClone()`，运行时会直接抛出名为 **`DataCloneError`（无法克隆错误）** 的异常（详见第 7 节 FAQ Q4）。

---

### 3.4 变量的活动边界：词法作用域、块级作用域、变量遮蔽与禁用 `var`

搞懂了“数据怎么存”，现在来揭开第 2 节“灵异事件 2（加的 20 分凭空消失）”的谜底：**作用域**。

> **新术语解释**：
> 1. **作用域（Scope）与词法作用域（Lexical Scope）** —— **作用域**决定了“一个变量在代码的哪些区域里能被看见和读写”；**词法作用域**意思是：这种可见范围完全在**你写代码的那一刻，由花括号 `{ ... }` 的嵌套位置静态定死**，而不是等程序运行时看谁调用了它才临时决定。
> 2. **块级作用域（Block Scope）与模块顶层 / 全局作用域（Module / Global Scope）** —— 任何一对包裹语句的花括号 `{ ... }`（如 `if (...) { ... }`、`for (...) { ... }`、函数体 `{ ... }`）都会用 `const`/`let` 划出一间私密的**块级作用域**；而写在文件最外层（不包在任何花括号里）的变量，在本仓库采用的现代 **ES 模块（ESM，让每个文件默认各自独立的标准模块化机制，详见 `L11`）**下属于**模块顶层作用域**（仅对当前文件内所有层级可见，不会像老式浏览器脚本的**全局作用域**那样污染其他文件）。
> 3. **作用域链（Scope Chain）** —— 当代码在某个内层房间里用到变量 `storeName` 时，引擎会先在当前房间找；找不到就往外一层房间找；还找不到就继续往外直到文件顶层——这条**只能从内向外、绝不反向**的寻路链条就是作用域链。
> 4. **变量遮蔽（Variable Shadowing）** —— 内层房间声明了一个和外层房间**完全同名**的变量，导致在内层房间提到这个名字时，引擎第一时间就找到了内层变量并停下查找，外层的同名变量仿佛被“遮挡”了一样暂时看不见也改不到。
> 5. **旧式声明 `var` 与变量提升（Hoisting）** —— 早期 JavaScript（2015 年以前）用来声明变量的旧关键词。`var` 有两大臭名昭著的缺陷：① 它**无视 `if`/`for` 的块级花括号**，块内声明的变量会直接泄漏到块外；② 它的声明会被引擎偷偷“抬升”到所在函数或文件顶部（称为**变量提升**），导致在声明语句之前访问它居然不报错而是静默返回 `undefined`。**现代 TypeScript 工程一律彻底禁用 `var`，永远只用 `const` 和 `let`！**

#### 生活化类比：装着“单向透视玻璃”的套房

把你的 TypeScript 文件想象成一栋层层嵌套的办公套房，每一对花括号 `{ ... }` 就是一间**装了单向透视玻璃的玻璃房**：
- **单向规则**：站在最里面的 `if` 玻璃房里，你可以透过玻璃往外看见函数房间里的 `orderAmount`，也能看见最外面大厅（模块顶层）里的 `storeName`；但站在外面大厅的人，**绝对看不见** `if` 玻璃房里藏着的 `discountTag`！一旦程序执行走出 `if` 的右花括号 `}`，这间玻璃房连同里面的局部变量就会被清理销毁。
- **变量遮蔽**：如果外层函数房间桌子上放了一台贴着 `finalScore` 标签的计算器（显示 `80`），你走进 `if` 玻璃房时手滑多写了一句 `let finalScore = baseScore + 20;`——这就等于在玻璃房里**另外买了一台也贴着 `finalScore` 标签的新计算器**按出了 `100`！等走出 `if` 玻璃房，新计算器被扔掉，外面桌子上原来的老计算器从头到尾都没人碰过，依然显示 `80`！

```mermaid
flowchart TD
  subgraph TOP["模块顶层作用域 (公共大厅)"]
    direction TB
    TOP_NODE["顶层变量<br/>storeName = '极客书店'<br/>defaultCurrency = 'CNY'"]
    subgraph FN["函数作用域 (外层套间)"]
      direction TB
      FN_NODE["函数局部变量<br/>orderAmount = 120<br/>greeting = '...'"]
      OUT["if 块外代码<br/>可访问 orderAmount / storeName"]
      subgraph BLK["if 块级作用域 (内层单向玻璃房)"]
        BLK_NODE["块内局部变量<br/>discountTag = '满百包邮'"]
      end
    end
  end

  BLK_NODE -.->|"作用域链：向外找函数层 (允许)"| FN_NODE
  FN_NODE -.->|"作用域链：继续向外找顶层 (允许)"| TOP_NODE
  OUT -.->|"❌ 严禁向内透视读取 (触发 TS2304)"| BLK_NODE
```

> **类比边界提醒**：再次强调“词法（Lexical）”二字的决定性含义——单向玻璃套房的嵌套关系，**只看函数在源码文件里“写在哪里”**，绝不看它“在哪里被调用”！如果函数 A 写在最外层大厅里，即使你在另一个有同名局部变量的函数 B 里面调用 A，A 看到的依然是它定义所在的大厅，完全看不见调用者 B 房间里的私密变量（马上在 Demo 2 实验 2 眼见为实！）。

---

## 4. 最小化独立 Demo 演练

> 记住我们的学习铁律：光听类比容易产生“我懂了”的错觉。下面我们通过 2 个零业务噪音的最小化独立 Demo，亲手运行、逐行拆解并亲手改错验证！

### 4.1 Demo 1：值类型、引用类型、“隔山打牛”与深浅拷贝实验室

- **所在目录**：`demos/L04-D01-value-vs-reference-copy/`
- **本 Demo 只讲透一件事**：用 4 组递进对照实验，证明原始值拷贝、引用共享与 `const` 锁点、函数传参副作用，以及浅拷贝 `{ ...obj }` 与深拷贝 `structuredClone()` 的本质差异。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck
pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：原始值赋值（手抄便利贴，互不影响） ===
scoreA = 80（未受影响），scoreB = 95
scoreA === scoreB ? false
null === undefined ? false
typeof null = "object"（历史遗留怪癖，但 null 本质仍是原始值！）

=== 实验 2：引用类型赋值（配同号钥匙）+ const 真相 + === 对比 ===
修改 profileB.city 后 -> profileA.city = "北京"（隔山打牛被改掉了！）
profileA === profileB ? true（同一把钥匙 -> true）
profileA === profileC ? false（长相相同但钥匙不同 -> false）

=== 实验 3：函数传参（原始值安全拷贝 vs 对象引用隐蔽副作用） ===
传入数字后 -> 原 baseFee = 50（不变），返回值 doubledFee = 100
传入对象后 -> 原 memberProfile.city = "成都"（被函数偷偷改掉了！）

=== 实验 4：浅拷贝 ({ ...obj }) 嵌套陷阱 vs structuredClone() 深拷贝 ===
[浅拷贝测试]
  原对象 name = "小刚"（第一层确实没变）
  原对象 address.city = "深圳"（内层对象依然隔山打牛！）
  原对象 tags = [VIP, 新标签]（内层数组同样被污染！）
  shallowCopy.address === nestedAccount.address ? true
[深拷贝测试]
  原对象 name = "小丽"（安全未变）
  原对象 address.city = "上海"（内层对象安全隔离！）
  原对象 tags = [VIP]（内层数组安全隔离！）
  deepCopy.address === safeAccount.address ? false
```

#### 第 2 步：逐段拆解代码（零跳步，完整覆盖第 1–101 行）

打开 `demos/L04-D01-value-vs-reference-copy/src/index.ts`，我们将 101 行源码按逻辑拆成 3 个完整片段逐行对照，不省略任何一行：

**片段 A：类型定义与实验 1（第 1–27 行）**

```ts
// demos/L04-D01-value-vs-reference-copy/src/index.ts (第 1–27 行)
type SimpleProfile = {
  name: string;
  city: string;
};

type MemberAccount = {
  name: string;
  tags: string[];
  address: {
    city: string;
    zipCode: string;
  };
};

// === 实验 1：原始值赋值（手抄便利贴，各自独立） ===
console.log("=== 实验 1：原始值赋值（手抄便利贴，互不影响） ===");
const scoreA = 80;
let scoreB = scoreA; // 把数字 80 原封不动抄写到一张新便利贴 scoreB 上
scoreB = 95; // 只涂改了 scoreB 这张便利贴

console.log(`scoreA = ${scoreA}（未受影响），scoreB = ${scoreB}`);
console.log(`scoreA === scoreB ? ${scoreA === scoreB}`);

const explicitEmpty: null = null; // 程序员主动声明“这里明确为空”
const notAssignedYet: undefined = undefined; // 系统默认的“尚未赋值/缺失”
console.log(`null === undefined ? ${explicitEmpty === notAssignedYet}`);
console.log(`typeof null = "${typeof explicitEmpty}"（历史遗留怪癖，但 null 本质仍是原始值！）`);
```

- **第 6–13 行**：`MemberAccount` 故意设计了**两层结构**——外层有普通字符串 `name`，内部还嵌套了一个数组 `tags: string[]` 和一个子对象 `address: { city, zipCode }`，专门用来在实验 4 揭穿浅拷贝的局限。
- **第 17–27 行**：数字 `80` 属于原始值，改 `scoreB` 丝毫不影响 `scoreA`；同时注意第 27 行 `typeof null` 竟然打印 `"object"`，这是 1995 年 JavaScript 第一版留下的著名历史 Bug（我们会在第 5 节揭秘），记住 **`null` 本质是原始值，绝不是引用对象**。

**片段 B：实验 2 与实验 3（第 29–63 行）**

```ts
// demos/L04-D01-value-vs-reference-copy/src/index.ts (第 29–63 行)
// === 实验 2：引用类型赋值（配同号钥匙，隔山打牛）+ const 真相 + === 对比 ===
console.log("\n=== 实验 2：引用类型赋值（配同号钥匙）+ const 真相 + === 对比 ===");
const profileA: SimpleProfile = { name: "小明", city: "上海" };
const profileB = profileA; // 并没有复制新对象，而是配了一把指向同一个储物柜的钥匙！

// 哪怕 profileA 和 profileB 都用 const 声明，依然可以通过钥匙修改柜子里的属性
profileB.city = "北京";

// profileC 长得和 profileA 一模一样，但它是单独新建的另一个储物柜
const profileC: SimpleProfile = { name: "小明", city: "北京" };

console.log(`修改 profileB.city 后 -> profileA.city = "${profileA.city}"（隔山打牛被改掉了！）`);
console.log(`profileA === profileB ? ${profileA === profileB}（同一把钥匙 -> true）`);
console.log(`profileA === profileC ? ${profileA === profileC}（长相相同但钥匙不同 -> false）`);

// === 实验 3：函数传参的隐蔽副作用（原地修改外部对象） ===
console.log("\n=== 实验 3：函数传参（原始值安全拷贝 vs 对象引用隐蔽副作用） ===");
function tryDoubleNumber(price: number): number {
  // 哪怕在函数内部直接把参数 price 改翻倍，改的也只是手抄过来的新便利贴，完全伤不到外面的 baseFee
  price = price * 2;
  return price;
}

function relocateProfileInPlace(profile: SimpleProfile, nextCity: string): void {
  // 危险示范：直接原地修改外部传进来的对象属性（产生了“副作用”）
  profile.city = nextCity;
}

const baseFee = 50;
const doubledFee = tryDoubleNumber(baseFee);
console.log(`传入数字后 -> 原 baseFee = ${baseFee}（不变），返回值 doubledFee = ${doubledFee}`);

const memberProfile: SimpleProfile = { name: "小红", city: "杭州" };
relocateProfileInPlace(memberProfile, "成都");
console.log(`传入对象后 -> 原 memberProfile.city = "${memberProfile.city}"（被函数偷偷改掉了！）`);
```

- **第 31–42 行**：`profileA` 和 `profileB` 都用 `const` 声明，但第 35 行 `profileB.city = "北京"` 依然顺畅执行并同步改变了 `profileA.city`；而第 38 行全新创建的 `profileC` 虽然内容与 `profileA` 一字不差，`profileA === profileC` 却是 `false`！
- **第 46–63 行**：对比两个函数——`tryDoubleNumber` 哪怕在内部把参数 `price` 直接改写成了 `price * 2`，外部的 `baseFee` 依然稳稳是 `50`；而 `relocateProfileInPlace` 拿到了 `memberProfile` 的同一把钥匙，一改 `profile.city` 就顺带改坏了外部对象。

**片段 C：实验 4（第 65–101 行）**

```ts
// demos/L04-D01-value-vs-reference-copy/src/index.ts (第 65–101 行)
// === 实验 4：浅拷贝（{ ...obj }）的嵌套大坑 vs structuredClone() 彻底深拷贝 ===
console.log("\n=== 实验 4：浅拷贝 ({ ...obj }) 嵌套陷阱 vs structuredClone() 深拷贝 ===");
const nestedAccount: MemberAccount = {
  name: "小刚",
  tags: ["VIP"],
  address: { city: "上海", zipCode: "200000" },
};

// 浅拷贝：只把最外层壳子抄了一遍，内层 address 和 tags 依然共用旧钥匙！
const shallowCopy: MemberAccount = { ...nestedAccount };
shallowCopy.name = "小刚（浅拷贝副本）";
shallowCopy.address.city = "深圳";
shallowCopy.tags.push("新标签");

console.log("[浅拷贝测试]");
console.log(`  原对象 name = "${nestedAccount.name}"（第一层确实没变）`);
console.log(`  原对象 address.city = "${nestedAccount.address.city}"（内层对象依然隔山打牛！）`);
console.log(`  原对象 tags = [${nestedAccount.tags.join(", ")}]（内层数组同样被污染！）`);
console.log(`  shallowCopy.address === nestedAccount.address ? ${shallowCopy.address === nestedAccount.address}`);

const safeAccount: MemberAccount = {
  name: "小丽",
  tags: ["VIP"],
  address: { city: "上海", zipCode: "200000" },
};

// 深拷贝：structuredClone 会把所有嵌套的对象与数组彻底克隆出全新独立储物柜
const deepCopy: MemberAccount = structuredClone(safeAccount);
deepCopy.name = "小丽（深拷贝副本）";
deepCopy.address.city = "深圳";
deepCopy.tags.push("新标签");

console.log("[深拷贝测试]");
console.log(`  原对象 name = "${safeAccount.name}"（安全未变）`);
console.log(`  原对象 address.city = "${safeAccount.address.city}"（内层对象安全隔离！）`);
console.log(`  原对象 tags = [${safeAccount.tags.join(", ")}]（内层数组安全隔离！）`);
console.log(`  deepCopy.address === safeAccount.address ? ${deepCopy.address === safeAccount.address}`);
```

> **代码小贴士（首次出现的两个数组常用方法）**：
> - `tags.push("新标签")`：数组的 **`.push(...)`** 方法会直接把新元素追加到原数组末尾（注意：这是原地修改原数组的操作！）。
> - `tags.join(", ")`：数组的 **`.join(分隔符)`** 方法会把数组里的所有元素用指定分隔符拼成一整段字符串方便打印（例如把 `["VIP", "新标签"]` 拼成 `"VIP, 新标签"`），它不会修改原数组。

- **第 74–83 行**：`shallowCopy.address === nestedAccount.address` 打印 **`true`**——铁证如山，浅拷贝虽然保护了顶层 `name`，却把内层对象 `address` 和内层数组 `tags` 的旧钥匙原封不动传了过去！
- **第 92–101 行**：换成 `structuredClone(safeAccount)` 后，`deepCopy.address === safeAccount.address` 打印 **`false`**，内层对象和数组全部安全隔离！

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（亲手撞破 `const` 红线，触发 `TS2588`）**：
1. 打开 `demos/L04-D01-value-vs-reference-copy/src/index.ts`，找到第 `35` 行 `profileB.city = "北京";` 的紧下方。
2. 在第 `36` 行临时新增下面这一行并保存（试图给 `const` 变量 `profileA` 换一把新钥匙）：
   ```ts
   profileA = { name: "王五", city: "广州" };
   ```
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(36,1): error TS2588: Cannot assign to 'profileA' because it is a constant.
   ```
5. **人话翻译与底层启示**：翻译过来是“不能给 `profileA` 重新赋值，因为它是一个常量”。对比上面第 `35` 行合法修改 `.city` 与第 `36` 行立刻被拦住的 `profileA = ...`，你再也不会混淆 `const` 锁死的是“钥匙绑定”而非“柜内属性”！
6. **还原代码**：删掉刚才新增的第 `36` 行并保存，运行 `typecheck` 确认恢复零报错。

**实验 B（把深拷贝退化成浅拷贝，亲眼复现“编译全绿却污染原数据”）**：
1. 找到 `demos/L04-D01-value-vs-reference-copy/src/index.ts` 第 `92` 行：
   ```ts
   const deepCopy: MemberAccount = structuredClone(safeAccount);
   ```
2. 把它临时改成浅拷贝并保存：
   ```ts
   const deepCopy: MemberAccount = { ...safeAccount };
   ```
3. 依次运行 `typecheck` 和 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck
   pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run start
   ```
4. **你会看到的真实对比**：`tsc --noEmit` 居然**完全不报错**（因为 `{ ...safeAccount }` 的类型依然符合 `MemberAccount`），但终端末尾 `[深拷贝测试]` 瞬间翻车：
   ```text
   [深拷贝测试]
     原对象 name = "小丽"（安全未变）
     原对象 address.city = "深圳"（内层对象安全隔离！）
     原对象 tags = [VIP, 新标签]（内层数组安全隔离！）
     deepCopy.address === safeAccount.address ? true
   ```
5. **底层启示**：浅拷贝导致的嵌套污染是一种**类型系统默认不会自动报错的运行时逻辑灾难**——只要对象超过一层嵌套且后续会被修改，切记不要盲目写 `{ ...obj }`！
6. **实验收尾**：将第 `92` 行改回 `const deepCopy: MemberAccount = structuredClone(safeAccount);` 并保存，重新运行 `start` 确认 `safeAccount.address.city` 恢复 `"上海"`。

---

### 4.2 Demo 2：词法作用域、块级作用域与变量遮蔽实验室

- **所在目录**：`demos/L04-D02-scope-and-shadowing/`
- **本 Demo 只讲透一件事**：用 3 组对照实验，验证块级作用域“单向玻璃墙”、词法作用域按定义位置查找的静态特性，以及变量遮蔽（Shadowing）如何静默吞掉外层变量更新。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck
pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：块级作用域单向玻璃（内层能看外层，外层看不见内层） ===
[函数作用域] 欢迎光临 极客书店，订单金额 120 元
[if 块内] 读取内层变量：满百包邮；也能透视外层：极客书店
[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag

=== 实验 2：词法作用域看“写在哪里”，不看“在哪调用” ===
[海外结账函数内] 直接读取局部变量 defaultCurrency = "USD"
[海外结账函数内] 调用顶层函数 readDefaultCurrency() 得到 = "CNY"（依然按定义位置读顶层 CNY！）

=== 实验 3：变量遮蔽（Variable Shadowing）正反对比 ===
  [反例 if 块内] 以为改好了 -> 内层局部 finalScore = 100
反例最终返回值：80（预期 100，外层变量压根没改到！）
  [正例 if 块内] 成功改写外层 -> 外层 finalScore = 100
正例最终返回值：100（预期 100，修改生效！）
```

#### 第 2 步：逐段拆解代码（零跳步，完整覆盖第 1–72 行）

打开 `demos/L04-D02-scope-and-shadowing/src/index.ts`，按 2 个完整片段逐行阅读：

**片段 A：顶层作用域、实验 1 与实验 2（第 1–33 行）**

```ts
// demos/L04-D02-scope-and-shadowing/src/index.ts (第 1–33 行)
// === 顶层（模块）作用域：整个文件内层都能向外看到它们 ===
const storeName = "极客书店";
const defaultCurrency = "CNY";

// === 实验 1：块级作用域“单向玻璃”（内层能看外层，外层看不见内层） ===
function printCheckoutBanner(orderAmount: number): void {
  const greeting = `欢迎光临 ${storeName}，订单金额 ${orderAmount} 元`;
  console.log(`[函数作用域] ${greeting}`);

  if (orderAmount >= 100) {
    // discountTag 出生在 if 的花括号房间内，只在这个块级作用域里存活
    const discountTag = "满百包邮";
    console.log(`[if 块内] 读取内层变量：${discountTag}；也能透视外层：${storeName}`);
  }

  // 动手改错实验 A 位置：在下面这行尝试访问 discountTag 会被 TS2304 直接拦截！
  console.log("[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag");
}

// === 实验 2：词法作用域看“写在哪里”，不看“在哪里被调用” ===
function readDefaultCurrency(): string {
  // 该函数写在文件顶层，因此它的外层永远是顶层作用域（defaultCurrency = "CNY"）
  return defaultCurrency;
}

function simulateOverseasCheckout(): void {
  // 在本函数内部声明了一个同名的局部 defaultCurrency（仅在本函数内生效）
  const defaultCurrency = "USD";
  console.log(`[海外结账函数内] 直接读取局部变量 defaultCurrency = "${defaultCurrency}"`);
  console.log(
    `[海外结账函数内] 调用顶层函数 readDefaultCurrency() 得到 = "${readDefaultCurrency()}"（依然按定义位置读顶层 CNY！）`,
  );
}
```

- **第 6–18 行**：`printCheckoutBanner` 内部清晰分出三层作用域：模块顶层（`storeName`）→ 函数体（`orderAmount`、`greeting`）→ `if` 块级房间（`discountTag`）。第 13 行站在最内层可以轻松读取 `discountTag` 和 `storeName`，但走出第 14 行的 `}` 后，`discountTag` 就彻底消失了。
- **第 21–33 行**：这是最容易刷新认知的一组实验！虽然 `readDefaultCurrency()` 是在 `simulateOverseasCheckout()` 内部（此时里面正有一个 `defaultCurrency = "USD"`）被调用的，但因为 `readDefaultCurrency` **本身是写在文件顶层的**，它的词法作用域链直接指向顶层的 `"CNY"`，完全不受调用者内部局部变量的影响！

**片段 B：实验 3 变量遮蔽正反对比与主执行区（第 35–72 行）**

```ts
// demos/L04-D02-scope-and-shadowing/src/index.ts (第 35–72 行)
// === 实验 3：变量遮蔽（Variable Shadowing）导致的隐蔽逻辑 Bug ===
function calcScoreWithShadowingBug(baseScore: number, hasBonus: boolean): number {
  let finalScore = baseScore;

  if (hasBonus) {
    // 经典暗坑：手滑多写了一个 let，在 if 块内新建了一个同名局部变量！
    // 它暂时遮蔽了外层 finalScore，但离开 if 块后立刻销毁，外层变量纹丝未动！
    let finalScore = baseScore + 20;
    console.log(`  [反例 if 块内] 以为改好了 -> 内层局部 finalScore = ${finalScore}`);
  }

  return finalScore;
}

function calcScoreCorrectly(baseScore: number, hasBonus: boolean): number {
  let finalScore = baseScore;

  if (hasBonus) {
    // 正确写法：去掉多余的 let，直接顺着作用域链修改外层的 finalScore
    finalScore = baseScore + 20;
    console.log(`  [正例 if 块内] 成功改写外层 -> 外层 finalScore = ${finalScore}`);
  }

  return finalScore;
}

console.log("=== 实验 1：块级作用域单向玻璃（内层能看外层，外层看不见内层） ===");
printCheckoutBanner(120);

console.log("\n=== 实验 2：词法作用域看“写在哪里”，不看“在哪调用” ===");
simulateOverseasCheckout();

console.log("\n=== 实验 3：变量遮蔽（Variable Shadowing）正反对比 ===");
const buggyResult = calcScoreWithShadowingBug(80, true);
console.log(`反例最终返回值：${buggyResult}（预期 100，外层变量压根没改到！）`);

const fixedResult = calcScoreCorrectly(80, true);
console.log(`正例最终返回值：${fixedResult}（预期 100，修改生效！）`);
```

- **对比第 42 行与第 54 行**：仅仅差了一个 `let` 关键词！第 42 行 `let finalScore = ...` 是在 `if` 块内新建同名变量遮蔽了外层，第 46 行 `return finalScore;` 拿到的还是原封不动的 `80`；第 54 行直接写 `finalScore = ...`（不加 `let`），引擎顺着作用域链向外找到第 50 行的外层变量并成功更新为 `100`！

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（强闯块级作用域“单向玻璃墙”，触发 `TS2304`）**：
1. 打开 `demos/L04-D02-scope-and-shadowing/src/index.ts`，找到第 `17` 行：
   ```ts
   console.log("[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag");
   ```
2. 把它临时改成尝试读取 `if` 块内的 `discountTag` 并保存：
   ```ts
   console.log(discountTag);
   ```
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(17,15): error TS2304: Cannot find name 'discountTag'.
   ```
5. **人话翻译与底层启示**：`TS2304` 意思是“找不到名为 `discountTag` 的变量名（标识符）”。如果你需要在 `if` 块外部也使用这个标签，正确做法是在 `if` **外面提前声明**（如 `let discountTag = "无优惠";`），再在 `if` 块内直接给它赋值（不加 `let`/`const`）！
6. **还原代码**：把第 `17` 行改回原样并保存，运行 `typecheck` 确认恢复零报错。

**实验 B（手滑多敲一个 `let`，复现“编译全绿却算错分”）**：
1. 打开 `demos/L04-D02-scope-and-shadowing/src/index.ts`，找到第 `54` 行（位于 `calcScoreCorrectly` 的 `if` 块内）：
   ```ts
   finalScore = baseScore + 20;
   ```
2. 在前面故意多敲一个 `let` 并保存：
   ```ts
   let finalScore = baseScore + 20;
   ```
3. 依次运行 `typecheck` 和 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck
   pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run start
   ```
4. **你会看到的真实输出**：`tsc --noEmit` 居然零报错通过（因为第 `55` 行打印了这个局部变量，连严格模式的未使用变量检查也没有触发！），但最后两行输出悄悄变成了：
   ```text
     [正例 if 块内] 成功改写外层 -> 外层 finalScore = 100
   正例最终返回值：80（预期 100，修改生效！）
   ```
5. **底层启示**：因为语法 100% 合法，变量遮蔽是最狡猾的逻辑 Bug 之一。以后写代码牢记两条护身铁律：① 修改外层已存在变量时，**绝对不要再敲 `let` 或 `const`**；② 给内层临时变量起一个更具体、不和外层重名的名字（例如 `bonusAdjustedScore`）！
6. **实验收尾**：删掉第 `54` 行多余的 `let` 并保存，重新运行 `pnpm run verify:lesson -- L04` 确认 2 个 Demo 全绿！

---

## 5. 底层原理剖析（知其然更知其所以然）

为了让你将来写 React 状态更新（Phase 2）、排查 Node.js 内存泄漏（Phase 6）甚至面对大厂技术面试都能从容降维打击，我们再往下掀开 4 个真实底层机制：

### 5.1 结合 `L03` 调用栈看真相：栈帧里放什么，堆里放什么？
上节课我们讲过，每调用一个函数，V8 引擎就会在**调用栈（Call Stack）**顶部压入一只新的“盘子”（栈帧）。每个栈帧的存储空间很小且规整，函数一执行完（出栈），整个盘子连同上面的局部变量就会瞬间清空：
- **原始值**体积小、结构简单，在通用心智模型中直接刻在栈帧盘子里，随盘子一起飞快创建和销毁（注：在真实的 V8 引擎底层，像超长字符串 `string` 这类长度不固定的原始值本体也会放进堆内存优化，但因为字符串一旦创建就不可原地修改，所以从编程语义上看仍完全等同于“按值独立拷贝、互不影响”）；
- **对象与数组**大小不固定（一个数组可能从 1 项涨到 10 万项），塞不进小盘子，必须放到宽敞的**堆内存（Heap）**里，栈帧盘子里只放一个极小的“堆内存地址指针（钥匙）”。

### 5.2 为什么说 JavaScript 的函数传参严格来讲全是“按值传递（Pass by Value）”？
网上很多二手文章说“JS 原始值按值传递，对象按引用传递”，其实更严谨的计算机科学表述是：**JavaScript 所有参数都是“按值传递”——传原始值时复制的是数据本身，传对象时复制的是那把“内存地址钥匙”的值！**
怎么一秒验证？看下面这个极简对照（只需阅读思考）：
- 如果你在函数里写 `profile.city = "成都"`：顺着复制过来的那把 `0x101` 钥匙开门改柜子 → **外部原对象跟着变**；
- 如果你在函数里写 `profile = { name: "路人", city: "天津" }`：你只是把函数自己栈帧里那把参数钥匙换成了新钥匙 `0x999`，**外部调用者手里的 `0x101` 钥匙丝毫未动，外部原对象依然是旧的！**

### 5.3 为什么 `typeof null === "object"`？
在 Demo 1 实验 1 里你亲眼看到了 `typeof null` 输出 `"object"`。这不是 `null` 变成了引用类型，而是 1995 年 JavaScript 第一版仅用 10 天开发出来时埋下的一个底层编码 Bug：当时引擎在最底层用最末尾 3 位 `0` 和 `1` 编号标记数据类型，对象类型恰好编成了 `000`，而代表“空”的 `null` 全部位都是 `0`，结果 `typeof` 误把 `null` 认成了 `"object"`。后来因为全世界的老网页已经依赖了这个行为，标准委员会为了不弄坏旧网站决定永久保留它。记住：**判断一个值是不是 `null`，永远直接写 `value === null`，不要用 `typeof`！**

### 5.4 为什么现代 TypeScript 彻底淘汰 `var`？
如果把 `L04-D02` 实验 1 里的 `const discountTag = "满百包邮";` 换成上古时期的 `var discountTag = "满百包邮";`，会发生两件极危险的事：
1. **冲破块级作用域墙**：`var` 只认函数边界，完全无视 `if`、`for` 的 `{}`，出了 `if` 块外面依然能读到 `discountTag`；
2. **变量提升（Hoisting）**：即使你在 `var x = 10;` 声明的**前面一行**就写 `console.log(x)`，老 JS 引擎也不会报错，而是把声明提前抬升并静默输出 `undefined`！
相比之下，`const` 和 `let` 严格遵守块级作用域，且在声明语句执行之前访问它们会立刻被 TypeScript 编译期和 JS 运行时双重拦截（这段声明前不可访问的禁止区域在规范里叫**暂时性死区 / TDZ**），彻底把“莫名其妙读到 `undefined`”和“循环变量串台”挡在了门外。

---

## 6. 综合小实验：联动 VS Code 调试器实况直击“隔山打牛” & Phase 0 结业体检

虽然 Phase 0 还没有进入 `projects/p1-...`，但今天是整个 **Phase 0（L01–L04）的收官课**！我们把 `L03` 沉淀的 `.vscode/launch.json` 调试器和今天 `L04` 的内存引用心智连成闭环，亲眼在调试器里看一次内存“隔山打牛”慢动作直播！

### 第 1 步：用断点侦探直播“隔山打牛”
1. 在 VS Code 编辑器中打开 `demos/L04-D01-value-vs-reference-copy/src/index.ts`。
2. 分别在第 **`35`** 行（`profileB.city = "北京";`）、第 **`76`** 行（`shallowCopy.address.city = "深圳";`）和第 **`94`** 行（`deepCopy.address.city = "深圳";`）的行号左侧点下小红点断点。
3. 切到左侧活动栏的 **“运行和调试（虫子图标）”**，顶部下拉菜单选择我们在 `L03` 配置好的通用项 **`调试当前打开的 TS 文件 (tsx)`**，按下 **`F5`** 启动！
4. 当黄色高亮条停在第 `35` 行（尚未执行该行）时：
   - 在左侧 **VARIABLES（变量）** 面板同时展开 `profileA` 和 `profileB`，确认此刻两个的 `city` 都是 `"上海"`；
   - 在左侧 **WATCH（监视）** 面板点 `+`，添加监视表达式：`profileA === profileB`（立刻显示 `true`）。
5. **屏住呼吸，按下一次 `F10`（单步跳过）执行第 35 行！**
   - 紧盯 VARIABLES 面板：你只执行了 `profileB.city = "北京"`，却亲眼看到上面的 **`profileA.city` 在同一毫秒跟着跳变成了 `"北京"`**！
6. 按 **`F5`** 继续跑向第 `76` 行（浅拷贝修改嵌套 `address.city`），在 WATCH 面板添加 `shallowCopy.address === nestedAccount.address`（显示 `true`），再按一次 **`F10`**，亲眼见证 `nestedAccount.address.city` 同步变成 `"深圳"`！
7. 再次按 **`F5`** 跑向第 `94` 行（深拷贝对照组），在 WATCH 面板添加 `deepCopy.address === safeAccount.address`（立刻显示 `false`），按一次 **`F10`** 执行后观察 VARIABLES 面板——这次 `deepCopy.address.city` 变成了 `"深圳"`，而原对象 **`safeAccount.address.city` 纹丝不动保持 `"上海"`**！按 `Shift + F5` 结束调试并取消刚才点的三个红点。

### 第 2 步：Phase 0 结业全仓验收体检
回到终端（仓库根目录），运行全仓库校验命令，验收整个 Phase 0（`L01`–`L04` 共 8 个最小化 Demo）的完整健康度：

```powershell
pnpm run verify:all
```

确认全部 8 个 Demo（`L01-D01` 到 `L04-D02`）的 `typecheck`、`any` 扫描与 `start` 全部退出码为 `0`，末尾打印 **`✅ 全部校验通过！`**。恭喜你，你的 Phase 0 编程心智与本地工程底座已 100% 准备就绪！

---

## 7. 高频报错与踩坑 FAQ

### Q1：运行 `tsc --noEmit` 报错 `TS2588: Cannot assign to 'xxx' because it is a constant.`，怎么修？
- **根因解析**：你用 `const` 声明了一个变量，后面又试图用 `xxx = 新值` 给这个变量重新赋值（把焊在手腕上的钥匙换掉）。
- **一步步修复法**：
  1. 先问自己：**这个变量本来就应该在后续被重新赋值吗**（比如累计总分 `finalScore`、条件分支结果 `discountTag`）？如果是，把声明处的 `const` 改成 `let`。
  2. 如果你原本只是想修改对象里的某个字段，检查是否手误把 `profile.city = "北京"` 写成了 `profile = "北京"`。

### Q2：明明在上面 `if` 里声明了变量，出了 `if` 用它就报 `TS2304: Cannot find name 'xxx'.`？
- **根因解析**：`const` 和 `let` 受**块级作用域（`{ ... }`）**约束，出生在 `if` 或 `for` 花括号里面的变量，一出右括号 `}` 就立刻销毁，外层代码看不见它。
- **一步步修复法**：
  1. 在 `if` 块的**外层（上方）**先用 `let` 声明并给一个默认初始值，例如：
     ```ts
     let discountTag = "标准运费";
     if (orderAmount >= 100) {
       discountTag = "满百包邮"; // 注意这里不加 let！
     }
     console.log(discountTag);
     ```
  2. 切记不要在 `if` 里面再加 `let`，否则会触发变量遮蔽，外层依然是 `"标准运费"`！

### Q3：两个对象内容一模一样，为什么 `objA === objB` 还是返回 `false`？那到底怎么比较它们内容相等？
- **根因解析**：对象是引用类型，`===` 比较的是两个变量手里的**堆内存地址钥匙编号**，只要是两次用 `{ ... }` 创建出来的独立对象，哪怕字段完全相同，钥匙也不同，结果必为 `false`。
- **一步步修复法**：
  1. 在业务代码里，如果需要比较两个扁平对象的内容是否相等，最直观、类型最安全的做法是**逐个对比关键原始值字段**：例如 `profileA.name === profileB.name && profileA.city === profileB.city`。
  2. 在自动化测试（`L11` 将引入的单元测试工具 Vitest）中，测试框架会提供专门的深度值比较断言 `expect(objA).toEqual(objB)` 来帮你一层一层比对所有字段内容！

### Q4：调用 `structuredClone(obj)` 时运行时报错 `DataCloneError: () => ... could not be cloned.` 是什么原因？
- **根因解析**：`structuredClone()` 只能深拷贝纯粹的数据结构（字符串、数字、布尔、数组、普通对象、日期等）；如果你的对象里夹带了**函数（方法）**，它在运行时无法被结构化克隆，就会抛出 `DataCloneError` 异常。
- **一步步修复法**：
  1. 养成企业级数据建模好习惯：**把纯数据对象（如订单数据 `Order`）和业务逻辑函数拆开存放**，不要把函数混塞进需要拷贝或传输的数据对象里。
  2. 如果对象里确实只有纯数据但你曾见过老教程写 `JSON.parse(JSON.stringify(obj))`（把对象先转成 JSON 文字再解析回新对象）来深拷贝——请优先使用现代原生的 `structuredClone(obj)`，因为 `JSON` 偏方会悄悄丢掉 `undefined` 属性、把 `Date` 日期对象变成普通字符串，遇到对象互相指向（循环引用）还会直接崩溃报错，而 `structuredClone()` 能妥善处理这些常见场景！

---

## 8. 阶梯式自测练习

> 请先独立思考并动手验证，再点开折叠面板逐条核对原理！

### 第一关：基础概念辨析（2 题）

**题 1**：不运行代码，仅凭今天建立的“便利贴 vs 储物柜钥匙”模型，预测下面 4 行 `console.log` 分别会输出什么？

```ts
let a = 10;
let b = a;
b = 20;

const item1 = { title: "书", price: 50 };
const item2 = item1;
item2.price = 80;
const item3 = { title: "书", price: 80 };

console.log(a);                 // 输出 1：？
console.log(item1.price);       // 输出 2：？
console.log(item1 === item2);   // 输出 3：？
console.log(item1 === item3);   // 输出 4：？
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - 输出 1：`10`
  - 输出 2：`80`
  - 输出 3：`true`
  - 输出 4：`false`
- **原理解析**：
  1. `a` 和 `b` 是数字原始值，赋值是手抄新便利贴，改 `b` 不影响 `a`（仍为 `10`）。
  2. `item2 = item1` 配了同一把储物柜钥匙，改 `item2.price` 会直接改掉共同柜子里的内容，所以 `item1.price` 变成 `80`，且 `item1 === item2` 为 `true`。
  3. `item3` 是另外新建的独立储物柜，虽然长相和 `item1` 一模一样，但钥匙不同，所以 `item1 === item3` 为 `false`。

</details>

**题 2**：已知有代码 `const user = { name: "张三", age: 20 };`，下面哪一项操作会在 TypeScript 编译期触发 `TS2588` 报错？
- A. `user.age = 21;`
- B. `user.name = "李四";`
- C. `user = { name: "李四", age: 21 };`
- D. `const copy = { ...user };`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**C**。
- **原理解析**：`const` 锁死的是变量 `user` 手腕上的钥匙不能更换。A 和 B 都是顺着原钥匙打开柜门修改内部属性，D 是读取属性创建新对象，三者均合法；只有 C 试图把 `user` 重新绑定到一个全新对象，必然触发 `TS2588: Cannot assign to 'user' because it is a constant.`。

</details>

### 第二关：火眼金睛读代码与排错题（2 题）

**题 3**：下面这段代码试图“安全复制一份购物车配置 `cartConfig` 并修改折扣信息”，作者自以为用了 `{ ...cartConfig }` 就不会改坏原对象。请问最后一行打印出的 `cartConfig.coupon.discount` 是多少？为什么？该如何修复？

```ts
const cartConfig = {
  owner: "小王",
  coupon: { code: "NEW10", discount: 10 },
};

const previewConfig = { ...cartConfig };
previewConfig.owner = "临时预览";
previewConfig.coupon.discount = 50;

console.log(cartConfig.owner);           // ?
console.log(cartConfig.coupon.discount); // ?
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`cartConfig.owner` 是 `"小王"`（没变），但 **`cartConfig.coupon.discount` 变成了 `50`（被改坏了！）**。
- **问题原因**：`{ ...cartConfig }` 是**浅拷贝**，只为最外层创建了新壳子，内部的 `coupon` 子对象依然和 `cartConfig.coupon` 共用同一把堆内存钥匙。
- **推荐修复写法**（使用 `structuredClone` 深拷贝）：
```ts
const previewConfig = structuredClone(cartConfig);
previewConfig.owner = "临时预览";
previewConfig.coupon.discount = 50;
// 此时 cartConfig.coupon.discount 安全保持为 10！
```

</details>

**题 4**：下面这个函数原本想在 `isMember === true` 时把运费 `shippingFee` 减免为 `0`，实际运行 `getShippingFee(true)` 却依然返回 `15`。请找出藏在哪一行的作用域 Bug 并给出修复代码：

```ts
function getShippingFee(isMember: boolean): number {
  let shippingFee = 15;
  if (isMember) {
    let shippingFee = 0; // 第 4 行
    console.log("会员免邮生效，当前运费：", shippingFee);
  }
  return shippingFee;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：**第 4 行**发生了**变量遮蔽（Variable Shadowing）**！多写了一个 `let`，在 `if` 块级作用域里新建了一个同名局部变量 `shippingFee = 0`，走出 `if` 块后立刻销毁，外层第 2 行的 `shippingFee` 从头到尾都是 `15`。
- **推荐修复写法**（删掉第 4 行多余的 `let`，直接改写外层变量）：
```ts
function getShippingFee(isMember: boolean): number {
  let shippingFee = 15;
  if (isMember) {
    shippingFee = 0;
    console.log("会员免邮生效，当前运费：", shippingFee);
  }
  return shippingFee;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请临时打开 `demos/L04-D01-value-vs-reference-copy/src/index.ts`，在文件最末尾编写一个**无副作用的纯更新函数** `updateAccountCity(account: MemberAccount, newCity: string): MemberAccount`：
- **功能要求**：
  1. 接收一个 `MemberAccount` 对象和一个新城市名 `newCity`；
  2. 使用 `structuredClone` 深拷贝一份新副本，只修改新副本的 `address.city` 为 `newCity`，并返回这个新副本；
  3. 调用它测试：`const updatedAccount = updateAccountCity(safeAccount, "广州");`，在控制台打印验证：
     - `safeAccount.address.city` 依然是 `"上海"`（原对象毫发无损）；
     - `updatedAccount.address.city` 是 `"广州"`；
     - `updatedAccount.address === safeAccount.address` 为 `false`（钥匙彻底断开）；
  4. 运行 `typecheck` 和 `start` 确认零报错且输出完全符合预期；
  5. **验收收尾**：删掉刚才临时追加的拓展代码并保存，运行 `pnpm run verify:lesson -- L04` 确认恢复全绿！

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 绝不直接写 `account.address.city = newCity`（那会污染调用者传进来的原对象）；
  2. 先用 `const clonedAccount = structuredClone(account);` 克隆一份逐层独立的新对象；
  3. 修改 `clonedAccount.address.city = newCity;` 并返回 `clonedAccount`。
- **参考实现（临时追加在 `L04-D01/src/index.ts` 末尾验证，测完记得还原）**：
```ts
function updateAccountCity(account: MemberAccount, newCity: string): MemberAccount {
  const clonedAccount = structuredClone(account);
  clonedAccount.address.city = newCity;
  return clonedAccount;
}

console.log("\n=== 拓展题验证：无副作用更新嵌套城市 ===");
const updatedAccount = updateAccountCity(safeAccount, "广州");
console.log(`原对象城市 = "${safeAccount.address.city}"（预期 "上海"）`);
console.log(`新对象城市 = "${updatedAccount.address.city}"（预期 "广州"）`);
console.log(`内层 address 是否共用钥匙 ? ${updatedAccount.address === safeAccount.address}`);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **原始值抄便利贴，引用类型配钥匙**：原始值（`string`/`number`/`boolean`/`undefined`/`null`）赋值互不干扰；对象与数组赋值只复制了指向同一堆内存储物柜的地址钥匙，改一处就会“隔山打牛”。
2. **`const` 锁钥匙不锁柜内，对象 `===` 比钥匙不比长相**：默认一律优先用 `const`，需要重绑变量时才用 `let`；比较两个对象是否相同内容时切勿直接 `===`。
3. **浅拷贝 `{ ...obj }` 只救第一层，多层嵌套请用 `structuredClone()`**：并且切记不要在函数里随意原地修改外部传入的对象参数（避免副作用）。
4. **花括号 `{}` 是单向透视玻璃房**：作用域链只能“由内向外找”，外层看不到内层；词法作用域由代码“写在哪里”静态定死；永远不用老式 `var`，警惕内层误写 `let` 引发的变量遮蔽。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 内存 / 栈内存 / 堆内存（Memory / Stack / Heap） | 运行时高速工作台；栈放规整的原始值与钥匙地址，堆放大小可变的对象与数组本体 |
| 原始类型 vs 引用类型（Primitive vs Reference Type） | 便利贴直接存本体、赋值手抄副本 / 储物柜存本体、变量只存指向它的地址钥匙 |
| 引用 / 内存地址（Reference / Memory Address） | 用来定位堆内存中某个对象具体位置的唯一门牌号钥匙 |
| 空值（`null`） | 程序员主动赋值表示“明确为空”的原始值（`typeof null === "object"` 是历史遗留 Bug） |
| 垃圾回收（Garbage Collection / GC） | 引擎自动清理“已经没有任何变量拿着钥匙”的废弃堆内存的幕后保洁员 |
| 常量绑定（`const`）与可变性（Mutability） | `const` 锁死变量手腕上的钥匙不能换绑；可变性指允许顺着钥匙原地修改柜内属性或元素 |
| 引用相等 vs 值相等（Reference vs Value Equality） | `===` 对原始值比内容是否一样，对对象/数组只比两把钥匙是否指向同一储物柜 |
| 副作用（Side Effect） | 函数除返回结果外还偷偷修改了外部传入对象或外部变量的行为 |
| 展开运算符（`...`）与浅拷贝（Shallow Copy） | `{ ...obj }` / `[...arr]` 摊开第一层造新壳，但嵌套子对象/子数组仍共用旧钥匙 |
| 深拷贝（Deep Copy）与 `structuredClone` | 逐层彻底克隆出全新独立对象；现代 JS 内置 `structuredClone()`（不支持克隆函数，会报 `DataCloneError`） |
| 数组 `.push()` 与 `.join()` | `.push()` 原地向数组末尾追加元素；`.join()` 用分隔符把数组拼成字符串且不改原数组 |
| 词法作用域 / 块级作用域 / 模块顶层作用域 | 由代码书写花括号位置静态决定的可见边界；`{}` 划出私密块级房间；顶层变量在当前文件模块内共享 |
| 作用域链（Scope Chain） | 查找变量时从当前最内层代码块出发，逐层向外查找直到顶层的单向路径 |
| 变量遮蔽（Variable Shadowing） | 内层声明了与外层同名的变量，暂时挡住外层变量导致误以为改了外层的隐蔽暗坑 |
| 旧式声明 `var`、变量提升与暂时性死区（TDZ） | `var` 无视 `{}` 且声明被抬升易出事故，现代 TS 一律禁用；`const`/`let` 在声明前禁止访问（TDZ） |

### 本课 AI 辅助学习守则（阶段一：新手期·用苏格拉底追问校准内存心智）
今天涉及的内存引用与作用域都是“反直觉高发区”。当你看到一段代码的运行结果和自己脑子里的预测不一样时，**这是升级心智模型最宝贵的黄金瞬间**，千万不要把代码丢给 AI 喊“帮我改对”！

- **推荐这样用 AI（绿灯行为）**：
  - 使用 **“我的预测 vs 实际输出”苏格拉底追问模板**，强迫自己先说出错误猜测，再让 AI 帮你定位哪一步想偏了：
    > “我正在学习 TypeScript（Phase 0 第 4 课：内存引用与作用域）。下面这段代码我原本以为会输出 `[写出你的预测]`，但实际运行结果是 `[粘贴真实输出]`。请**不要直接给我改好的完整代码**，而是：① 用‘栈内存变量格 → 堆内存储物柜’的文字示意图，一步步画出执行过程；② 明确指出我刚才的心智模型究竟在哪一步想错了。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 遇到对象被意外改坏时，不问原因直接让 AI “给我加上深拷贝修复一下”——如果不搞清到底是哪一层引用被共享，未来写 React 状态更新（Phase 2）时依然会反复掉坑；
  - ❌ 盲目把 AI 给出的旧式 `var` 代码或过时 `JSON.parse(JSON.stringify(...))` 偏方直接抄进现代 TypeScript 项目。

### Phase 0 毕业寄语与下节预告
🎉 **恭喜你圆满通关 Phase 0（`L01`–`L04`）！** 从零搭建工具链、看透编译期与运行时、熟练使用 VS Code 断点侦探与读栈，再到今天彻底打通“栈/堆内存 + 作用域”底层心智，你已经告别了“对着黑盒盲抄代码”的新手焦虑期！

从下一课 **`L05`：类型是值的集合：基础类型、字面量类型、联合与交叉** 开始，我们将正式迈入 **Phase 1（TypeScript 语言本质与类型系统思维）**，并亲手创建你的第一个完整实战工程项目 **`projects/p1-cli-expense-tracker`（CLI 个人记账与预算分析引擎）**！你会彻底明白：为什么顶尖工程师都把 TypeScript 类型看作数学里的“集合”，而不是死记硬背的枯燥语法。我们 Phase 1 见！

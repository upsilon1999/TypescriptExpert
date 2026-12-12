# `L02`：`TypeScript 为什么存在？编译期检查 vs 运行时执行`

> **所属阶段**：`Phase 0 - 编程核心心智、运行原理与环境破冰` | **预计耗时**：`60–75 分钟` | **难度**：`★☆☆☆☆`
> **前置课程**：[L01 - 代码到底是怎么跑起来的？开发环境零踩坑搭建](../L01-how-code-runs-and-setup/02-lesson.md) | **关联 Demo**：[L02-D01](../../../demos/L02-D01-js-pitfalls-vs-ts-guard/README.md)、[L02-D02](../../../demos/L02-D02-compile-time-vs-runtime/README.md) | **关联项目**：`无（本课配综合小实验）`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说出至少 2 个纯 JavaScript 在真实业务里“写的时候不报警、跑起来却悄悄算错或当场崩溃”的典型隐患（如 `"100" + 50` 拼成 `"10050"`、字段名拼错算出 `NaN`、访问缺失字段触发 `TypeError`）。
- [ ] 用自己的话讲清 **编译期（Compile Time）** 与 **运行时（Run Time）** 的本质区别，以及 **类型擦除（Type Erasure）** 到底擦掉了什么。
- [ ] 亲手通过双命令对照实验验证：为什么同一段带类型错误的代码会被 `tsc --noEmit` 死死拦停，却仍然能被 `tsx` 直接跑通并算出错误结果。
- [ ] 学会把完整的 TypeScript 类型报错（如 `TS2345`、`TS2551`、`TS2741`）贴给 AI，精准追问“报错根因与运行时后果”，拒绝让 AI 敷衍消红线。

### 课前 1 分钟环境检查
请在仓库根目录（`TypescriptExpert`）打开终端，运行以下命令确认上一课的 `L01` 环境依然健康：

```powershell
# 确认 Node.js / pnpm 正常且上一课 Demo 校验通过
node -v
pnpm -v
pnpm run verify:lesson -- L01
```

如果终端底部打印出 `✅ 全部校验通过！`，说明你可以顺畅开启今天这节课！

> **如果你忘记了上节课的某个名词**：随时可以回看 [全局通俗术语词汇表](../../../docs/glossary.md)；今天所有新出现的专业词依然会在首次出现时用大白话当场讲透。

---

## 2. 痛点引入：为什么今天必须学这个？

假设你入职了一家电商公司，接手维护一套用纯 JavaScript 写的“订单结算功能”。今天大促上线前，你在电脑上跑了一遍，没看见任何红字报错，便安心下班了。

结果半小时后客服电话被打爆了：
- 一位买 100 元商品、运费 50 元的顾客，结账页面竟然向他收款 **`10050` 元**（只是因为商品价格不小心以文字 `"100"` 传了进来）；
- 另一笔机械键盘订单，因为某位同事手滑把 `order.price` 少打了一个字母写成 `order.pric`，商品小计居然打印出 **`NaN` 元**；
- 还有一批没填英文昵称的新用户，刚点进确认页整个页面就**白屏崩溃**了。

最让人崩溃的是：**这三个天大的乌龙，在纯 JavaScript 写代码和保存的那一刻，连一句警告都没有！**

今天这节课，我们就带你亲眼揭开“为什么中大型企业宁可多敲几个字符，也要全面采用 TypeScript”的底层真相，并且一次性吃透全套课程最重要的底层心智模型——**编译期检查 vs 运行时执行**。

---

## 3. 核心概念精讲

### 3.1 纯 JavaScript 的“太客气”陷阱：动态类型与隐蔽大雷

在看懂陷阱之前，我们先用大白话认清下面几个马上会用到的小概念：

> **新术语解释**：
> - **函数（Function）、参数（Parameter）与返回值（Return Value）** —— 函数就像一台可重复使用的“加工小机器”（例如专门算总价的机器）；**参数**是投进机器的原料（如商品价、运费）；**返回值**是机器加工完吐出来的成品（如总金额）。
> - **对象（Object）与属性（Property）** —— 对象是用大括号 `{ ... }` 把多条相关资料装在一起的“档案袋”（例如一张订单）；档案袋里每一条“名字: 值”（如 `price: 299`）叫做**属性**（也常叫字段）。
> - **动态类型（Dynamic Typing）** —— 写代码时不提前限制每个变量、参数里必须装数字还是文字，直到程序真正运行到那一行时，才临时看一眼里面装的是什么。
> - **隐式类型转换（Implicit Type Coercion）** —— JavaScript 发现两种不同类型的数据混在一起运算时，不经你同意就“自作主张”把其中一种悄悄转成另一种的行为。
> - **未定义值（`undefined`）** —— 表示“这里目前什么数据也没放，或者你查的这个字段根本不存在”的空缺状态。
> - **非数字（`NaN`，Not a Number）** —— 表示“数学计算彻底失败、算不出合法数字”的特殊结果（比如用 `undefined * 2`）。
> - **运行时异常（Exception / `TypeError`）与 `try...catch`** —— 程序跑着跑着突然撞墙中断叫做异常（例如试图把一个根本不存在的 `undefined` 转成大写字母，就会抛出 `TypeError` 类型异常）；`try...catch` 像车里的安全气囊，可以把原本会让程序直接闪退的异常接住并打印出来。

你可以把纯 JavaScript 想象成**一位“极度客气、从不说不”的糊涂收银员**：
1. 你递给他一张写着文字 `"100"` 的便签和一张 `50` 元钞票说“加起来”，他不问你是不是拿错了，悄悄触发**隐式类型转换**把 `50` 也当成文字，拼出 `"10050"` 还笑眯眯地说“算好了！”
2. 你在账单上把 `price` 手滑写成了 `pric`，他查不到这个字段也不提醒你，默默掏出一个空缺的 `undefined` 去乘以数量 `2`，最后在发票上印下 `NaN 元`。
3. 直到某位顾客刚好触发了“把不存在的买家姓名转大写”，这位收银员才当场愣住、直接宕机崩溃（`TypeError`）。

> **类比边界提醒**：JavaScript 的动态灵活性当年是为了让极简网页脚本更容易容错上手，并非语言设计者“故意挖坑”；只是当软件成长为成百上千个文件、多人协作处理真实资金与业务数据时，这种“过度热心替你瞎猜”的机制就会变成极难提前察觉的隐蔽地雷。

---

### 3.2 TypeScript 为什么存在：把炸雷消灭在起飞前

为了彻底治好纯 JS“写时不报、跑时才炸”的顽疾，TypeScript 引入了**静态类型检查**。

> **新术语解释**：
> - **静态类型（Static Typing）** —— 在代码真正运行之前，就提前规定好每份数据的种类，由检查工具通读全部源码，核对每一处传递与读取是否严丝合缝。
> - **数字类型（`number`）与布尔类型（`boolean`）** —— TypeScript/JavaScript 最常用的基础数据类型：`number` 代表所有数字（如 `100`、`299`）；`boolean` 代表真假判断（只有 `true` 真和 `false` 假两种值）。（上一课我们已认识了文字类型 `string`。）
> - **类型标注（Type Annotation）** —— 写在变量、函数参数或返回值后面的“冒号 + 类型名”贴纸（例如 `price: number`），用来明确告诉编译器“这里只允许放数字”。
> - **类型别名（Type Alias，即 `type`）** —— 用 `type 名字 = { ... }` 给一类对象画一张可复用的“结构蓝图”，规定它必须包含哪些字段、每个字段各是什么类型。

如果把运行程序比作**开飞机上天**：
- **纯 JavaScript** 像是“直接点火起飞，飞到万米高空才发现油表线接反了（运行时才算错或崩溃）”；
- **TypeScript** 像是**起飞前的机械师安检表**：虽然起飞前多花几秒贴好规格标签（写 `: number` 和 `type Order`），但只要少拧一颗螺丝（漏填必填字段）、接错一根管子（把文字传给数字参数）或者写错零件编号（把 `price` 写成 `pric`），安检员（`tsc`）在地面上就把红灯亮起来，**连引擎都不让你启动**！

```mermaid
flowchart TD
  BUG["同一处失误<br/>(价格传成文字 '100' 或把 price 拼成 pric)"]
  JS_PATH["纯 JavaScript 路线<br/>无起飞前安检，一路放行"]
  TS_PATH["TypeScript 路线<br/>编码与 tsc --noEmit 阶段当场红灯拦截"]
  JS_BOOM["上线运行后惨案<br/>静默算出 10050 / NaN 或抛出 TypeError 崩溃"]
  TS_FIX["地面 10 秒原地修好<br/>隐患零机会进入线上"]

  BUG --> JS_PATH --> JS_BOOM
  BUG --> TS_PATH --> TS_FIX
```

> **类比边界提醒**：飞机的物理安检检查的是真实金属零件；而 TypeScript 的静态检查只核对你**源码里写好的逻辑和数据流是否自洽**——它管不到程序上线后外部用户或网络接口临时塞进来的脏数据（具体原因就在下一节的“类型擦除”真相里！）。

---

### 3.3 全套课程最核心的心智模型：编译期 vs 运行时与“类型擦除”

如果这节课你只能死死记住一件事，请记住下面这两组词的绝对边界：

> **新术语解释**：
> - **编译期（Compile Time）与运行时阶段（Run Time）** —— 写完 TypeScript 代码后，生命分成截然不同的两半：**编译期**是程序还没跑起来之前，由工具做静态检查（`tsc`）和格式转换的阶段；**运行时阶段**是代码真正交给 Node.js 或浏览器逐行干活、算出结果并打印输出的阶段。
> - **类型擦除（Type Erasure）** —— TypeScript 代码在交给 Node.js 或浏览器执行之前，所有类型标注（`: number`、`: string`）和 `type` 蓝图都会被**彻底擦除干净**，最终真正跑在引擎里的只是纯粹的 JavaScript 代码。

你可以用**“快递发货前的分拣核对贴纸”**来彻底看透类型擦除：
- **编译期** = 仓库分拣台。打包员照着贴纸（`price: number`）核对箱子里装的是不是合法货物；如果装错了（传了 `"100"`），分拣台立刻报警拦下！
- **类型擦除** = 核对通过准备装车前，分拣贴纸会被**全部撕掉**。
- **运行时** = 货车开上公路交给收货人（Node.js 引擎逐行执行纯 JS）。此时车厢里**已经没有任何 TypeScript 贴纸**了！

```mermaid
flowchart LR
  SRC["源码 (.ts)<br/>含 : number 与 type Order"]
  CT["阶段 1：编译期 (Compile Time)<br/>tsc --noEmit 核对所有类型贴纸"]
  ERASE["类型擦除 (Type Erasure)<br/>撕掉所有 : number 与 type 蓝图"]
  RT["阶段 2：运行时 (Run Time)<br/>Node.js 只执行擦除后的纯 JS"]

  SRC --> CT
  SRC --> ERASE --> RT
```

> **类比边界提醒**：绝大多数现代 TypeScript 类型语法（`: number`、`: string`、`type` 类型别名、`interface` 对象接口定义等）在运行时都会 100% 消失、零性能开销；极少数较老的特殊语法（如 `enum` 枚举，用来列举一组命名常量）会生成少量真实 JS 代码，本教程会尽量避开这类混淆边界的写法，保持编译期与运行时的绝对清爽。

正因为“类型贴纸在运行前已经被撕掉了”，由此直接推导出两条价值千金的工程真相（马上在 Demo 2 里亲手验证！）：
1. **跳过 `tsc --noEmit` 直接运行 `tsx` 是危险的**：`tsx` 为了启动快，直接跳过分拣台、撕掉贴纸就把车开上路了，哪怕代码里有类型错误它也会硬着头皮按纯 JS 跑！
2. **TS 不能替代对外部输入的运行时校验**：将来你的程序读取外部网页表单、损坏的 JSON 文件或第三方网络接口时，那些数据是在“货车已经上路之后（运行时）”才进来的，那时 TS 贴纸早就没了，必须在运行时做专门校验（我们将在 Phase 1 的 `L10` 专题深入掌握）。

---

## 4. 最小化独立 Demo 演练

> 纸上得来终觉浅，现在请你亲手运行两个独立 Demo：先亲眼目睹纯 JS 如何在你眼前静默算错，再亲手做一次“跳过 `tsc` 强跑 `tsx`”的颠覆性实验！

### 4.1 Demo 1：纯 JS 线上炸雷 vs TypeScript 保存即拦截

- **所在目录**：`demos/L02-D01-js-pitfalls-vs-ts-guard/`
- **本 Demo 只讲透一件事**：同一套电商订单算账逻辑，纯 JavaScript 版本（`src/js-pitfalls.mjs`）如何悄无声息算出 `"10050"` / `NaN` 与崩溃，以及 TypeScript 版本（`src/index.ts`）如何提前筑起防线。

*(小知识：文件名后缀 `.mjs` 表示“采用现代模块规范的纯 JavaScript 文件”，可以直接交给 `node` 运行。)*

#### 第 1 步：先运行纯 JS 反例版，亲眼看它怎么“静默算错”
确保终端停在仓库根目录 `TypescriptExpert`，先运行反例脚本：

```powershell
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start:js
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 坑 1：价格被当成文字拼接（静默算错，不报错！） ===
期望应收：150 元
实际算出：10050 元（静默算错，程序根本没报警！）

=== 坑 2：字段名少打一个字母（静默算出 NaN，不报错！） ===
期望小计：598 元
实际算出：NaN 元（把 NaN 打在账单上太吓人了！）

=== 坑 3：缺少字段还调用方法（直接运行时崩溃！） ===
运行时惨遭崩溃：TypeError: Cannot read properties of undefined (reading 'toUpperCase')
```

看，前两个坑连一行报错都没有，直接把 `10050 元` 和 `NaN 元` 打印了出来；第三个坑则是真正执行到 `formatCustomerName` 才炸出 `TypeError`！

#### 第 2 步：再运行 TypeScript 安全版看对比效果
接着依次执行安检与运行命令：

```powershell
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start
```

**预期输出：**
- `typecheck` 安静通过（无红字报错）；
- `start` 输出与下面完全一致：

```text
=== 场景 1：强类型数字加法（杜绝文字拼接） ===
应收总额：150 元（类型绝对安全）

=== 场景 2：订单蓝图约束字段名（拼错立刻编译拦截） ===
商品「机械键盘」小计：598 元

=== 场景 3：强制要求必填买家姓名（杜绝运行时崩溃） ===
规范化买家姓名：ALICE
```

#### 第 3 步：逐段拆解代码（零跳步）
先快速扫一眼纯 JS 反例 `demos/L02-D01-js-pitfalls-vs-ts-guard/src/js-pitfalls.mjs` 的关键源码（完整 43 行）：

```js
/**
 * L02-D01 反例对照：纯 JavaScript 没有编译期安检时的 3 个经典业务坑
 * 运行命令：pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start:js
 */

// === 坑 1：价格不小心传成了文字 "100"，JS 不报错却悄悄拼成 "10050" ===
console.log("=== 坑 1：价格被当成文字拼接（静默算错，不报错！） ===");

function addShippingFee(price, shippingFee) {
  return price + shippingFee;
}

const wrongTotal = addShippingFee("100", 50);
console.log(`期望应收：150 元`);
console.log(`实际算出：${wrongTotal} 元（静默算错，程序根本没报警！）`);

// === 坑 2：对象字段名少打了一个字母 e，JS 不报错却悄悄算出 NaN ===
console.log("\n=== 坑 2：字段名少打一个字母（静默算出 NaN，不报错！） ===");

const keyboardOrder = {
  itemName: "机械键盘",
  price: 299,
  quantity: 2,
};

// 故意把 price 错写成 pric，JS 读取不存在的属性会静默得到 undefined
const wrongSubtotal = keyboardOrder.pric * keyboardOrder.quantity;
console.log(`期望小计：598 元`);
console.log(`实际算出：${wrongSubtotal} 元（把 NaN 打在账单上太吓人了！）`);

// === 坑 3：缺少必填字段还调用文字方法，程序跑到这一行直接崩溃 ===
console.log("\n=== 坑 3：缺少字段还调用方法（直接运行时崩溃！） ===");

function formatCustomerName(order) {
  return order.customerName.toUpperCase();
}

// 这里用 try...catch（安全气囊）接住崩溃，方便把真实报错打印出来给你看
try {
  console.log(formatCustomerName(keyboardOrder));
} catch (error) {
  console.log(`运行时惨遭崩溃：${error.name}: ${error.message}`);
}
```

- **第 9–13 行**：函数 `addShippingFee` 没写任何类型限制，传入文字 `"100"` 和数字 `50` 时，加号 `+` 把 `50` 隐式转成 `"50"`，拼接成了 `"10050"`。
- **第 27 行**：`keyboardOrder` 里明明叫 `price`，手滑少打字母写成 `pric`，纯 JS 静默返回 `undefined`，再乘以 `2` 得出 `NaN`。
- **第 34–42 行**：`.toUpperCase()` 是字符串自带的“转成全大写字母”方法；但 `keyboardOrder` 根本没有 `customerName` 字段，于是对 `undefined` 调用 `.toUpperCase()` 当场抛出 `TypeError`，被外层的 `try...catch` 安全气囊接住并打印出来。

现在对照着打开 TypeScript 安全版 `demos/L02-D01-js-pitfalls-vs-ts-guard/src/index.ts`（完整 46 行）：

```ts
/**
 * L02-D01 正例对照：TypeScript 静态类型护栏把 3 个业务大雷消灭在运行前
 *
 * 本 Demo 只聚焦 1 件事：
 * 同样的“电商订单算账”逻辑，看看 TypeScript 如何靠类型标注提前拦住传参错、拼写错和漏字段。
 */

// 给“订单”对象画一张蓝图（类型别名），规定必须有哪些字段、各是什么类型
type Order = {
  itemName: string;
  price: number;
  quantity: number;
  customerName: string;
};

// === 场景 1：强类型数字加法（只收 number，杜绝文字拼接） ===
console.log("=== 场景 1：强类型数字加法（杜绝文字拼接） ===");

function addShippingFee(price: number, shippingFee: number): number {
  return price + shippingFee;
}

const safeTotal = addShippingFee(100, 50);
console.log(`应收总额：${safeTotal} 元（类型绝对安全）`);

// === 场景 2：订单蓝图约束字段名（拼错字母立刻被编译期拦截） ===
console.log("\n=== 场景 2：订单蓝图约束字段名（拼错立刻编译拦截） ===");

const keyboardOrder: Order = {
  itemName: "机械键盘",
  price: 299,
  quantity: 2,
  customerName: "alice",
};

const safeSubtotal = keyboardOrder.price * keyboardOrder.quantity;
console.log(`商品「${keyboardOrder.itemName}」小计：${safeSubtotal} 元`);

// === 场景 3：强制要求必填买家姓名（杜绝运行到一半崩溃） ===
console.log("\n=== 场景 3：强制要求必填买家姓名（杜绝运行时崩溃） ===");

function formatCustomerName(order: Order): string {
  return order.customerName.toUpperCase();
}

console.log(`规范化买家姓名：${formatCustomerName(keyboardOrder)}`);
```

对照着看 TypeScript 仅仅多加了哪两处“安全护栏”：
- **第 9–14 行（`type Order = { ... }`）**：画了一张订单蓝图，白纸黑字规定每笔订单都必须包含 `itemName`（文字）、`price`（数字）、`quantity`（数字）和 `customerName`（文字），缺一不可。
- **第 19 行与第 42 行**：在函数参数和括号后面加上 `: number` / `: Order` / `: string` 类型标注，明确约定“进机器的原料必须是什么类型、吐出来的成品是什么类型”。

#### 第 4 步：动手改错实验（Break-It Lab）
现在把刚才纯 JS 踩过的坑，故意搬到 TypeScript 里试试，亲眼看它怎么在地面拦住你！

##### 改错实验 A：把 `price` 故意少打一个字母写成 `pric`
1. 打开 `demos/L02-D01-js-pitfalls-vs-ts-guard/src/index.ts`，找到第 `36` 行：
   ```ts
   const safeSubtotal = keyboardOrder.price * keyboardOrder.quantity;
   ```
2. 临时改成 `keyboardOrder.pric` 并按 `Ctrl + S` / `Cmd + S` 保存：
   ```ts
   const safeSubtotal = keyboardOrder.pric * keyboardOrder.quantity;
   ```
3. 运行编译期类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(36,36): error TS2551: Property 'pric' does not exist on type 'Order'. Did you mean 'price'?
   ```
5. **人话翻译**：第 36 行第 36 列，`Order` 蓝图里根本没有叫 `pric` 的属性，你是不是想打 `price`？在纯 JS 里会悄无声息算出 `NaN`，在 TS 里一秒钟就抓了现行！
6. **还原代码**：改回 `keyboardOrder.price` 并保存，重跑 `typecheck` 确认无报错。

##### 改错实验 B：故意漏填必填字段 `customerName`
1. 确认实验 A 已还原后，打开 `src/index.ts` 找到第 `33` 行：
   ```ts
     customerName: "alice",
   ```
2. 临时把第 33 行整行删掉并保存，让 `keyboardOrder` 缺少买家姓名。
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(29,7): error TS2741: Property 'customerName' is missing in type '{ itemName: string; price: number; quantity: number; }' but required in type 'Order'.
   ```
5. **人话翻译**：第 29 行定义的 `keyboardOrder` 缺少必填属性 `customerName`，不符合 `Order` 蓝图！原本要等到运行到第 43 行 `.toUpperCase()` 才炸的 `TypeError`，在定义数据那一刻就被提前消灭了。
6. **还原代码**：补回 `customerName: "alice",` 并保存，重跑 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：编译期 vs 运行时（类型擦除与 `tsc` / `tsx` 对照实验）

- **所在目录**：`demos/L02-D02-compile-time-vs-runtime/`
- **本 Demo 只讲透一件事**：亲手验证“类型标注会在运行前被彻底擦除”，并且亲眼目睹“跳过 `tsc --noEmit` 直接用 `tsx` 跑带类型错的代码”会发生什么。

#### 第 1 步：先运行看正常效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run typecheck
pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：正常通过编译期安检后的运行时计算 ===
计算结果：150
运行时的真实数据类型 (typeof total)：number

=== 实验 2：运行时“类型擦除”真相观察 ===
运行时对象的真实字段清单：unitPrice, shippingFee, total
真相：源码里的 PriceSummary 与 : number 已在运行前被彻底擦除，零运行时残留。
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L02-D02-compile-time-vs-runtime/src/index.ts`，完整源码共 36 行：

```ts
/**
 * L02-D02：编译期检查 vs 运行时执行（类型擦除真相实验）
 *
 * 本 Demo 只聚焦 1 件事：
 * 亲手验证“TS 类型标注只在编译期（tsc）生效，运行前会被彻底擦除；跳过 tsc 直接跑 tsx 依然会放行类型 Bug”。
 */

// 这段 type 蓝图只存在于“编译期”，代码真正交给 Node.js 运行时它会被完全擦除
type PriceSummary = {
  unitPrice: number;
  shippingFee: number;
  total: number;
};

function calculateOrderTotal(unitPrice: number, shippingFee: number): number {
  return unitPrice + shippingFee;
}

// === 实验 1：正常通过编译期安检后的运行时计算 ===
console.log("=== 实验 1：正常通过编译期安检后的运行时计算 ===");

const total = calculateOrderTotal(100, 50);
console.log(`计算结果：${total}`);
console.log(`运行时的真实数据类型 (typeof total)：${typeof total}`);

// === 实验 2：运行时“类型擦除”真相观察 ===
console.log("\n=== 实验 2：运行时“类型擦除”真相观察 ===");

const summary: PriceSummary = {
  unitPrice: 100,
  shippingFee: 50,
  total,
};

console.log(`运行时对象的真实字段清单：${Object.keys(summary).join(", ")}`);
console.log("真相：源码里的 PriceSummary 与 : number 已在运行前被彻底擦除，零运行时残留。");
```

> **新术语解释**：
> - **`typeof` 运算符** —— JavaScript 内置的“运行时材质检测仪”，把它放在任意值前面（如 `typeof total`），就会在运行期返回一个表示它真实材质的字符串（例如 `"number"`、`"string"`、`"boolean"`）。

拆解里面几个第一次见的小写法：
- **第 24 行（`typeof total`）**：在运行阶段检测变量 `total` 里装的到底是不是一个真正的数字（正常情况输出 `"number"`）。
- **第 29–33 行（`total,` 简写）**：当对象里的属性名和外面现成的变量名一模一样时，写 `total,` 就等价于 `total: total,`，是现代 TS/JS 非常常见的省力简写。
- **第 35 行（`Object.keys(summary).join(", ")`）**：`Object.keys(summary)` 会把 `summary` 对象里所有真实存在的字段名提取成一个清单，`.join(", ")` 再把它们用逗号和空格拼成一行文字打印出来——你看，里面只有 `unitPrice, shippingFee, total`，根本没有 `PriceSummary` 或 `number` 的影子！

#### 第 3 步：本课最震撼的动手改错实验（Break-It Lab）
现在请你**故意传错一个类型**，然后分别运行 `typecheck` 和 `start`，亲眼见证编译期与运行时的惊人分叉！

1. 打开 `demos/L02-D02-compile-time-vs-runtime/src/index.ts`，找到第 `22` 行：
   ```ts
   const total = calculateOrderTotal(100, 50);
   ```
2. 把数字 `100` 临时改成带双引号的字符串 `"100"`，并按 `Ctrl + S` / `Cmd + S` 保存：
   ```ts
   const total = calculateOrderTotal("100", 50);
   ```
3. **动作一：先走编译期安检通道（`typecheck`，底层是 `tsc --noEmit`）**：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run typecheck
   ```
   **你会看到的真实报错关键词**：
   ```text
   src/index.ts(22,35): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
   ```
   *人话翻译：第 22 行第 35 列，你传进去的是文字（`string`），但参数明确要求数字（`number`），安检不予放行！*

4. **动作二：现在故意不听劝，绕过安检强行运行 `start`（底层是 `tsx`）**：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run start
   ```
   **你会看到的震撼输出（竟然没有报错，程序一路跑完了！）：**
   ```text
   === 实验 1：正常通过编译期安检后的运行时计算 ===
   计算结果：10050
   运行时的真实数据类型 (typeof total)：string

   === 实验 2：运行时“类型擦除”真相观察 ===
   运行时对象的真实字段清单：unitPrice, shippingFee, total
   真相：源码里的 PriceSummary 与 : number 已在运行前被彻底擦除，零运行时残留。
   ```
5. **底层启示（彻底悟透的一刻！）**：
   - 为什么明明写了 `unitPrice: number`，强跑 `tsx` 却算出 `10050` 且 `typeof total` 变成了 `string`？因为 **`tsx` 直接把 `: number` 擦掉了，压根没做类型检查**，Node.js 拿到手的就是一段纯 JS，于是老老实实把 `"100" + 50` 拼成了 `"10050"`！
   - 从今天起，牢牢刻进肌肉记忆：**`tsx` 能跑通 ≠ 代码没有类型 Bug！必须先过 `tsc --noEmit` 安检门禁！**
6. **实验收尾**：把第 22 行改回 `calculateOrderTotal(100, 50)` 并保存，重新运行 `typecheck` 和 `start`，确认安检无报错且结果回到 `150`（`number`）。

---

## 5. 底层原理剖析（知其然更知其所以然）

把上面的实验往底层再掀开一层：当你写下 `demos/L02-D02-compile-time-vs-runtime/src/index.ts` 时，工具链背后真实发生的事情长什么样？

对照看下面这两份代码——左边是你写的 TypeScript 源码，右边是经过**类型擦除**后真正交到 Node.js 引擎手里的纯 JavaScript：

```ts
// 你写的 TypeScript 源码（给人类与 tsc 安检员看）
type PriceSummary = {
  unitPrice: number;
  shippingFee: number;
  total: number;
};

function calculateOrderTotal(unitPrice: number, shippingFee: number): number {
  return unitPrice + shippingFee;
}

const total = calculateOrderTotal(100, 50);
```

```js
// 类型擦除后真正交给 Node.js 执行的纯 JavaScript（零类型残留！）
function calculateOrderTotal(unitPrice, shippingFee) {
  return unitPrice + shippingFee;
}

const total = calculateOrderTotal(100, 50);
```

你看透这幅“前后对比图”，就瞬间理解了 TypeScript 工程的 3 条核心铁律：
1. **零运行期性能拖累**：无论你在源码里写多么严谨的 `type` 蓝图与 `: number` 标注，代码跑起来之后它们全部消失，完全不会拖慢程序运行速度。
2. **`tsc --noEmit` 与 `tsx` 各司其职**：在真实企业研发流里，本地开发追求毫秒级热重启（后端脚本交给 `tsx`，前端网页交给 **Vite**——一种主打极速启动的现代前端开发构建工具），但代码提交和团队自动化质检流水线（简称 CI，Continuous Integration）里一定把 `tsc --noEmit` 设为一票否决门禁，防止带类型 Bug 的代码蒙混上线。
3. **守好内外部两道关**：TypeScript 的编译期检查守住的是**代码库内部**的拼写错、传参错、漏字段；而程序运行起来以后从网络、用户表单、本地文件读进来的**外部不可信数据**，因为发生在类型擦除之后，未来必须靠运行时校验库（如 `L10` 要学的 `Zod`）来把第二道关。

---

## 6. 综合小实验：把今天学到的串起来

> Phase 0 暂不构建大型实战项目（实战项目 P1 将从 `L05` 启动）。本节请你亲手给 `L02-D02` 临时新增一个带严格类型标注的“优惠券满减函数”，亲自走一遍“写类型 → 故意传错验证拦截 → 修复运行 → 还原验收”的完整闭环。

### 改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `临时修改后还原` | `demos/L02-D02-compile-time-vs-runtime/src/index.ts` | 临时新增 `applyCoupon` 函数，亲手体验自己写出的类型标注如何拦住传参错误 |

### 一步步实操
1. 打开 `demos/L02-D02-compile-time-vs-runtime/src/index.ts`，在第 `17` 行（`calculateOrderTotal` 函数结束的 `}` 下方）临时新增下面这个函数：
   ```ts
   function applyCoupon(orderTotal: number, couponDiscount: number): number {
     return orderTotal - couponDiscount;
   }
   ```
2. 在文件末尾新增两行调用代码（先故意传错，把优惠券金额写成字符串 `"20"`）并保存：
   ```ts
   const finalPayable = applyCoupon(total, "20");
   console.log(`使用优惠券后实付：${finalPayable} 元`);
   ```
3. 运行 `typecheck` 验证你自己写的类型护栏是否立刻亮红灯拦住了 `"20"`：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run typecheck
   ```
   你会看到 `error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.`！
4. 把 `"20"` 改成合法数字 `20` 并保存，重新执行 `typecheck` 和 `start`，确认终端新增打印出 `使用优惠券后实付：130 元`。
5. **收尾还原**：把刚刚临时新增的 `applyCoupon` 函数及末尾两行调用全部删掉并保存，使文件恢复原状。

### 本课统一验收命令
在仓库根目录运行全课一键校验：

```powershell
pnpm run verify:lesson -- L02
```

确认终端底部输出 **`✅ 全部校验通过！`**，即代表本课全部动手实操验收过关！

---

## 7. 高频报错与踩坑 FAQ

### Q1：报错 `error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.` 怎么看？
- **根因解析**：`Argument` 是“你调用函数时传进去的实际值”，`parameter` 是“函数入口规定要收的参数”。整句话的人话翻译是：**“你传进去的是文字（`string`），但这个函数入口只收数字（`number`），两者不兼容！”**
- **一步步修复法**：
  1. 先看报错前面的文件名与 `(行号,列号)`，找到调用函数那一行。
  2. 检查为什么数据变成了文字（是手滑多打了引号，还是从表单/配置读出来本来就是字符串）。
  3. 如果是合法数字文字需要转换，显式转成数字并校验它不是 `NaN`（例如 `Number(text)`），**绝不要**为了图省事删掉函数上的 `: number` 标注。

### Q2：报错 `error TS2551: Property 'pric' does not exist on type 'Order'. Did you mean 'price'?`
- **根因解析**：你试图访问对象上的某个属性名，但这个名字在它的类型蓝图（`Order`）里根本不存在——十有八九是拼写手滑或大小写打错了（TypeScript 严格区分大小写）。
- **一步步修复法**：
  1. 看清报错末尾的 `Did you mean '...'?` 提示，核对是不是拼写错误。
  2. 如果确实需要给订单新增一个正式字段（比如 `couponCode`），请回到 `type Order = { ... }` 蓝图里把它正式加上，而不是偷偷删掉 `: Order` 标注。

### Q3：我明明把数字改成了 `"100"`，为什么直接运行 `pnpm ... run start` 没有报错，还把程序跑完了？
- **根因解析**：`start` 脚本底层调用的是 `tsx`。`tsx` 的职责是“快速擦除类型标注、把纯 JS 交给 Node.js 跑起来”，它**不会**代替 `tsc` 执行静态类型检查。
- **一步步修复法**：
  1. 养成固定习惯：每次改完代码先跑 `typecheck`（底层 `tsc --noEmit`），或者直接跑本仓库的一键校验命令 `pnpm run verify:lesson -- L02`。
  2. 平时在 VS Code 里写代码时，也要留意代码下方的**红色波浪线**——那是 VS Code 内置 TypeScript 检查服务实时给你的安检提示，不要无视红波浪线直接运行！

### Q4：既然以后全程写 TypeScript，那是不是后端接口或前端表单收到外部发来的数据时，TS 会自动帮我拦住脏数据？
- **根因解析**：**不会！** 这是初学者最容易掉进的“伪安全感”大坑。由于**类型擦除**，TS 的所有类型检查只在代码运行前生效；等程序真正跑起来收到外部网络请求或用户提交的损坏 JSON 时，TS 早已退场，Node.js 和浏览器看到的只有纯 JS。
- **一步步修复法**：
  1. 记住分工原则：**编译期靠 TypeScript 守住内部代码一致，运行期靠校验库守住外部输入边界**。
  2. 先把这个边界概念刻在脑子里，到了 Phase 1 的 **`L10`**，我们会手把手教你用企业级工具 **Zod（专门在运行时核对外部数据格式并自动生成 TS 类型的校验库）** 把第二道安全门彻底焊死！

---

## 8. 阶梯式自测练习

> 请先独立思考并动手写出答案，再点开折叠面板逐条核对原理！

### 第一关：基础概念辨析（2 题）

**题 1**：请判断下面 4 个事件分别发生在 **编译期（Compile Time）** 还是 **运行时（Run Time）**：
1. 执行 `tsc --noEmit` 时报出 `error TS2551: Property 'pric' does not exist on type 'Order'`
2. 纯 JS 执行 `"100" + 50` 悄悄算出 `"10050"`
3. 代码里的 `type Order = { ... }` 和 `: number` 被彻底擦除
4. 程序执行到 `order.customerName.toUpperCase()` 抛出 `TypeError`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`1` 和 `3` 发生在**编译期**（静态检查与转译准备阶段）；`2` 和 `4` 发生在**运行时**（引擎真正逐行执行代码的阶段）。
- **原理解析**：只要涉及“阅读源码检查规则”或“擦除类型标注转成纯 JS”，都在代码真正执行之前完成（编译期）；只要涉及“实际算值、拼接字符串、调用方法抛异常”，都是在 Node.js 或浏览器里跑起来之后发生的（运行时）。

</details>

**题 2**：有人说：“我给函数参数写了 `price: number`，所以哪怕以后后端接口收到了别人发来的文字 `"abc"`，TypeScript 运行时也会自动拦住它不让代码继续往下算。”这句话对吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**不对！**
- **原理解析**：因为存在**类型擦除（Type Erasure）**，`: number` 在代码运行前就被彻底删除了。TypeScript 只能在编译期核对你源码内部的调用有没有写错，完全无法在程序运行之后替你拦住外部网络或用户临时发进来的脏数据（外部输入必须在运行时另行校验）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 TypeScript 代码里有 **2 处**会被 `tsc --noEmit` 拦下来的类型错误（注意：没有语法未闭合错误，所以两条会在同一次检查中一起报出来）。请先不运行，指出它们在第几行、各自是什么问题，并写出修复后的代码：

```ts
type Product = {
  title: string;
  price: number;
};

function calcDoublePrice(unitPrice: number): number {
  return unitPrice * 2;
}

const mouse: Product = {
  title: "无线鼠标",
  price: 99,
};

const wrongDouble = calcDoublePrice("99");
console.log(mouse.titel, wrongDouble);
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **第 15 行**：调用 `calcDoublePrice("99")` 时传了字符串 `"99"`，而函数参数 `unitPrice` 要求 `number`，会触发 `TS2345`（参数类型不匹配）。
  2. **第 16 行**：把 `mouse.title` 拼错成了 `mouse.titel`，在 `Product` 蓝图上找不到该属性，会触发 `TS2551`（属性不存在，并提示 `Did you mean 'title'?`）。
- **推荐修复写法**：
```ts
type Product = {
  title: string;
  price: number;
};

function calcDoublePrice(unitPrice: number): number {
  return unitPrice * 2;
}

const mouse: Product = {
  title: "无线鼠标",
  price: 99,
};

const rightDouble = calcDoublePrice(mouse.price);
console.log(mouse.title, rightDouble);
```

</details>

**题 4**：小张改完 `L02-D02` 后直接运行了 `pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run start`，终端没有报任何错，却打印出了 `计算结果：20030`；随后他跑了一遍 `typecheck`，立刻报出 `TS2345`。请解释“为什么 `start` 能跑通而 `typecheck` 报错”，以及小张大概改坏了什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **为什么一个通、一个报错**：`start` 使用 `tsx`，它会跳过静态类型检查、直接擦除类型标注把纯 JS 交给 Node.js 执行；而 `typecheck` 使用 `tsc --noEmit`，会严格执行编译期静态检查。
  2. **大概改坏了什么**：小张大概率把原本传入数字的参数改成了字符串（例如 `calculateOrderTotal("200", 30)` 或 `calculateOrderTotal(200, "30")`），导致运行时触发了 JS 隐式类型转换把数字拼成了字符串 `"20030"`。将两个参数都改回真正的数字类型即可修复。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请临时编辑 `demos/L02-D02-compile-time-vs-runtime/src/index.ts`，编写一个名为 `calculateDiscountedPrice` 的函数：
- 接收两个必填数字参数：`originalPrice: number`（原价）与 `discountAmount: number`（直减优惠金额）；
- 明确标注返回值类型为 `: number`，返回 `originalPrice - discountAmount`；
- 传入 `299` 和 `50` 调用它，打印：`折后实付：249 元，运行时类型：number`；
- 先故意把 `50` 改成 `"50"` 运行 `typecheck` 亲眼确认触发 `TS2345`，再改回 `50` 跑通 `typecheck` 与 `start`；
- **完成后务必还原文件并执行 `pnpm run verify:lesson -- L02` 确认全绿。**

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 参照 `calculateOrderTotal` 的写法声明 `calculateDiscountedPrice`，给两个参数和返回值都标上 `: number`；
  2. 用合法数字 `299`、`50` 调用并保存结果到变量 `discountedPrice`；
  3. 用模板字符串和 `typeof discountedPrice` 拼出预期输出。
- **参考实现（可直接添加到第 36 行之后验证，验证完记得还原）**：
```ts
function calculateDiscountedPrice(originalPrice: number, discountAmount: number): number {
  return originalPrice - discountAmount;
}

const discountedPrice = calculateDiscountedPrice(299, 50);
console.log(`折后实付：${discountedPrice} 元，运行时类型：${typeof discountedPrice}`);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **静默算错比直接报错更可怕**：纯 JS 的动态类型与隐式转换会在不报警的情况下算出 `"10050"` 或 `NaN`，TypeScript 就是把这些雷拦在起飞前的静态安检员。
2. **牢记两阶段边界**：编译期（`tsc`）检查规则并执行类型擦除；运行时（Node.js / 浏览器）只执行擦除后的纯 JS，没有任何 TS 类型贴纸残留。
3. **`tsx` 能跑通 ≠ 类型正确**：`tsx` 追求快启动，默认跳过类型检查；永远以 `tsc --noEmit`（`typecheck`）作为质量红线。
4. **TS 守内部，运行时校验守外部**：TS 保证代码库内部严丝合缝，但外部接口/表单脏数据要在运行期另加防线（`L10` 深入）。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 函数 / 参数 / 返回值 | 可复用的加工小机器、投进去的原料、吐出来的成品 |
| 对象 / 属性（Property） | 大括号打包的“档案袋”以及里面的每一条“字段名: 值” |
| 动态类型 / 静态类型 | 运行到那行才临时看数据类型 vs 运行前提前通盘核对数据类型 |
| 隐式类型转换 | JS 发现类型不匹配时自作主张偷偷转换（如 `"100" + 50` 变 `"10050"`） |
| `undefined` / `NaN` | 查无此字段或未赋值的空缺状态 / 数学运算失败得到的“非数字” |
| 运行时异常（`TypeError`）与 `try...catch` | 代码跑到一半撞墙中断 / 接住崩溃防止程序闪退的安全气囊 |
| `number` / `boolean` | 数字类型（如 `100`）与真假布尔类型（`true`/`false`） |
| 类型标注 / 类型别名（`type`） | 写在变量或参数后的 `: number` 规格贴纸 / 给对象结构起名的可复用蓝图 |
| 编译期 / 运行时阶段 / 类型擦除 | 起飞前安检转换阶段 / 真正执行干活阶段 / 运行前把所有类型贴纸彻底删掉 |
| `typeof` 运算符 | JS 内置的运行时“材质检测仪”，返回 `"number"`、`"string"` 等真实类型名 |

### 本课 AI 辅助学习守则（阶段一：新手期·报错根因追问法）
从本课起，你已经会频繁接触像 `TS2345`、`TS2551`、`TS2741` 这样的 TypeScript 类型报错。记住中大型企业对新人的第一条 AI 纪律：**千万不要对 AI 说“帮我把这条报错消掉就行”！**

- **推荐这样用 AI（绿灯行为）**：
  - 把完整报错连同出错那几行代码贴给 AI，专门追问**根因 + 运行时后果**。可直接复制下面的标准提示词（Prompt）：
    > “我正在学习 TypeScript（Phase 0 第 2 课）。运行 `tsc --noEmit` 时遇到了下面这条类型报错：`[粘贴完整 TS 报错]`，对应代码是：`[粘贴相关几行]`。请不要直接替我改完整个文件，而是告诉我：① 这条报错到底在抱怨什么类型不匹配？② 如果我强行跳过检查直接运行，在运行时最可能引发什么业务 Bug？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 对 AI 说“快帮我消掉红波浪线”；
  - ❌ 接受 AI 偷偷往代码里塞 `any`（放弃类型检查的逃生舱）或 `@ts-ignore`（强行捂住编译器眼睛的注释）来“凑通过”——这两种逃避检查的坏习惯我们将在 `L05` 专门拆解其危害，从今天起一律拉黑！

### 下节预告
现在你已经知道 TypeScript 能在编译期拦住拼写错和类型错。但现实开发里还有一类让编译器也无能为力的 Bug：**代码语法全对、类型全对，算出来的业务逻辑却莫名其妙不对！** 下一课 **`L03`：像侦探一样查错：VS Code 断点调试与阅读调用栈**，我们将带你告别满屏幕乱塞 `console.log`，用 VS Code 断点调试器让代码“逐行慢动作暂停”，像福尔摩斯一样透视每一步的变量变化！

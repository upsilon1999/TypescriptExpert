# `L08`：泛型不是玄学：从“类型参数”到约束与常用工具类型

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L05：类型是值的集合](../L05-types-as-sets-unions-intersections/02-lesson.md)、[L06：函数、对象契约与不可变数据](../L06-functions-contracts-and-immutability/02-lesson.md)、[L07：可辨识联合与类型收窄](../L07-discriminated-unions-and-narrowing/02-lesson.md) | **关联 Demo**：`demos/L08-D01-generics-and-constraints`、`demos/L08-D02-utility-types-and-my-pick-omit` | **关联项目**：`projects/p1-cli-expense-tracker`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用“带占位符的饼干模具”与“类型参数 vs 值参数双通道”直觉，向别人说清 **泛型（Generics）** 为什么既能消除重复代码，又比 `unknown`（丢类型）和 `any`（关安检）更安全
- [ ] 独立编写带类型参数（`<T>`）、**泛型约束（`T extends ...`）**、**`keyof`** 与 **索引访问类型（`T[K]`）** 的泛型函数和泛型接口，并利用编译器的自动推导省去多余尖括号
- [ ] 熟练在真实业务中使用 5 大高频内置 **工具类型（Utility Types）**：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`，并能手写简化版 `MyPick` 与比官方更防拼错的强约束版 `MyOmit`
- [ ] 在实战项目 `projects/p1-cli-expense-tracker` 中抽象零业务耦合的通用泛型集合工具模块（过滤、分页、分组），用 `Partial` / `Pick` / `Record` 消除重复类型声明，并通过严格类型检查与运行验收

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认上一课的 P1 记账项目与环境均处于正常状态：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
```

若 `node -v` 显示 `>= 22.14.0` 且 `typecheck` 没有任何红色报错，就可以开始今天的学习！

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设你正在维护一个小型电商后台，今天产品经理提了一个非常朴素的需求：“写一个把数据放进标准包装盒的函数，以及一个从数组里按 `id` 查找记录的函数。”

如果你还没学泛型，你很快就会掉进下面这个**三选一的死胡同**：

1. **死路一：按类型疯狂复制粘贴**
   - 给书单写一遍 `findBookById(books: readonly BookItem[], id: string): BookItem | undefined`；
   - 给会员列表再抄一遍 `findMemberById(members: readonly MemberItem[], id: string): MemberItem | undefined`；
   - 明天多了订单、账单、优惠券，一模一样的查找逻辑就要复制十份——将来改一行逻辑，十个地方得挨个改！
2. **死路二：为了偷懒把类型改成 `any`**
   - 写成 `function wrap(value: any): { data: any }`，看着好像一份代码通吃万物了，但我们在 `L05` 亲眼见识过：`any` 会像毒药一样彻底关掉安检，你把数字塞进去，取出来写 `.toUpperCase()` 编译照样放行，上线直接炸 `TypeError`！
3. **死路三：改用安全的 `unknown`**
   - 写成 `function wrap(value: unknown): { data: unknown }`，安全倒是安全了，可你明明亲手把一个 `string` 放进盒子，下一行刚取出来，编译器却只记得它是 `unknown`，逼着你每次取用都要再写一遍 `if (typeof box.data === "string")`，繁琐到怀疑人生！

我们需要一种**既能把同一套逻辑复用于任意数据类型，又能完好无损记住“你放进去什么类型、吐出来就是什么精确类型”**的机制——这，就是今天的主角：**泛型（Generics）**。

---

## 3. 核心概念精讲

如果第一次看见代码里出现 `<T>`、`extends`、`keyof` 觉得有点眼花，这非常正常！我们把它们拆成 5 块小积木，按“痛点 → 生活类比 → 语法拆解 → 图解”一块一块吃透。

### 3.1 泛型与类型参数：给函数装上可更换的“类型模具”

> **新术语解释**：
> - **泛型与类型参数（Generics / Type Parameter）** —— 写在函数名或接口名后面尖括号 `<T>` 里的“类型占位符”。它就像给机器预留的模具插槽，允许你把“数据类型”像普通参数一样传进函数或接口定义中。
> - **类型实参推导（Type Argument Inference）** —— 调用泛型函数时，大多数情况下你不必手动敲 `<string>`，编译器会自动观察你传进去的实际值，帮你反推出 `T` 具体是什么类型。
> - **泛型接口 / 泛型容器（Generic Interface）** —— 带类型参数的 `interface` 模板（例如上一课 `L07` 已经见过的 `OkResult<T>`，以及本课的 `DataBox<T>`、`PageResult<T>`），用来包装不同种类的业务数据。

**生活化类比：可换模具的饼干成型机**
- **普通函数**像一台“固定模具的机器”：圆括号 `(...)` 是入料口，你往里放原料（**值参数**），但模具形状在出厂时就焊死了（比如只能收 `string`）。
- **泛型函数**像一台“**可换模具的万能成型机**”：它有**两条通道**——
  1. 尖括号 `<T>` 是**模具安装槽（类型参数）**：在代码运行前的编译期，先把这次要加工的形状装进去（`T` 只是英文 Type 的习惯简写，就像数学里的未知数 `x`，你起名叫 `<Item>`、`<TData>` 完全一样）；
  2. 圆括号 `(...)` 依然是**原料入料口（值参数）**：代码真正运行时，原料顺着它流进函数体。
- 更贴心的是，这台机器带“自动量尺”：当你把 `"typescript"` 放进圆括号入料口时，编译器一眼就量出它是 `string`，自动把 `T` 替换成 `string`（**类型实参推导**），连尖括号都省得你手敲！

下面这张图把“编译期类型通道”和“运行时数据通道”并排画了出来，帮你彻底分清 `<T>` 和 `(...)` 各自在什么时候干活：

```mermaid
flowchart LR
  subgraph CompileTime["编译期类型通道（运行前全部擦除）"]
    direction LR
    T1["实参值 'typescript'"] --> T2["类型实参推导<br/>锁定 T = string"]
    T2 --> T3["按需核对约束<br/>(T extends ...)"]
    T3 --> T4["锁定返回值精确类型<br/>DataBox&lt;string&gt;"]
  end

  subgraph RunTime["运行时数据通道（Node.js 真正执行）"]
    direction LR
    R1["传入值 'typescript'"] --> R2["执行函数体<br/>return { label, data: value }"]
    R2 --> R3["返回真实 JS 对象<br/>{ label: '书名盒子', data: 'typescript' }"]
  end
```

> **类比边界提醒**：工厂里的金属模具在生产时是真实存在的实体；但 TypeScript 的类型参数 `<T>` 与 `L02` 学过的其他类型标注一样，**只存在于编译期安检阶段**，代码真正交给 Node.js 运行前会被彻底擦除。运行时内存里**不存在**任何叫 `T` 的变量，因此你绝不能在函数体里写 `console.log(T)` 或 `typeof T`。

对比一下“手写泛型”长什么样（来自稍后会跑的 `demos/L08-D01-generics-and-constraints/src/index.ts`）：

```ts
// 泛型接口：一个可以装任何类型数据 T 的只读盒子
interface DataBox<T> {
  readonly label: string;
  readonly data: T;
}

// 泛型函数：<T> 写在函数名和圆括号之间，入参 value 和返回值 DataBox<T> 共享同一个占位符 T
function wrapInBox<T>(value: T, label: string): DataBox<T> {
  return { label, data: value };
}

// 省略尖括号：TS 根据第一个实参自动推导出 T = string，返回类型就是 DataBox<string>
const titleBox = wrapInBox("typescript", "书名盒子");
// 此时 titleBox.data 精确为 string，直接调用 .toUpperCase() 安全通过！
```

---

### 3.2 泛型约束（`extends`）：给模具入料口装上“最低准入门槛”

> **新术语解释**：**泛型约束（Generic Constraint）** —— 写在尖括号里的 `T extends 某类型`（例如 `<T extends { readonly id: string }>`），用来给类型参数 `T` 设定“最低准入门槛”，规定传入的类型至少必须具备哪些字段或属于哪个集合。

刚刚我们写 `wrapInBox<T>` 时，函数体里**完全没碰 `value` 内部的任何属性**，只是原样装进盒子，所以 `T` 可以是任何类型。

但现在考虑一个真实问题：如果我们要写一个通用的 `findById`，在函数体里必须读取 `item.id` 来和 `targetId` 比对：

```ts
// ❌ 错误示范：没有任何约束的 T，编译器会立刻报 TS2339
function brokenFindById<T>(items: readonly T[], targetId: string): T | undefined {
  return items.find((item) => item.id === targetId);
  //                          ~~~~~~~ 报错：Property 'id' does not exist on type 'T'.
}
```

新手看到这里常常纳闷：“我调用的时候传的明明都是带 `id` 的对象，编译器干嘛拦我？”

回想 `L05` 的集合论直觉就豁然开朗了：
- 没有约束的 `<T>` 相当于放开了整个宇宙——调用方完全可能传入 `brokenFindById([10, 20, 30], "10")`！数字 `10` 上根本没有 `.id` 字段，所以编译器在函数内部必须按最坏情况保护你。
- 加上 **`T extends HasId`**（其中 `interface HasId { readonly id: string }`），相当于在模具入料口装上一道安检门：**“不管你传入的是书籍、会员还是账单，只要你的结构至少包含只读字符串 `id`（你是 `HasId` 集合的子集），我就放你进来！”**

```ts
interface HasId {
  readonly id: string;
}

// ✅ 正解：用 extends 设门槛，同时完整保留调用方传入的具体类型 T
function findById<T extends HasId>(
  items: readonly T[],
  targetId: string,
): T | undefined {
  return items.find((item) => item.id === targetId);
}
```

**最关键的威力在这里**：为什么不干脆把参数直接写成 `items: readonly HasId[]` 返回 `HasId | undefined` 呢？
- 如果写成 `HasId`，你把 `books: readonly BookItem[]` 传进去，拿回来的结果就只剩下一个干巴巴的 `id` 字段，`title` 和 `priceCents` 全丢了！
- 而写成 `<T extends HasId>`，传入 `BookItem[]` 时，编译器锁定 `T = BookItem`，返回值精确保留为 **`BookItem | undefined`**——既能安全在函数里读 `.id`，又丝毫不丢失外面原有的额外字段！

> **类比边界提醒**：注意区分 TypeScript 里两处 `extends` 的不同语境——在 `L06` 的 `interface ExpenseRecord extends RecordMeta` 中，`extends` 是在**拼装扩充一份新接口合同**；而在 `<T extends HasId>` 中，`extends` 是在**限制类型参数 `T` 的准入范围（子集关系）**，原类型 `BookItem` 根本不需要显式声明 `extends HasId`，只要字段结构对得上就能通过（`L05` 结构化类型系统）。

---

### 3.3 `keyof` 与索引访问类型 `T[K]`：把对象属性名收编为类型白名单

> **新术语解释**：
> - **键名查询运算符（`keyof` Operator）** —— 写在类型前面的 `keyof 对象类型`，会在编译期把该对象的所有属性名自动提取出来，拼成一个字面量联合类型。比如对于 `BookItem`，`keyof BookItem` 就等价于 `"id" | "title" | "priceCents"`。
> - **索引访问类型（Indexed Access Type, `T[K]`）** —— 在类型位置写作 `对象类型[键类型]`（例如 `BookItem["priceCents"]` 结果是 `number`，泛型里写作 `T[K]`），用来查出某个属性名对应的值类型。

**生活化类比：自动同步的储物柜编号目录**
- 假如你要写一个通用函数 `getProperty(obj, key)`，用来按字段名从任意对象上取值。如果把 `key` 标成宽泛的 `string`，别人手滑传个拼错的 `"titl"` 编译根本拦不住，运行时会直接吐出 `undefined`！
- 用两个联动的类型参数 `<T, K extends keyof T>`，就等于让编译器拿着 `obj` 的类型 `T`，现场自动生成一份**“合法属性名白名单”**（`keyof T`），并且强行约束第二个参数 `K` 必须从这份白名单里挑！
- 更神奇的是返回值类型 **`T[K]`**：当你传 `"title"` 时，`K` 被锁定为字面量 `"title"`，返回值 `BookItem["title"]` 自动算出精确的 **`string`**；当你传 `"priceCents"` 时，返回值 `BookItem["priceCents"]` 自动算出精确的 **`number`**！

```ts
// K 被约束为 T 的所有合法属性名之一；返回值 T[K] 自动锁定为该属性的精确值类型
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
```

> **类比边界提醒**：运行时的 `obj[key]` 是在按字符串键取真实值；类型位置里的 `T[K]` 看起来同样是方括号，但它只在编译期“查字典”求值类型，**绝不能**写成点号 `T.K`（类型位置不支持点号取属性类型，只能用方括号 `T["priceCents"]` 或 `T[K]`）。

---

### 3.4 五大高频内置工具类型：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`

> **新术语解释**：
> - **工具类型（Utility Types）** —— TypeScript 官方内置的一套“现成类型加工模具”，基于泛型实现，专门用来从已有接口快速派生出新类型，免去手工反复抄写字段且能自动跟随源接口同步更新。
> - **`Partial<T>` / `Required<T>` / `Readonly<T>`** —— 分别把对象类型 `T` 的所有顶层属性批量变成可选（`?`）、全部必填、或全部只读（`readonly`）的内置工具类型（均为浅层变换，只管第一层）。
> - **`Pick<T, K>` / `Omit<T, K>`** —— `Pick` 按白名单只摘抄 `T` 中的指定字段；`Omit` 按黑名单从 `T` 中剔除指定字段。
> - **`Record<K, V>`** —— 键值对字典类型，规定对象“键来自类型 `K`，每个键对应的值都是类型 `V`”。当 `K` 是字面量联合（如 `"admin" | "member" | "viewer"`）时，编译器会强制检查每一个键都必须写齐，漏一个立刻报错！
> - **`ReturnType<T>` 与类型空间 `typeof`** —— 在类型标注位置写 `typeof 某个函数名`（注意不是运行时检测材质的 `typeof`！），可以拍下这个函数的静态类型签名；再套上 `ReturnType<typeof fn>`，就能自动提取该函数的返回值类型。

**生活化类比：合同复印加工厂**
在企业项目里，一个核心实体（比如 `UserAccount`）往往要衍生出“编辑草稿”“列表卡片”“脱敏公开资料”等多种变体。如果每种变体都重新手抄一遍 `interface`，只要原表改了一个字段名或类型，漏改的副本就会立刻和真相源脱节。
TypeScript 内置的工具类型就像一台**合同复印加工机**：你只维护一份核心合同（单一真相源），其他衍生合同全部由机器现场加工派生——

```mermaid
flowchart TD
  Start["我有一份已有类型或函数<br/>想要派生新类型，该选哪个工具？"]
  Start --> Q1{"想把原接口全部字段<br/>批量改修饰符？"}
  Q1 -- "全变可选（如局部更新补丁）" --> U1["Partial&lt;T&gt;"]
  Q1 -- "全变必填 / 全变只读" --> U1b["Required&lt;T&gt; / Readonly&lt;T&gt;"]
  Q1 -- "只想保留或去掉部分字段" --> Q2{"字段多还是少？"}
  Q2 -- "只挑少数几个（白名单）" --> U2["Pick&lt;T, 'a' | 'b'&gt;"]
  Q2 -- "只去掉极少数（黑名单）" --> U3["Omit&lt;T, 'secret'&gt;<br/>（高严格场景推荐强约束 MyOmit）"]
  Start --> Q3{"想按有限枚举建一份<br/>不许漏键的字典映射表？"}
  Q3 -- "是" --> U4["Record&lt;KeyUnion, ValueType&gt;"]
  Start --> Q4{"想直接复用某个现成函数的<br/>返回值类型，不想手抄？"}
  Q4 -- "是" --> U5["ReturnType&lt;typeof myFn&gt;"]
```

**五大工具类型场景速查表**：

| 工具类型 | 典型写法 | 一句话效果 | 最常见业务场景 |
| :--- | :--- | :--- | :--- |
| `Partial<T>` | `Partial<UserAccount>` | 全部顶层属性加 `?` 变可选 | 表单局部修改、更新补丁对象 `patch` |
| `Pick<T, K>` | `Pick<UserAccount, "id" \| "username">` | 白名单只留下指定属性 | 列表卡片、摘要视图、复选部分筛选字段 |
| `Omit<T, K>` | `Omit<UserAccount, "passwordHash">` | 黑名单去掉指定属性 | 隐藏敏感字段（如密码哈希——即密码经单向不可逆加密后存储的密文串）、新建数据时去掉后端自动生成的 `id` |
| `Record<K, V>` | `Record<UserRole, string>` | 构造“键为 `K`、值为 `V`”的字典 | 枚举中文标签表、状态颜色映射、配合 `Partial` 做分组字典 |
| `ReturnType<T>` | `ReturnType<typeof buildSummary>` | 自动提取函数的返回值类型 | 复用复杂函数返回值，源函数一改下游类型自动同步 |

> **极易踩坑的两条边界提醒**：
> 1. **关于 `typeof` 的“双重身份”**：写在普通代码表达式里（值空间，如 `if (typeof x === "string")`）是 JS 运行时材质检测仪；写在 `type` / 尖括号里（类型空间，如 `ReturnType<typeof buildUserSummary>`）是 TS 编译期的“类型提取照相机”，不会在运行时调用该函数，也会在运行前被彻底擦除。
> 2. **关于 `Omit` / `Pick` 的“运行时安全红线”**：把一个完整的 `UserAccount` 赋值给类型为 `Omit<UserAccount, "passwordHash">` 的变量，编译期虽然会阻止你的代码访问 `.passwordHash`，但**运行时对象内存里的 `passwordHash` 属性根本不会被自动删除**！如果要把用户对象打印日志或发给前端，必须像稍后 Demo 2 中的 `toPublicUser` 一样，显式只抄写公开字段构造一个全新对象来真正脱敏。

---

### 3.5 揭开黑盒：手写 3 行 `MyPick` 与比官方更防呆的 `MyOmit`

很多同学把 `Pick`、`Omit` 当成编译器内置的神秘魔法，其实它们的源码短到令人吃惊！先看 `MyPick`：

> **新术语解释**：**简单映射遍历与 `Exclude<T, U>` 预览（Mapped Type `[P in K]` / `Exclude`）** —— 在类型的大括号里写 `[P in K]: T[P]`，就像一个编译期的微型 `for...of` 循环，把联合类型 `K` 里的每一个键名 `P` 依次拿出来，查出它在原类型里的类型 `T[P]`，拼成一份新对象类型；而内置工具 `Exclude<全集联合, 要踢掉的成员>` 用于从联合类型中剔除指定成员（它背后的“条件类型”底层原理我们将在下一课 **`L09`** 彻底拆解）。

我们逐字符拆解下面这 3 行代码，其实你用到的每一块零件刚刚都学过了：

```ts
type MyPick<T, K extends keyof T> = {
  [P in K]: T[P];
};
```

1. `<T, K extends keyof T>`：接收源类型 `T`，并约束白名单 `K` 必须是 `T` 真实拥有的键名联合的子集（比如 `K = "id" | "username"`）；
2. `[P in K]`：在编译期挨个遍历 `K` 里的每个键名——第一轮 `P` 是 `"id"`，第二轮 `P` 是 `"username"`；
3. `: T[P]`：用索引访问类型查出原类型里该键对应的类型——第一轮抄出 `id: UserAccount["id"]`（即 `string`），第二轮抄出 `username: UserAccount["username"]`（即 `string`），并且自动保留原属性上的 `readonly` 修饰符！

接着，借助刚写好的 `MyPick` 和内置的 `Exclude`，只需要 **1 行** 就能搭出 `MyOmit`：

```ts
// 逻辑翻译：从 T 的全部键名（keyof T）中，剔除掉黑名单 K，再把剩下的键用 MyPick 挑出来！
type MyOmit<T, K extends keyof T> = MyPick<T, Exclude<keyof T, K>>;
```

**高能彩蛋（资深工程师必知）**：注意我们给 `MyOmit` 写了 **`K extends keyof T`**！而 TypeScript 官方标准库里内置的 `Omit` 定义写的是宽松的 `K extends keyof any`（这里的 `keyof any` 代表 JavaScript 对象允许作为键名的全集：`string | number | symbol`，其中 `symbol` 是 JS 用于创建绝对唯一隐藏键名的特殊原始类型）。
- 官方之所以放宽是为了兼容极少数跨联合类型的边缘写法，但这带来一个真实隐患：**如果你手滑把 `Omit<UserAccount, "passwordHash">` 拼错成了 `Omit<UserAccount, "passwordHsh">`，定义这一行居然不会报错！** 密码哈希悄无声息留在了类型里！
- 而我们手写的强约束 `MyOmit<UserAccount, "passwordHsh">` 会**在定义这一行当场爆出 `TS2344`**，瞬间把拼写灾难扼杀在摇篮里！

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务代码干扰，我们把本课核心机制拆成了 2 个最小化独立 Demo。请先跑通看输出，再亲手做完全部 4 组“动手改错实验（Break-It Lab）”！

### 4.1 Demo 1：泛型函数、泛型接口、`extends` 约束与 `keyof` 索引取值

- **所在目录**：`demos/L08-D01-generics-and-constraints/`
- **本 Demo 只讲透一件事**：对比 `unknown` 丢失类型 vs 泛型 `<T>` 精准保留类型，演练 `extends HasId` 最低准入门槛与 `<T, K extends keyof T>` 零拼错动态取值。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck
pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型 ===
  unknown 盒子经收窄后：未知盒子 -> TYPESCRIPT
  泛型 string 盒子直接调方法：书名盒子 -> TYPESCRIPT
  泛型 number 盒子直接算价格：价格盒子 -> ¥49.90

=== 实验 2：泛型约束 extends——给模具装上最低准入门槛 ===
  按编号找到书籍：[BK-02] 全栈架构演进（¥89.00）
  按编号找到会员：[MB-01] 阿明（Lv.3）

=== 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值 ===
  读取 title（精确推导为 string）：CLEAN CODE IN TS
  读取 priceCents（精确推导为 number）：¥55.00
```

#### 第 2 步：逐段拆解完整源码（零跳步）

打开 `demos/L08-D01-generics-and-constraints/src/index.ts`（完整 117 行，按 3 个实验分段展示）：

**第一段（第 1–50 行）：基础数据契约与实验 1（泛型容器 `DataBox<T>` vs `unknown`）**

```ts
// demos/L08-D01-generics-and-constraints/src/index.ts (第 1–50 行)
// L08-D01：泛型函数、泛型接口、extends 约束与 keyof 索引取值最小化实验室

interface BookItem {
  readonly id: string;
  readonly title: string;
  readonly priceCents: number;
}

interface MemberItem {
  readonly id: string;
  readonly nickname: string;
  readonly level: number;
}

// ============================================================
// 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型
// ============================================================
console.log("=== 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型 ===");

// 反例思路：用 unknown 虽然安全，但装进盒子再拿出来时，原来的类型信息彻底丢了
function wrapWithUnknown(value: unknown, label: string): {
  readonly label: string;
  readonly data: unknown;
} {
  return { label, data: value };
}

// 正解：泛型接口（带类型占位符 <T> 的通用包装盒）
interface DataBox<T> {
  readonly label: string;
  readonly data: T;
}

// 正解：泛型函数，调用时编译器自动根据实参推导出 T 的具体类型
function wrapInBox<T>(value: T, label: string): DataBox<T> {
  return { label, data: value };
}

const unknownBox = wrapWithUnknown("typescript", "未知盒子");
// unknownBox.data 是 unknown，必须再次用 typeof 收窄才能调 .toUpperCase()
const unknownText =
  typeof unknownBox.data === "string" ? unknownBox.data.toUpperCase() : "非文本";

// 调用泛型函数时无需手写 <string> 或 <number>，TS 自动完成类型实参推导
const titleBox = wrapInBox("typescript", "书名盒子");
const priceBox = wrapInBox(4990, "价格盒子");

console.log(`  unknown 盒子经收窄后：${unknownBox.label} -> ${unknownText}`);
console.log(`  泛型 string 盒子直接调方法：${titleBox.label} -> ${titleBox.data.toUpperCase()}`);
console.log(`  泛型 number 盒子直接算价格：${priceBox.label} -> ¥${(priceBox.data / 100).toFixed(2)}`);
```

- **看第 41–42 行的 `? :`**：这是 JavaScript/TypeScript 的 **三元条件表达式（Ternary Expression）**，写法为 `条件 ? 成立时的值 : 不成立时的值`，相当于把简单的 `if...else` 赋值浓缩成一行。这里因为 `unknownBox.data` 丢了类型，被迫手写一次 `typeof` 收窄；
- **看第 45–46 行与第 49–50 行**：调用 `wrapInBox` 时一个尖括号都没敲，TS 自动推导出 `titleBox` 是 `DataBox<string>`、`priceBox` 是 `DataBox<number>`，后面直接调 `.toUpperCase()` 和做除法算金额全都一路绿灯！

**第二段（第 52–93 行）：实验 2（泛型约束 `T extends HasId`）**

```ts
// demos/L08-D01-generics-and-constraints/src/index.ts (第 52–93 行)
// ============================================================
// 实验 2：泛型约束 extends——给模具装上最低准入门槛
// ============================================================
console.log("\n=== 实验 2：泛型约束 extends——给模具装上最低准入门槛 ===");

// 最低准入门槛：只要包含只读字符串字段 id，就允许进入本函数
interface HasId {
  readonly id: string;
}

// Break-It Lab 1 改动点：尝试删掉下面的 "extends HasId"，观察 TS2339 报错
function findById<T extends HasId>(
  items: readonly T[],
  targetId: string,
): T | undefined {
  return items.find((item) => item.id === targetId);
}

const books: readonly BookItem[] = [
  { id: "BK-01", title: "TypeScript 实战笔记", priceCents: 6800 },
  { id: "BK-02", title: "全栈架构演进", priceCents: 8900 },
];

const members: readonly MemberItem[] = [
  { id: "MB-01", nickname: "阿明", level: 3 },
  { id: "MB-02", nickname: "小红", level: 5 },
];

const foundBook = findById(books, "BK-02");
const foundMember = findById(members, "MB-01");

// 关键收益：返回值保留了完整原始类型（BookItem / MemberItem），而非退化成只剩 id 的 HasId
if (foundBook !== undefined) {
  console.log(
    `  按编号找到书籍：[${foundBook.id}] ${foundBook.title}（¥${(foundBook.priceCents / 100).toFixed(2)}）`,
  );
}
if (foundMember !== undefined) {
  console.log(
    `  按编号找到会员：[${foundMember.id}] ${foundMember.nickname}（Lv.${foundMember.level}）`,
  );
}
```

- **看第 80–93 行**：同一个 `findById` 既能查 `books` 也能查 `members`，而且查出来的 `foundBook` 经 `!== undefined` 收窄后直接拥有 `.title` 和 `.priceCents`，`foundMember` 直接拥有 `.nickname` 和 `.level`——零重复代码，零类型损失！

**第三段（第 95–117 行）：实验 3（`keyof` 与索引访问类型 `T[K]`）**

```ts
// demos/L08-D01-generics-and-constraints/src/index.ts (第 95–117 行)
// ============================================================
// 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值
// ============================================================
console.log("\n=== 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值 ===");

// K extends keyof T 规定：第二个参数 key 必须是 obj 真实拥有的属性名之一
// 返回值 T[K] 会自动变成对应属性在原对象里的精确类型
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const sampleBook: BookItem = {
  id: "BK-03",
  title: "clean code in ts",
  priceCents: 5500,
};

// Break-It Lab 2 改动点：尝试把 "title" 拼错成 "titl"，观察 TS2345 报错
const pickedTitle = getProperty(sampleBook, "title");
const pickedPrice = getProperty(sampleBook, "priceCents");

console.log(`  读取 title（精确推导为 string）：${pickedTitle.toUpperCase()}`);
console.log(`  读取 priceCents（精确推导为 number）：¥${(pickedPrice / 100).toFixed(2)}`);
```

- **看第 113–117 行**：`pickedTitle` 被精确推导出是 `string`（而不是宽泛的 `string | number`），所以第 116 行可以直接 `.toUpperCase()`；`pickedPrice` 被精确推导出是 `number`，所以第 117 行可以直接 `/ 100`！

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

##### 改错实验 1A：删掉 `extends HasId` 泛型约束
1. 打开 `demos/L08-D01-generics-and-constraints/src/index.ts`，找到第 `63` 行：
   `function findById<T extends HasId>(`
2. 临时删掉约束，改成：
   `function findById<T>(`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(58,11): error TS6196: 'HasId' is declared but never used.
   src/index.ts(67,36): error TS2339: Property 'id' does not exist on type 'T'.
   ```
5. **人话翻译与启示**：第 `58` 行只是严格模式提醒 `HasId` 暂时没被用到；真正的核心报错在第 `67` 行的 **`TS2339`**——没有 `extends HasId` 门槛时，`T` 可以代表任意类型（包括没有 `.id` 的数字），编译器拒绝让你在函数体内盲目读取 `item.id`。
6. **实验收尾**：把第 `63` 行改回 `function findById<T extends HasId>(`，重跑 `typecheck` 确认恢复 0 报错。

##### 改错实验 1B：给 `getProperty` 传入拼错的属性名
1. 打开 `demos/L08-D01-generics-and-constraints/src/index.ts`，找到第 `113` 行：
   `const pickedTitle = getProperty(sampleBook, "title");`
2. 故意拼错一个字母，临时改成：
   `const pickedTitle = getProperty(sampleBook, "titl");`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(113,45): error TS2345: Argument of type '"titl"' is not assignable to parameter of type 'keyof BookItem'.
   src/index.ts(116,53): error TS2339: Property 'toUpperCase' does not exist on type 'string | number'.
     Property 'toUpperCase' does not exist on type 'number'.
   ```
5. **人话翻译与启示**：第 `113` 行立刻触发 **`TS2345`**，直指 `"titl"` 不在 `keyof BookItem`（`"id" | "title" | "priceCents"`）白名单里！而由于键名无效，编译器把 `pickedTitle` 退化成了所有属性值的联合类型 `string | number`，连锁触发了第 `116` 行的 `TS2339`。
6. **实验收尾**：把 `"titl"` 改回 `"title"`，重跑 `typecheck` 确认恢复 0 报错。

---

### 4.2 Demo 2：五大高频内置工具类型与手写 `MyPick` / 强约束 `MyOmit`

- **所在目录**：`demos/L08-D02-utility-types-and-my-pick-omit/`
- **本 Demo 只讲透一件事**：用一份 `UserAccount` 串讲 `Partial`、`Pick`、`Omit`、`Record`、`ReturnType` 实战用法与运行时脱敏边界，并手写 3 行 `MyPick` 与强约束 `MyOmit`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck
pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：Partial / Pick / Omit 零复制派生业务契约 ===
  Partial 更新后邮箱：lin.new@example.com（原对象未变：lin@example.com）
  Pick 展示卡片：U-101 | lin_dev | member
  Omit 运行时脱敏校验：publicUser 是否含 passwordHash -> false

=== 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取 ===
  Record 角色中文标签：正式成员
  ReturnType 自动同步结果：lin_dev（正式成员） | lin.new@example.com

=== 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit ===
  MyPick 卡片：[U-101] lin_dev
  MyOmit 安全用户：lin_dev <lin.new@example.com>
```

#### 第 2 步：逐段拆解完整源码（零跳步）

打开 `demos/L08-D02-utility-types-and-my-pick-omit/src/index.ts`（完整 115 行，分两段展示）：

**前半段（第 1–58 行）：基础账号契约与实验 1（`Partial` / `Pick` / `Omit` 与显式脱敏）**

```ts
// demos/L08-D02-utility-types-and-my-pick-omit/src/index.ts (第 1–58 行)
// L08-D02：五大高频内置工具类型与手写简化版 MyPick / 强约束 MyOmit 实验室

type UserRole = "admin" | "member" | "viewer";

interface UserAccount {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly role: UserRole;
  readonly passwordHash: string;
}

const fullAccount: UserAccount = {
  id: "U-101",
  username: "lin_dev",
  email: "lin@example.com",
  role: "member",
  passwordHash: "argon2$secret_hash_do_not_expose",
};

// ============================================================
// 实验 1：Partial / Pick / Omit 零复制派生业务契约
// ============================================================
console.log("=== 实验 1：Partial / Pick / Omit 零复制派生业务契约 ===");

// 1. Partial<T>：把所有顶层字段变成可选，适合“只传需要修改的少数几个字段”
type UserUpdatePatch = Partial<UserAccount>;

// 2. Pick<T, K>：按白名单只摘抄展示卡片必需的 3 个字段
type UserBadge = Pick<UserAccount, "id" | "username" | "role">;

// 3. Omit<T, K>：按黑名单剔除敏感的 passwordHash 字段
type PublicUser = Omit<UserAccount, "passwordHash">;

function applyUserPatch(
  user: UserAccount,
  patch: UserUpdatePatch,
): UserAccount {
  return { ...user, ...patch };
}

// 关键安全边界：Omit 仅在编译期生效，运行期必须显式挑选公开字段构造新对象，才能真正脱敏
function toPublicUser(user: UserAccount): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

const updatedAccount = applyUserPatch(fullAccount, { email: "lin.new@example.com" });
const badge: UserBadge = { id: updatedAccount.id, username: updatedAccount.username, role: updatedAccount.role };
const publicUser = toPublicUser(updatedAccount);

console.log(`  Partial 更新后邮箱：${updatedAccount.email}（原对象未变：${fullAccount.email}）`);
console.log(`  Pick 展示卡片：${badge.id} | ${badge.username} | ${badge.role}`);
console.log(`  Omit 运行时脱敏校验：publicUser 是否含 passwordHash -> ${"passwordHash" in publicUser}`);
```

- **看第 35–40 行 `applyUserPatch`**：得益于 `L06` 讲过的 `exactOptionalPropertyTypes: true`，如果调用方想传 `{ email: undefined }` 企图抹掉邮箱，编译器会直接红灯拦截；只传 `{ email: "lin.new@example.com" }` 时，`{ ...user, ...patch }` 安全生成全新副本且绝不污染原 `fullAccount`！
- **看第 43–50 行 `toPublicUser`**：这是极其重要的企业安全习惯——不要直接 `return user;` 蒙混过关（那样运行时对象依然藏着 `passwordHash`！），必须显式只抄写公开字段返回新对象，因此第 58 行 `"passwordHash" in publicUser` 才会真实打印 `false`。

**后半段（第 60–115 行）：实验 2（`Record` / `ReturnType`）与实验 3（手写 `MyPick` / `MyOmit`）**

```ts
// demos/L08-D02-utility-types-and-my-pick-omit/src/index.ts (第 60–115 行)
// ============================================================
// 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取
// ============================================================
console.log("\n=== 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取 ===");

// Break-It Lab 1 改动点：尝试删掉下面的 viewer 一行，观察 TS2741 漏键报错
const ROLE_LABELS: Record<UserRole, string> = {
  admin: "系统管理员",
  member: "正式成员",
  viewer: "只读成员",
};

function buildUserSummary(user: PublicUser) {
  return {
    headline: `${user.username}（${ROLE_LABELS[user.role]}）`,
    contact: user.email,
  };
}

// 类型空间的 typeof 提取函数签名，ReturnType 再自动取出其返回值类型
type UserSummary = ReturnType<typeof buildUserSummary>;

const summary: UserSummary = buildUserSummary(publicUser);
console.log(`  Record 角色中文标签：${ROLE_LABELS[publicUser.role]}`);
console.log(`  ReturnType 自动同步结果：${summary.headline} | ${summary.contact}`);

// ============================================================
// 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit
// ============================================================
console.log("\n=== 实验 3：揭开黑盒——手写简化版 MyPick 与强约束 MyOmit ===");

// [P in K] 像编译期键名遍历：把白名单 K 里的每个键名 P 依次抄成新对象的属性
type MyPick<T, K extends keyof T> = {
  [P in K]: T[P];
};

// 强约束版 MyOmit：额外限定 K extends keyof T，比官方 Omit 更防呆（拼错键名立刻报错！）
type MyOmit<T, K extends keyof T> = MyPick<T, Exclude<keyof T, K>>;

type CustomBadge = MyPick<UserAccount, "id" | "username">;
// Break-It Lab 2 改动点：尝试把 "passwordHash" 拼错成 "passwordHsh"，观察 TS2344 报错
type SafePublicUser = MyOmit<UserAccount, "passwordHash">;

const customBadge: CustomBadge = {
  id: publicUser.id,
  username: publicUser.username,
};
const safeUser: SafePublicUser = {
  id: publicUser.id,
  username: publicUser.username,
  email: publicUser.email,
  role: publicUser.role,
};

console.log(`  MyPick 卡片：[${customBadge.id}] ${customBadge.username}`);
console.log(`  MyOmit 安全用户：${safeUser.username} <${safeUser.email}>`);
```

- **看第 72–80 行**：`buildUserSummary` 没手写返回接口，第 80 行用 `ReturnType<typeof buildUserSummary>` 自动提取出 `{ headline: string; contact: string; }`。将来只要函数里多返回一个字段，`UserSummary` 自动跟着变，绝无“代码改了类型忘改”的脱节！

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

##### 改错实验 2A：破坏 `Record<UserRole, string>` 的全键覆盖
1. 打开 `demos/L08-D02-utility-types-and-my-pick-omit/src/index.ts`，找到第 `69` 行：
   `  viewer: "只读成员",`
2. 临时删除这一行。
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(66,7): error TS2741: Property 'viewer' is missing in type '{ admin: string; member: string; }' but required in type 'Record<UserRole, string>'.
   ```
5. **人话翻译与启示**：**`TS2741`** 精准告诉你漏掉了 `"viewer"` 键。在企业项目里，所有枚举的中文文案、图标、权限配置都应该用 `Record<枚举联合, 值类型>` 来写——只要业务新增了一个枚举值，全仓所有漏改的配置表都会瞬间亮红灯提醒你！
6. **实验收尾**：补回 `viewer: "只读成员",`，重跑 `typecheck` 确认恢复 0 报错。

##### 改错实验 2B：在强约束 `MyOmit` 中拼错敏感字段名（对比官方 `Omit`）
1. 打开 `demos/L08-D02-utility-types-and-my-pick-omit/src/index.ts`，找到第 `101` 行：
   `type SafePublicUser = MyOmit<UserAccount, "passwordHash">;`
2. 故意漏掉一个字母 `a`，临时改成：
   `type SafePublicUser = MyOmit<UserAccount, "passwordHsh">;`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l08-d02-utility-types-and-my-pick-omit run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(101,43): error TS2344: Type '"passwordHsh"' does not satisfy the constraint 'keyof UserAccount'.
   src/index.ts(107,7): error TS2741: Property 'passwordHash' is missing in type '{ id: string; username: string; email: string; role: UserRole; }' but required in type 'SafePublicUser'.
   ```
5. **人话翻译与启示**：第 `101` 行定义处当场触发 **`TS2344`**，直接把错别字 `"passwordHsh"` 抓了个现行！作为对照，如果你去把第 `33` 行官方的 `Omit<UserAccount, "passwordHash">` 拼错成 `"passwordHsh"`，第 `33` 行竟然**完全不报 `TS2344`**——如果下游恰好是直接传完整 `fullAccount` 赋值，密码哈希就会悄无声息地留在公开类型里！
6. **实验收尾**：把第 `101` 行的 `"passwordHsh"` 改回 `"passwordHash"`，重跑 `typecheck` 确认恢复 0 报错。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 泛型在“编译期”与“运行期”的真实真相

很多初学者会担心：“我写了这么多泛型 `<T>`、`extends`、`Pick`、`Omit`，会不会把程序变慢？”

答案是：**运行期性能开销严格为 0！**

当 `tsx` 或 `tsc` 把 `demos/L08-D01-generics-and-constraints/src/index.ts` 里的泛型函数转换成真正交给 Node.js 执行的 JavaScript 时，**所有尖括号、泛型约束、`keyof`、工具类型都会被 100% 擦除干净**：

```js
// 运行时真正交给 V8 引擎执行的 JavaScript（类型信息全部消失！）
function findById(items, targetId) {
  return items.find((item) => item.id === targetId);
}

function getProperty(obj, key) {
  return obj[key];
}
```

请永远铭记这个本质：**泛型不会在运行时“复制生成十份不同版本的函数”**（不像 C++ 模板那样生成多份机器码）；JavaScript 引擎在运行时只执行这一份普普通通的函数，所有的类型推导、约束核验、白名单检查全部在编译期静态完成。

### 5.2 工具类型的“浅层变换”与“零运行时清洗”两大边界

在实际工程中，有两个关于工具类型的核心原理必须刻在脑子里：

1. **内置 `Partial<T>` / `Required<T>` / `Readonly<T>` 全部是浅层（Shallow）变换**：
   - 就像 `L04` 的浅拷贝和 `L06` 的浅只读一样，`Partial<T>` 只会把 `T` 第一层属性加上 `?`。如果你的接口里嵌套了一个子对象 `profile: { bio: string; avatar: string }`，那么在 `Partial<T>` 下 `profile` 整体可以不传，但只要你传了 `profile`，里面的 `bio` 和 `avatar` 依然都是必填的！（想把多层嵌套全变成只读或可选，需要用到递归映射类型，我们将在 **`L09`** 拆解 `DeepReadonly`。）
2. **工具类型是“编译期视图封条”，绝不是“运行时数据粉碎机”**：
   - 当你写 `const leaked: Omit<UserAccount, "passwordHash"> = fullAccount;` 时，由于 `L05` 的**结构化类型系统**规则（大对象只要具备小契约要求的全部字段就能兼容赋值），TS 允许把 `fullAccount` 赋给 `leaked`。此时虽然你的 TS 代码里不能写 `leaked.passwordHash`，但内存堆里的那个对象**原封不动保留着 `passwordHash` 字段**！一旦把 `leaked` 丢进 `JSON.stringify(leaked)` 发给前端，密码哈希就彻底泄露了。
   - **企业级安全铁律**：涉及脱敏或过滤敏感字段时，**编译期用 `Pick` / `Omit` 声明契约，运行期必须像 `toPublicUser` 一样显式只挑出白名单字段组装新对象**！

---

## 6. 实战项目集成（`projects/p1-cli-expense-tracker/`）

现在我们把今天学到的泛型函数、泛型接口、泛型约束以及 `Partial` / `Pick` / `Record` 正式落入 **P1 CLI 个人记账与预算分析引擎**！

> **先补讲 3 个本节代码会用到的实用新术语**：
> - **谓词函数（Predicate Function）** —— 专门用来回答“是/否”（返回 `boolean`）的条件判断回调函数，例如传给过滤器的 `(item) => item.amountCents > 1000`。
> - **数组切片与向上取整（`Array.prototype.slice` / `Math.ceil`）** —— `arr.slice(start, end)` 无副作用地截取数组从 `start` 到 `end`（含头不含尾）的子数组副本，绝不修改原数组；`Math.ceil(x)` 把带小数的数字向上进位成整数（例如 5 条记录每页 2 条，`Math.ceil(5 / 2)` 算出共 `3` 页）。
> - **自有属性检测（`Object.hasOwn`）、属性定义（`Object.defineProperty`）与原型（Prototype）** —— JavaScript 每个普通对象背后都隐式挂着一个公共工具箱叫“原型（Prototype）”，里面自带 `toString`、`__proto__` 等默认属性或访问器；ES2022/ES2023 新增的 `Object.hasOwn(obj, key)` 用于检查“该键是否为对象自身直接存储的属性”，避免分组键叫 `"toString"` 时误读原型方法；而写入新分组键时使用 `Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true })`（直接向对象自身登记一条可遍历、可写、可删除的数据属性），能够彻底避开 `groups["__proto__"] = ...` 触发原型篡改的隐蔽漏洞！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p1-cli-expense-tracker/src/utils/collection.ts` | 零业务耦合的通用泛型集合工具库：`PaginationOptions`、`PageResult<T>`、`filterItems`、`paginateItems`、`groupBy` |
| `修改` | `projects/p1-cli-expense-tracker/src/types/expense.ts` | 新增 `Record<ExpenseCategory, string>` 全覆盖分类中文标签 `EXPENSE_CATEGORY_LABELS`；用 `Partial<Pick<ExpensePayload, ...>>` 重构 `ExpenseFilter` |
| `修改` | `projects/p1-cli-expense-tracker/src/types/result.ts` | 定义通用 `PaginationError` 并合入 `LedgerError`，补齐 `formatLedgerError` 的分页错误文案（保持单向无环依赖） |
| `修改` | `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` | `queryExpenses` 底层改用泛型 `filterItems`；新增 `paginateExpenses` 与 `groupExpensesByCategory` |
| `修改` | `projects/p1-cli-expense-tracker/src/types/command.ts` | 新增 `paginate` 与 `group` 两条 CLI 命令及对应成功返回分支 |
| `修改` | `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` | 在 `executeCommand` 中补齐 `case "paginate"` 与 `case "group"`（`assertNever` 自动校验零遗漏） |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` & `README.md` | 渲染分页与分组中文标签输出，在命令队列增加合法分页、分组与非法页码拦截测试，更新项目说明 |

### 关键实现步骤与代码解析

#### 第 1 步：更新 `src/types/result.ts` 定义共享分页错误（单向无环依赖）

为了让通用的 `utils/collection.ts` 只单向依赖 `types/result.ts`（模块依赖方向清晰单向：`types/result.ts ← utils/collection.ts ← services/expense-ledger.ts ← services/command-dispatcher.ts ← index.ts`，绝不出现两个文件互相导入的循环依赖），我们先在 `projects/p1-cli-expense-tracker/src/types/result.ts` 中新增 `PaginationError` 并合入 `LedgerError`（完整 59 行）：

```ts
// projects/p1-cli-expense-tracker/src/types/result.ts
// 通用可辨识结果模型（Result Pattern）：
// 泛型双占位符 <T, E> 分别承载成功数据与结构化业务错误
export interface OkResult<T> {
  readonly ok: true;
  readonly value: T;
}

export interface ErrResult<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = OkResult<T> | ErrResult<E>;

// 通用分页参数校验错误的可辨识联合（供集合分页工具与账本错误共享，保持单向无环依赖）
export type PaginationError =
  | { readonly code: "INVALID_PAGE"; readonly received: number }
  | { readonly code: "INVALID_PAGE_SIZE"; readonly received: number };

// 账本核心业务错误的可辨识联合（判别字段为 code），并入通用分页参数校验错误
export type LedgerError =
  | { readonly code: "EMPTY_ID" }
  | { readonly code: "EMPTY_DATE" }
  | { readonly code: "INVALID_AMOUNT"; readonly received: number }
  | { readonly code: "DUPLICATE_ID"; readonly id: string }
  | { readonly code: "RECORD_NOT_FOUND"; readonly id: string }
  | PaginationError;

/**
 * 穷尽性检查守卫：仅接受空集类型 never。
 * 若联合类型新增分支但 switch 漏处理，编译期立即触发 TS2345。
 */
export function assertNever(value: never, context: string): never {
  throw new Error(`[${context}] 遇到未处理的未知分支：${JSON.stringify(value)}`);
}

/**
 * 将结构化 LedgerError 格式化为面向终端用户的中文错误说明
 */
export function formatLedgerError(error: LedgerError): string {
  switch (error.code) {
    case "EMPTY_ID":
      return "账单编号（id）不能为空";
    case "EMPTY_DATE":
      return "记账日期（createdAt）不能为空";
    case "INVALID_AMOUNT":
      return `金额（amountCents）必须为正整数“分”，当前收到：${error.received}`;
    case "DUPLICATE_ID":
      return `账单编号重复，已存在 id=${error.id}`;
    case "RECORD_NOT_FOUND":
      return `未找到目标账单，无法操作 id=${error.id}`;
    case "INVALID_PAGE":
      return `页码（page）必须为正整数，当前收到：${error.received}`;
    case "INVALID_PAGE_SIZE":
      return `每页条数（pageSize）必须为正整数，当前收到：${error.received}`;
    default:
      return assertNever(error, "formatLedgerError");
  }
}
```

#### 第 2 步：新增零业务耦合的泛型集合工具模块（`src/utils/collection.ts`，完整 102 行）

注意观察：整个文件里**没有出现一个 `Expense` 字母**！这意味着将来写 P2 的习惯列表、P3 的书签列表、P4 的订单列表，这套工具都可以直接复用！

```ts
// projects/p1-cli-expense-tracker/src/utils/collection.ts
import type { PaginationError, Result } from "../types/result.js";

export type { PaginationError };

// 通用分页参数契约（与具体业务领域完全解耦）
export interface PaginationOptions {
  readonly page: number;
  readonly pageSize: number;
}

// 通用泛型分页结果容器：T 可以是 ExpenseRecord，也可以是任意未来业务实体
export interface PageResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasPrev: boolean;
  readonly hasNext: boolean;
}

/**
 * 通用泛型条件筛选纯函数：接收只读数组与谓词函数（返回 boolean 的判断规则）
 */
export function filterItems<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): readonly T[] {
  return items.filter(predicate);
}

/**
 * 通用泛型分页纯函数：校验正整数页码与每页条数，无副作用切片并返回 PageResult<T>
 */
export function paginateItems<T>(
  items: readonly T[],
  options: PaginationOptions,
): Result<PageResult<T>, PaginationError> {
  if (!Number.isInteger(options.page) || options.page <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_PAGE", received: options.page },
    };
  }
  if (!Number.isInteger(options.pageSize) || options.pageSize <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_PAGE_SIZE", received: options.pageSize },
    };
  }

  const totalItems = items.length;
  const totalPages =
    totalItems === 0 ? 0 : Math.ceil(totalItems / options.pageSize);
  const startIndex = (options.page - 1) * options.pageSize;
  const pageItems = items.slice(startIndex, startIndex + options.pageSize);

  return {
    ok: true,
    value: {
      items: pageItems,
      page: options.page,
      pageSize: options.pageSize,
      totalItems,
      totalPages,
      // 仅当请求页落在有效页码范围内且非第 1 页时才存在上一页，越界空页返回 false
      hasPrev: options.page > 1 && options.page <= totalPages,
      hasNext: options.page < totalPages,
    },
  };
}

/**
 * 通用泛型分组纯函数：
 * K extends string 约束分组键为字符串或其字面量联合；
 * 返回 Partial<Record<K, readonly T[]>>，因为某些分类在当前数据里可能暂时为 0 条。
 */
export function groupBy<T, K extends string>(
  items: readonly T[],
  selectKey: (item: T) => K,
): Partial<Record<K, readonly T[]>> {
  const groups: Partial<Record<K, T[]>> = {};

  for (const item of items) {
    const key = selectKey(item);
    // 读取用 Object.hasOwn 避开原型上的 toString 等方法；
    // 写入新键用 Object.defineProperty 定义为自有数据属性，彻底防住 key === "__proto__" 触发原型篡改
    const bucket = Object.hasOwn(groups, key) ? groups[key] : undefined;
    if (bucket === undefined) {
      Object.defineProperty(groups, key, {
        value: [item],
        enumerable: true,
        writable: true,
        configurable: true,
      });
    } else {
      bucket.push(item);
    }
  }

  return groups;
}
```

- **看第 3 行 `export type { PaginationError };`**：这是 **仅类型重新导出（Type Re-export）** 语法，让外部既能直接从 `utils/collection.js` 引入 `PaginationError`，底层又严格保持单向无环依赖。
- **看第 67 行 `hasPrev: options.page > 1 && options.page <= totalPages`**：注意边界语义——如果总共只有 2 页，用户却请求越界的第 3 页，当前页已经落在有效范围之外，因此返回空数组 `[]` 且 `hasPrev` 与 `hasNext` 均为 `false`，不会误导前端在无效越界页继续渲染“上一页”按钮。
- **看第 78–102 行 `groupBy<T, K extends string>`**：
  1. 为什么返回 `Partial<Record<K, readonly T[]>>`？因为当前账本里某些分类可能暂时为 0 条，套上 `Partial` 后读取 `groups.housing` 自动带上 `| undefined`，强迫调用方先判空再遍历；
  2. 为什么读写要同时配 `Object.hasOwn` 和 `Object.defineProperty`？因为普通对象 `{}` 的背后挂着原型，读 `"toString"` 时 `Object.hasOwn` 可避开原型方法；写 `"__proto__"` 时如果直接用 `groups[key] = [item]` 会触发原生 `__proto__` 访问器去篡改对象原型、导致分组数据凭空消失，而 `Object.defineProperty` 会把 `"__proto__"` 老老实实作为普通自有数据属性存进 `groups`，一举消除两类原型安全隐患！

#### 第 3 步：用 `Record` 与 `Partial<Pick<...>>` 升级 `src/types/expense.ts`（关键替换段落）

在 `projects/p1-cli-expense-tracker/src/types/expense.ts` 中，仅新增 `EXPENSE_CATEGORY_LABELS`（第 24–32 行）并用工具类型重构 `ExpenseFilter`（第 52–56 行），其余导出契约与辅助函数保持 `L06` 原样：

```ts
// projects/p1-cli-expense-tracker/src/types/expense.ts (第 24–32 行新增)
// Record<ExpenseCategory, string> 强制覆盖全部 6 个分类，未来新增分类漏写标签会直接触发 TS2741
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: "餐饮美食",
  transport: "交通出行",
  housing: "居住水电",
  entertainment: "休闲娱乐",
  study: "学习成长",
  other: "其他收支",
};

// projects/p1-cli-expense-tracker/src/types/expense.ts (第 52–56 行替换原 ExpenseFilter)
// 查询筛选条件契约：用 Partial + Pick 从 ExpensePayload 自动派生，消除重复声明且自动同步字段类型
export interface ExpenseFilter
  extends Partial<Pick<ExpensePayload, "kind" | "category" | "currency">> {
  readonly keyword?: string;
}
```

- **设计亮点**：`ExpenseFilter` 不再手工重复抄写 `kind?`、`category?`、`currency?` 三个字段，而是用 `Partial<Pick<ExpensePayload, "kind" | "category" | "currency">>` 直接从领域主契约派生——只要源头字段类型演进，筛选契约自动跟着同步！

#### 第 4 步：在 `src/services/expense-ledger.ts` 中接入泛型工具函数

在 `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` 中，用下面完整导入替换顶部原导入区（第 1–19 行），将 `queryExpenses` 底层改用 `filterItems`，并在其下方新增 `paginateExpenses` 与 `groupExpensesByCategory`（第 97–150 行），其余增删与汇总函数保持 `L07` 原样：

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 1–19 行)
import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseCategory,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "../types/expense.js";
import { ALL_EXPENSE_CATEGORIES, normalizeRawNote } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";
import type {
  PageResult,
  PaginationError,
  PaginationOptions,
} from "../utils/collection.js";
import { filterItems, groupBy, paginateItems } from "../utils/collection.js";
```

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 97–150 行)
/**
 * 按可选多条件筛选账单（默认参数 filter = {}，不传筛选条件时返回全部浅副本）
 */
export function queryExpenses(
  records: readonly ExpenseRecord[],
  filter: ExpenseFilter = {},
): readonly ExpenseRecord[] {
  let normalizedKeyword = "";
  if (filter.keyword !== undefined) {
    normalizedKeyword = filter.keyword.trim().toLowerCase();
  }

  return filterItems(records, (record) => {
    if (filter.kind !== undefined && record.kind !== filter.kind) {
      return false;
    }
    if (filter.category !== undefined && record.category !== filter.category) {
      return false;
    }
    if (filter.currency !== undefined && record.currency !== filter.currency) {
      return false;
    }
    if (
      normalizedKeyword !== "" &&
      !record.note.toLowerCase().includes(normalizedKeyword)
    ) {
      return false;
    }
    return true;
  });
}

/**
 * 先按可选筛选条件过滤账单，再交给通用泛型分页函数切片返回
 */
export function paginateExpenses(
  records: readonly ExpenseRecord[],
  options: PaginationOptions,
  filter: ExpenseFilter = {},
): Result<PageResult<ExpenseRecord>, PaginationError> {
  const matched = queryExpenses(records, filter);
  return paginateItems(matched, options);
}

/**
 * 复用通用泛型 groupBy 将账单按分类归组为只读分组字典
 */
export function groupExpensesByCategory(
  records: readonly ExpenseRecord[],
  filter: ExpenseFilter = {},
): Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>> {
  const matched = queryExpenses(records, filter);
  return groupBy(matched, (record) => record.category);
}
```

#### 第 5 步：扩展 CLI 命令、分发器与渲染入口（`command.ts` / `command-dispatcher.ts` / `index.ts`）

1. **更新 `projects/p1-cli-expense-tracker/src/types/command.ts`**：
   - 将顶部导入替换为以下完整 12 行（注意 `verbatimModuleSyntax` 要求全部写 `import type`，且 `NodeNext` 相对路径保留 `.js`）：

```ts
// projects/p1-cli-expense-tracker/src/types/command.ts (第 1–12 行)
import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseCategory,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "./expense.js";
import type { PageResult, PaginationOptions } from "../utils/collection.js";
```

   - 在 `CalculateTotalsCommand` 下方新增 `PaginateExpensesCommand` 与 `GroupExpensesCommand` 并合入 `CliCommand`（第 42–60 行），并在 `CommandSuccess` 联合末尾追加对应两项（第 88–95 行）：

```ts
// projects/p1-cli-expense-tracker/src/types/command.ts (第 42–60 行)
export interface PaginateExpensesCommand {
  readonly type: "paginate";
  readonly pagination: PaginationOptions;
  readonly filter?: ExpenseFilter;
}

export interface GroupExpensesCommand {
  readonly type: "group";
  readonly filter?: ExpenseFilter;
}

export type CliCommand =
  | AddExpenseCommand
  | RemoveExpenseCommand
  | ListExpensesCommand
  | SummaryByCategoryCommand
  | CalculateTotalsCommand
  | PaginateExpensesCommand
  | GroupExpensesCommand;

// projects/p1-cli-expense-tracker/src/types/command.ts (第 88–95 行，追加至 CommandSuccess 联合末尾)
  | {
      readonly type: "paginate";
      readonly page: PageResult<ExpenseRecord>;
    }
  | {
      readonly type: "group";
      readonly groups: Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>>;
    };
```

2. **更新 `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts`**：
   - 将顶部导入替换为以下完整 13 行（新增 `groupExpensesByCategory` 与 `paginateExpenses`）：

```ts
// projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts (第 1–13 行)
import type { CliCommand, CommandSuccess } from "../types/command.js";
import type { ExpenseRecord } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";
import { assertNever } from "../types/result.js";
import {
  addExpense,
  calculateTotals,
  groupExpensesByCategory,
  paginateExpenses,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./expense-ledger.js";
```

   - 在 `switch (command.type)` 的 `default:` 之前新增 `case "paginate"` 与 `case "group"`（第 85–111 行；如果你先只改了 `command.ts` 就跑 `typecheck`，`L07` 留下的 `assertNever` 会立刻亮红灯为你精准导航！）：

```ts
// projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts (第 85–111 行)
    case "paginate": {
      const pageResult = paginateExpenses(
        records,
        command.pagination,
        command.filter,
      );
      if (!pageResult.ok) {
        return pageResult;
      }
      return {
        ok: true,
        value: {
          type: "paginate",
          page: pageResult.value,
        },
      };
    }
    case "group": {
      const groups = groupExpensesByCategory(records, command.filter);
      return {
        ok: true,
        value: {
          type: "group",
          groups,
        },
      };
    }
```

3. **更新 `projects/p1-cli-expense-tracker/src/index.ts`**：
   - 将顶部导入替换为以下完整 10 行（新增 `ALL_EXPENSE_CATEGORIES` 与 `EXPENSE_CATEGORY_LABELS`）：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 1–10 行)
import type { CliCommand, CommandSuccess } from "./types/command.js";
import type { ExpenseRecord } from "./types/expense.js";
import {
  ALL_EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  formatAmount,
  normalizeRawNote,
} from "./types/expense.js";
import { assertNever, formatLedgerError } from "./types/result.js";
import { executeCommand } from "./services/command-dispatcher.js";
```

   - 将 `renderSuccess` 中的 `case "summary"` 至 `default:` 替换为下面第 37–69 行（升级分类中文标签并新增 `paginate` / `group` 渲染分支）：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 37–69 行，renderSuccess 新增分支)
    case "summary":
      console.log(`  [${output.currency} · ${output.kind} 分类降序统计]`);
      for (const item of output.summaries) {
        console.log(
          `    分类 ${EXPENSE_CATEGORY_LABELS[item.category]}（${item.category}） | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, output.currency)}`,
        );
      }
      break;
    case "totals":
      console.log(
        `  [${output.totals.currency} 收支总览] 收入 ${formatAmount(output.totals.totalIncomeCents, output.totals.currency)} | 支出 ${formatAmount(output.totals.totalExpenseCents, output.totals.currency)} | 净结余 ${formatAmount(output.totals.netBalanceCents, output.totals.currency)}`,
      );
      break;
    case "paginate":
      console.log(
        `  [分页浏览] 第 ${output.page.page}/${output.page.totalPages} 页（每页 ${output.page.pageSize} 条，共 ${output.page.totalItems} 条 | 上一页:${output.page.hasPrev} | 下一页:${output.page.hasNext}）`,
      );
      printRecords(output.page.items);
      break;
    case "group":
      console.log("  [按分类泛型分组结果]");
      for (const category of ALL_EXPENSE_CATEGORIES) {
        const items = output.groups[category];
        if (items !== undefined && items.length > 0) {
          const ids = items.map((record) => record.id).join(", ");
          console.log(
            `    ${EXPENSE_CATEGORY_LABELS[category]}（${category}）：${items.length} 条 [${ids}]`,
          );
        }
      }
      break;
    default:
      assertNever(output, "renderSuccess");
```

   - 将第 73 行的启动横幅更新为本课标题，并把第 78 行注释中的边界命令数量同步改为 `4 条`：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 73 行替换原 L07 横幅)
console.log("=== P1 CLI 个人记账与预算分析引擎（L08 泛型工具与常用工具类型升级） ===");
```

   - 在 `commandQueue` 中分两处精确插入新命令：
     - **插入点 A**：紧接在 `{ type: "remove", id: "REC-005" },`（第 143 行）之后，新增第 144–149 行（含第 1/2 页正常分页、第 3 页越界空页验证及按分类分组命令）：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 144–149 行，紧接在 REC-005 删除命令之后)
  // 合法分页命令（此时账本剩余 4 条，每页 2 条共 2 页；第 3 页用于验证越界空页边界）
  { type: "paginate", pagination: { page: 1, pageSize: 2 } },
  { type: "paginate", pagination: { page: 2, pageSize: 2 } },
  { type: "paginate", pagination: { page: 3, pageSize: 2 } },
  // 合法按分类泛型分组命令
  { type: "group" },
```

     - **插入点 B**：紧接在 `{ type: "remove", id: "REC-999" },`（第 175 行）之后，新增第 176–177 行（非法页码边界测试）：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 176–177 行，紧接在 REC-999 删除测试之后)
  // 边界测试 4：非法分页页码（page 必须为正整数）
  { type: "paginate", pagination: { page: 0, pageSize: 2 } },
```

> 完整可对照的 `projects/p1-cli-expense-tracker/src/index.ts`（196 行）、`src/types/command.ts`（95 行）与 `src/services/command-dispatcher.ts`（115 行）均已保存在仓库对应路径，随时可直接打开全文对照核验。

### 项目级验收命令与预期输出

在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== P1 CLI 个人记账与预算分析引擎（L08 泛型工具与常用工具类型升级） ===
  [成功] 已新增账单 REC-001，当前共 1 条记录
  [成功] 已新增账单 REC-002，当前共 2 条记录
  [成功] 已新增账单 REC-003，当前共 3 条记录
  [成功] 已新增账单 REC-004，当前共 4 条记录
  [成功] 已新增账单 REC-005，当前共 5 条记录
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
  [CNY · expense 分类降序统计]
    分类 餐饮美食（food） | 笔数：2 | 合计：¥100.00
    分类 交通出行（transport） | 笔数：1 | 合计：¥24.00
  [CNY 收支总览] 收入 ¥500.00 | 支出 ¥124.00 | 净结余 ¥376.00
  [成功] 已删除账单 REC-005，当前剩余 4 条记录
  [分页浏览] 第 1/2 页（每页 2 条，共 4 条 | 上一页:false | 下一页:true）
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-002] 2026-12-12 | expense | study | -$19.90 | 备注：（无备注）
  小计：共 2 条记录
  [分页浏览] 第 2/2 页（每页 2 条，共 4 条 | 上一页:true | 下一页:false）
  [REC-003] 2026-12-12 | income | other | +¥500.00 | 备注：周末技术分享稿费
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
  [分页浏览] 第 3/2 页（每页 2 条，共 4 条 | 上一页:false | 下一页:false）
  小计：共 0 条记录
  [按分类泛型分组结果]
    餐饮美食（food）：2 条 [REC-001, REC-004]
    学习成长（study）：1 条 [REC-002]
    其他收支（other）：1 条 [REC-003]
  [拦截:INVALID_AMOUNT] 金额（amountCents）必须为正整数“分”，当前收到：-500
  [拦截:DUPLICATE_ID] 账单编号重复，已存在 id=REC-001
  [拦截:RECORD_NOT_FOUND] 未找到目标账单，无法操作 id=REC-999
  [拦截:INVALID_PAGE] 页码（page）必须为正整数，当前收到：0

最终账本记录数：4 条（全程零 try...catch，全部错误经 Result 收窄）
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：写泛型函数时报错 `TS2339: Property 'id' does not exist on type 'T'`
- **根因解析**：你在泛型函数体内部访问了 `item.id`（或 `.length`、`.name`），但尖括号里只写了裸 `<T>`，没有通过 `extends` 告诉编译器 `T` 至少具备这个属性。编译器必须假设有人会传入数字或布尔值，因此拒绝放行。
- **一步步修复法**：
  1. 梳理函数体内部真正用到了 `T` 上的哪些最少字段（如只需 `readonly id: string`）；
  2. 把签名改为 `<T extends { readonly id: string }>`（或先抽一个清晰接口 `interface HasId` 再写 `<T extends HasId>`）；
  3. 切勿为了消红线把参数改成 `any` 或用 `(item as { id: string }).id` 强转。

### Q2：使用 `ReturnType` 时报错 `TS2749: 'buildUserSummary' refers to a value, but is being used as a type here`
- **根因解析**：`ReturnType<...>` 的尖括号里接收的是一个**函数类型**，但你直接把函数本身的名字（它是运行时值空间的变量）塞了进去，漏掉了类型空间的 `typeof`。
- **一步步修复法**：
  1. 把 `ReturnType<buildUserSummary>` 改为 **`ReturnType<typeof buildUserSummary>`**；
  2. 牢记规则：凡是想把现成变量或函数的类型送进尖括号，都要先用类型空间的 `typeof` 拍一张类型快照。

### Q3：读取 `Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>>` 的分组项时，报 `TS18048: 'items' is possibly 'undefined'`
- **根因解析**：这正是 `Partial`（加上 `noUncheckedIndexedAccess`）在帮你拦住运行时空指针崩溃！按分类分组时，某些分类下当前可能一条账单都没有，对应键取出来就是 `undefined`，直接对它调用 `.map()` 或读 `.length` 在运行期会炸 `TypeError`。
- **一步步修复法**：
  1. 先把查出来的值存进局部变量：`const items = groups[category];`；
  2. 用精确判空收窄：`if (items !== undefined && items.length > 0) { ... }`；
  3. 在 `if` 块内部安全地遍历或 `.map()`，严禁使用 **非空断言（Non-null Assertion，写作后缀感叹号 `items!`）**——它与前缀逻辑取反 `!flag` 完全不同，含义是“强行命令编译器闭嘴、假设该值绝非 `null`/`undefined`”，运行前会被擦除，若该分类确实为空会直接引发运行时 `TypeError` 崩溃。

### Q4：写了 `const safe: Omit<UserAccount, "passwordHash"> = fullAccount;`，为什么打印 `JSON.stringify(safe)` 还是看到了密码哈希？
- **根因解析**：因为 TypeScript 的所有工具类型都在运行前被**类型擦除**，它们只约束编译期代码“不能去点 `.passwordHash`”，但**绝不会在运行时自动克隆并删除原对象上的属性**。
- **一步步修复法**：
  1. 永远不要直接把完整敏感实体直接赋给 `Omit` 类型变量就发给前端或日志系统；
  2. 专门编写一个纯函数（如 `toPublicUser`），显式只抄写允许公开的白名单字段构造并返回一个全新对象；
  3. 单元测试中可以用 `"passwordHash" in publicUser` 断言为 `false` 来给脱敏逻辑上双保险。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：我们要写一个读取只读数组第一项的工具函数 `getFirstItem`。请分别说清下面 3 种签名写法的本质区别，以及哪种是企业级标准写法：
- 写法 A：`function getFirstItem(items: readonly any[]): any`
- 写法 B：`function getFirstItem(items: readonly unknown[]): unknown`
- 写法 C：`function getFirstItem<T>(items: readonly T[]): T | undefined`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**写法 C 是企业级标准写法**。
- **原理解析**：
  - **写法 A（`any`）**：彻底关掉静态安检且向外传染，拿到的返回值写任何拼错的方法名都不会在编译期报错，还可能隐藏空数组返回 `undefined` 的崩溃风险；
  - **写法 B（`unknown`）**：安全但丢失了元素原本的类型信息——即使传入 `readonly string[]`，拿到结果还是 `unknown`，调用方每次都要多写冗余的 `typeof` 收窄；
  - **写法 C（泛型 `<T>`）**：调用 `getFirstItem(["a", "b"])` 时自动推导出 `T = string`，返回值精确为 `string | undefined`——既保留了原始元素类型，又诚实表达了空数组可能返回 `undefined` 的边界（与 `noUncheckedIndexedAccess` 完美呼应）。

</details>

**题 2**：为什么本课把 `ExpenseFilter` 重构为 `interface ExpenseFilter extends Partial<Pick<ExpensePayload, "kind" | "category" | "currency">> { readonly keyword?: string; }`，而不是继续手工逐条抄写字段？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：为了建立**单一真相源（Single Source of Truth）**，消除重复类型维护成本并防止类型漂移。
- **原理解析**：手工抄写两份相同字段定义，未来一旦 `ExpensePayload` 中的 `currency` 改名或类型变更，很容易漏改 `ExpenseFilter`。通过 `Pick` 从源头摘抄指定字段，再套 `Partial` 统一变为可选（同时自动保留源字段上的 `readonly` 修饰符），只要主契约变动，筛选契约就会在编译期自动同步并暴露所有受影响的调用点。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段代码藏着 **2 处编译报错**，请先不运行，凭直觉指出它们分别在哪一行、为什么报、以及怎么修复：

```ts
function getLongestLabel<T>(a: T, b: T): T {
  return a.label.length >= b.label.length ? a : b;
}

function createTag(name: string) {
  return { label: `#${name}`, createdAt: "2026-12-12" };
}

type TagObject = ReturnType<createTag>;
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题 1（第 2 行，触发 `TS2339`）**：`getLongestLabel<T>` 没有加泛型约束，编译器无法保证 `T` 一定拥有字符串属性 `label`，因此 `a.label` 与 `b.label` 均会报错 `Property 'label' does not exist on type 'T'`。
- **问题 2（第 9 行，触发 `TS2749`）**：`ReturnType<createTag>` 直接把函数值 `createTag` 传给了类型参数，漏掉了类型空间的 `typeof`。
- **推荐修复写法**：
```ts
function getLongestLabel<T extends { readonly label: string }>(a: T, b: T): T {
  return a.label.length >= b.label.length ? a : b;
}

function createTag(name: string) {
  return { label: `#${name}`, createdAt: "2026-12-12" };
}

type TagObject = ReturnType<typeof createTag>;
```

</details>

**题 4**：阅读下面两行类型定义（`UserAccount` 的真实字段为 `id`、`username`、`email`、`role`、`passwordHash`），其中故意把 `"passwordHash"` 拼错成了 `"passwordHsh"`。请问哪一行会在定义处立刻报编译错误？报错码是什么？另一行为什么危险？

```ts
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyOmit<T, K extends keyof T> = MyPick<T, Exclude<keyof T, K>>;

type A = Omit<UserAccount, "passwordHsh">;
type B = MyOmit<UserAccount, "passwordHsh">;
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**只有 `type B` 会在定义处立刻报错**，报错码为 **`TS2344`**（`Type '"passwordHsh"' does not satisfy the constraint 'keyof UserAccount'`）；**`type A` 在定义处完全不会报错！**
- **原理解析**：官方内置 `Omit<T, K extends keyof any>` 对第二个参数的约束非常宽松，任何字符串都合法，所以它试图从 `UserAccount` 里剔除一个根本不存在的 `"passwordHsh"`，结果啥也没剔掉——真正的敏感字段 `passwordHash` 悄悄留在了类型 `A` 里！而强约束版 `MyOmit` 加上了 `K extends keyof T`，拼错瞬间即被红灯拦截。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：参考 `projects/p1-cli-expense-tracker/src/utils/collection.ts` 的零业务耦合风格，请独立构思并编写一个通用泛型函数 **`pluckField`**：
- **功能要求**：接收任意只读对象数组 `items` 和该对象上的一个合法属性名 `key`，返回由每条记录对应属性值组成的新只读数组。
- **类型要求**：
  1. 使用双泛型 `<T, K extends keyof T>`，严禁使用 `any` 或类型断言 `as`；
  2. 传入 `ExpenseRecord[]` 和 `"amountCents"` 时，返回值自动推导为 `readonly number[]`；
  3. 传入 `ExpenseRecord[]` 和 `"note"` 时，返回值自动推导为 `readonly string[]`；
  4. 传入不存在的键名（如 `"amountCent"`）时，在编译期直接报错拦截。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 第一个参数类型为 `items: readonly T[]`；
  2. 第二个参数类型为 `key: K`，且在尖括号里约束 `K extends keyof T`；
  3. 既然单条记录的 `item[key]` 类型是 `T[K]`，那么把整个数组经 `.map()` 映射后的返回类型自然就是 `readonly T[K][]`！
- **完整参考实现**：
```ts
export function pluckField<T, K extends keyof T>(
  items: readonly T[],
  key: K,
): readonly T[K][] {
  return items.map((item) => item[key]);
}

// 调用验证（零手写尖括号，TS 自动精准推导）：
// const amounts = pluckField(records, "amountCents"); // 推导为 readonly number[]
// const notes = pluckField(records, "note");          // 推导为 readonly string[]
// pluckField(records, "amountCent");                  // 编译报错 TS2345！
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **泛型 `<T>` 是编译期的可换模具，不是运行时变量**：值参数走圆括号 `(...)`，类型参数走尖括号 `<T>`；大多时候靠编译器自动推导，运行前全部擦除、零性能损耗。
2. **函数体内想读属性，先给 `<T>` 挂上 `extends` 最低准入门槛**：既挡住不合规格的入参，又完好无损保留原始对象的全部额外字段给返回值。
3. **`<T, K extends keyof T>` + `T[K]` 彻底消灭动态键名拼写 Bug**：让编译器自动把对象的所有合法键名编成白名单，返回值自动锁定对应属性的精确类型。
4. **用五大工具类型建立“单一真相源”，牢记编译期与运行时边界**：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType<typeof fn>` 能大幅消除重复接口；但涉及敏感字段脱敏，运行期必须显式挑选公开字段构造新对象。
5. **看透 `MyPick` 和强约束 `MyOmit` 后，你就能写出比默认工具更安全的团队基建**：用 `K extends keyof T` 堵住官方 `Omit` 放行拼写错误的盲区。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 泛型与类型参数（Generics / `<T>`） | 写在尖括号里的“类型占位符”，让同一份函数或接口按需适配不同数据类型且不丢类型 |
| 类型实参推导（Type Argument Inference） | 调用泛型函数时无需手敲尖括号，编译器按传入的值参数自动反推 `<T>` 具体类型 |
| 泛型接口 / 泛型容器（Generic Interface） | 带类型参数的通用数据结构模板（如 `DataBox<T>`、`PageResult<T>`） |
| 泛型约束（Generic Constraint, `extends`） | 写在 `<T extends 某形状>` 里的准入门槛，规定传入类型至少具备指定字段或属于某集合 |
| 键名查询运算符（`keyof`） | 提取对象类型所有属性名并自动拼成字面量联合白名单的编译期运算符 |
| 索引访问类型（`T[K]`） | 在类型位置用方括号查出对象某属性对应的值类型（如 `BookItem["priceCents"]` 为 `number`） |
| 工具类型（Utility Types） | TS 官方内置的类型加工模具集合，从核心接口一键派生新契约 |
| `Partial<T>` / `Required<T>` / `Readonly<T>` | 批量把对象第一层属性全变可选、全变必填、或全变只读的浅层工具类型 |
| `Pick<T, K>` / `Omit<T, K>` | 白名单摘抄 / 黑名单剔除字段；注意仅在编译期生效，官方 `Omit` 不校验 `K` 拼写 |
| 键值对字典类型（`Record<K, V>`） | 规定键为 `K`、值为 `V` 的字典；`K` 为字面量联合时强制写齐每个键（漏键报 `TS2741`） |
| `ReturnType<T>` 与类型空间 `typeof` | 类型空间 `typeof fn` 提取函数签名，`ReturnType` 取出其返回类型实现自动同步 |
| 简单映射遍历 `[P in K]` 与 `Exclude<T, U>` | 编译期遍历键名联合 `K` 逐项生成新属性；`Exclude` 从联合中剔除成员（原理见 `L09`） |
| 三元条件表达式（`? :`） | 简写单行分支的表达式 `条件 ? 真分支值 : 假分支值` |
| 谓词函数 / `.slice()` / `Math.ceil` | 返回 `boolean` 的判断回调；无副作用截取数组子区间；把小数向上进位取整 |
| 自有属性检测（`Object.hasOwn`）、属性定义（`Object.defineProperty`）与原型（Prototype） | 检查/写入对象自身直接存储的属性，既防读取原型上的 `toString`，又防写入 `"__proto__"` 篡改原型 |
| 仅类型重新导出（`export type { ... }`） | 把导入的类型再对外转发共享，编译后完全擦除，利于保持模块单向无环依赖 |
| 非空断言（Non-null Assertion, `x!`） | 写在表达式末尾的感叹号，强行告诉编译器该值绝非 `null`/`undefined`；运行前会被擦除，误用极易引发运行时崩溃 |

### 本课 AI 辅助学习/开发守则（阶段一：新手期 · 让 AI 拆解泛型推导，拒绝“炫技泛型”与 `any` 偷懒）

泛型开始出现后，新手最容易在看到三方库复杂尖括号签名时产生畏难情绪，或者遇到泛型报错后顺手让 AI “帮我修一下”，结果 AI 塞进一堆 `as any` 或三层嵌套条件类型。请严守下面两条纪律：

- **推荐这样用 AI（绿灯行为）**：
  - 遇到看不懂的泛型函数签名或报错（如 `TS2339` / `TS2344` / `TS2345`），复制这条苏格拉底追问提示词：
    > “我正在学习 TypeScript（Phase 1 第 8 课：泛型、约束与常用工具类型）。下面这段泛型代码触发了这个报错：`[粘贴完整代码与报错]`。请**不要直接给我完整修改稿**，而是：① 拆开说明在这行调用里，编译器把每个类型参数（如 `T`、`K`）分别推导成了什么具体类型；② 解释是哪一道 `extends` 约束没通过；③ 给我 1 条修复方向提示让我自己改。”
  - 自己写完几份相似的业务接口后，可以让 AI 检查：“我这几个接口里，有没有重复抄写的字段可以用 `Pick`、`Omit`、`Partial` 或 `Record` 统一收口？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 遇到泛型约束报错时，默许 AI 用 `as any`、`as unknown as T`（双重强转）或 `items!` 非空断言强行消红线；
  - ❌ 直接复制粘贴 AI 一口气写出来的、超过 3 层嵌套问号冒号（条件类型）的“玄学类型体操”放进业务代码——自己读不懂的类型代码，上线后报错只会比不写类型更折磨人！

### 下节预告
今天我们在手写 `MyOmit` 时，借用了一个官方工具 `Exclude<keyof T, K>`，并且提到 `Partial` 和 `Readonly` 都是“浅层”的——如果一个配置对象有三层嵌套，怎么把所有层级都变成只读？`Exclude` 和 `ReturnType` 自己底层又是怎么从零写出来的？

下一课 **`L09`：类型体操的底层原理：条件类型、映射类型与 `infer` 实用边界**，我们将一口气拆穿 `Awaited`、`ReturnType`、`DeepReadonly` 的底层秘密，更重要的是：**确立中大型企业的“类型复杂度停手红线”**，让你既能看懂开源框架源码，又绝不掉进炫技坑，并为 P1 报表模块打造清晰可控的类型派生工具！我们下节课见！

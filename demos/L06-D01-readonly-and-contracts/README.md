# 最小化独立 Demo：`L06-D01` — 对象契约、`readonly` 不可变锁与 `exactOptionalPropertyTypes` 实验室

- **关联课程**：[L06 - 函数、对象契约与“不可变数据”思维](../../lessons/phase-01-ts-core/L06-functions-contracts-and-immutability/02-lesson.md)
- **包名**：`@ts-expert/demo-l06-d01-readonly-and-contracts`
- **单一教学目标**：剥离记账业务复杂度，用极简的商品与配置示例演示 `interface` 继承、`readonly` 防原地篡改（编译期浅锁 vs 运行时 `Object.freeze` 浅冻结）以及 `exactOptionalPropertyTypes` 对可选属性的严格保护。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：interface 继承与纯函数不可变更新 ===
原商品价格（分）: 29900
折后新商品价格（分）: 23920
是否为同一个对象引用: false

=== 实验 2：readonly 数组守卫与非破坏性追加 ===
原标签数组: 办公, 外设
追加后新数组: 办公, 外设, 热销

=== 实验 3：exactOptionalPropertyTypes 防护默认配置 ===
合并前默认主题: dark
合并后最终配置: theme=dark, showCurrencySymbol=false

=== 实验 4：readonly 编译期浅锁 vs Object.freeze 运行时浅冻结 ===
仅外层 readonly 的数组仍被 push 改写: A, 意外混入
双层只读原盒保持不变: A
双层只读新盒: A, 安全新增
Object.freeze 是否冻结第一层: true
运行时浅冻结拦住篡改: TypeError - Cannot assign to read only property 'label' of object '#<Object>'
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 4 段递进对照实验——① `interface` + `extends` + 纯函数展开更新；② `readonly string[]` 非破坏性追加；③ `exactOptionalPropertyTypes` 下省略可选键保留默认值；④ 外层 `readonly` 浅锁局限、双层 `readonly` 防护与运行时 `Object.freeze` 拦截。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查（含 `exactOptionalPropertyTypes: true`）。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 在编译期究竟帮你挡住了什么隐患。

### 实验 1：故意在纯函数里原地篡改 `readonly` 属性
1. **改动位置**：打开 `src/index.ts` 第 `14` 行下方（`applyDiscount` 函数体内、`const discountedCents` 上方）
2. **临时修改**：在函数体第一行（新第 `15` 行）新增：
   ```ts
   product.priceCents = 0;
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(15,11): error TS2540: Cannot assign to 'priceCents' because it is a read-only property.
   ```
5. **背后原理**：`ProductPayload` 给 `priceCents` 贴了 `readonly` 封条，编译器立刻禁止原地改写原对象，逼着我们用 `{ ...product, priceCents: discountedCents }` 产出全新副本，彻底消灭“隔山打牛”副作用。
6. **还原代码**：删掉新增的那一行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：故意给严格可选属性显式传入 `undefined`
1. **改动位置**：打开 `src/index.ts` 第 `71–73` 行（`userPatch` 对象定义处）
2. **临时修改**：将 `userPatch` 临时改为：
   ```ts
   const userPatch: DisplayConfigPatch = {
     theme: undefined,
     showCurrencySymbol: false,
   };
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(71,7): error TS2375: Type '{ theme: undefined; showCurrencySymbol: false; }' is not assignable to type 'DisplayConfigPatch' with 'exactOptionalPropertyTypes: true'. Consider adding 'undefined' to the types of the target's properties.
     Types of property 'theme' are incompatible.
       Type 'undefined' is not assignable to type '"light" | "dark"'.
   ```
5. **背后原理**：开启 `exactOptionalPropertyTypes: true` 后，“省略 `theme` 键”与“显式写 `theme: undefined`”不再等价。如果允许后者，`{ ...defaults, ...patch }` 就会把原本好端端的 `theme: "dark"` 覆盖成 `undefined`！
6. **还原代码**：删掉 `theme: undefined,` 一行，再次运行 `typecheck` 确认恢复无报错。

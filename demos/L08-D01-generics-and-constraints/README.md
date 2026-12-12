# 最小化独立 Demo：`L08-D01` — 泛型函数、泛型接口、`extends` 约束与 `keyof` 索引取值

- **关联课程**：[L08 - 泛型不是玄学：从“类型参数”到约束与常用工具类型](../../lessons/phase-01-ts-core/L08-generics-constraints-and-utility-types/02-lesson.md)
- **包名**：`@ts-expert/demo-l08-d01-generics-and-constraints`
- **单一教学目标**：剥离业务噪音，通过 3 组递进极简实验，直观证明泛型如何在复用代码的同时精准保留原始类型，以及 `extends` 约束与 `K extends keyof T` 如何把非法属性访问和键名拼写错误挡在编译期。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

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

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组顺序实验——① `wrapWithUnknown` vs 泛型 `wrapInBox<T>` 与 `DataBox<T>` 对比；② `findById<T extends HasId>` 对书籍与会员两类数据的通用检索与精确返回；③ `getProperty<T, K extends keyof T>` 的索引访问类型 `T[K]` 零拼错取值。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 编译器在泛型背后究竟为你守住了哪些边界。

### 实验 1：删掉 `extends HasId` 泛型约束
1. **改动位置**：打开 `src/index.ts` 第 `63` 行
2. **临时修改**：将 `function findById<T extends HasId>(` 改为 `function findById<T>(`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(58,11): error TS6196: 'HasId' is declared but never used.
   src/index.ts(67,36): error TS2339: Property 'id' does not exist on type 'T'.
   ```
5. **背后原理**：核心错误在第 `67` 行的 `TS2339`（第 `58` 行的 `TS6196` 只是因为暂时没用到 `HasId` 触发的闲置提示）。去掉 `extends HasId` 后，类型参数 `T` 可以代表任何类型（比如数字 `42` 或布尔值 `true`），编译器无法保证 `item` 一定拥有 `.id` 属性，因此提前红灯拒绝。
6. **还原代码**：改回 `function findById<T extends HasId>(`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：给 `getProperty` 传入拼错的键名
1. **改动位置**：打开 `src/index.ts` 第 `113` 行
2. **临时修改**：将 `const pickedTitle = getProperty(sampleBook, "title");` 改为 `const pickedTitle = getProperty(sampleBook, "titl");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l08-d01-generics-and-constraints run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(113,45): error TS2345: Argument of type '"titl"' is not assignable to parameter of type 'keyof BookItem'.
   src/index.ts(116,53): error TS2339: Property 'toUpperCase' does not exist on type 'string | number'.
     Property 'toUpperCase' does not exist on type 'number'.
   ```
5. **背后原理**：`keyof BookItem` 会自动提取 `BookItem` 全部属性名形成字面量联合 `"id" | "title" | "priceCents"`。传入 `"titl"` 立即触发第 `113` 行的 `TS2345`；由于键名无效，返回值也随之退化成所有字段值的联合 `string | number`，连锁触发第 `116` 行的 `TS2339`。
6. **还原代码**：把 `"titl"` 改回 `"title"`，再次运行 `typecheck` 确认恢复无报错。

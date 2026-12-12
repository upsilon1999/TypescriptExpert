# 最小化独立 Demo：`L06-D02` — 数组无副作用流水线（`filter`/`map`/`reduce`/`find`/`toSorted`）实验室

- **关联课程**：[L06 - 函数、对象契约与“不可变数据”思维](../../lessons/phase-01-ts-core/L06-functions-contracts-and-immutability/02-lesson.md)
- **包名**：`@ts-expert/demo-l06-d02-array-pipeline-immutability`
- **单一教学目标**：剥离记账业务细节，用 4 条极简商品数据直观演示 `filter`/`map`/`reduce`/`find` 声明式流水线，并正反对比原地 `.sort()` 篡改原数组与现代 ES2023（JavaScript 2023 官方标准）`.toSorted()` 无副作用排序。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：filter + map + reduce 声明式三段流水线 ===
原清单条数（保持不变）: 4
有货商品条数: 3
展示标签: TypeScript 手册(¥68.00) | 静音鼠标(¥129.00) | 笔记本支架(¥85.00)
有货商品总价: ¥282.00

=== 实验 2：find 精准查找与 undefined 安全收窄 ===
查询 ITEM-02: 找到商品：静音鼠标（¥129.00）
查询 ITEM-99: 未找到编号为 ITEM-99 的商品

=== 实验 3：原地 .sort() 污染原数组 vs ES2023 .toSorted() 安全排序 ===
调用 .sort() 后的原数组（已遭原地篡改！）: 10, 20, 30
badSorted 与原数组是否指向同一块内存: true
调用 .toSorted() 后的原数组（完好无损）: 30, 10, 20
safeSorted 新排序结果: 10, 20, 30
safeSorted 与原数组是否指向同一块内存: false
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 段对照实验——① `filter` → `map` → `reduce` 三段声明式无副作用流水线；② `find` 查找与 `undefined` 显式判空收窄；③ 原地 `.sort()` 污染原数组反例 vs `readonly` 数组 + `.toSorted()` 安全排序正解。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查（`lib: ["ES2023"]` 原生支持 `.toSorted()`）。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 `readonly` 数组与严格空值检查的保护边界。

### 实验 1：故意在 `readonly` 数组上误用原地 `.sort()`
1. **改动位置**：打开 `src/index.ts` 第 `54` 行
2. **临时修改**：将 `const safeSorted = readonlyRanks.toSorted((a, b) => a - b);` 改为：
   ```ts
   const safeSorted = readonlyRanks.sort((a, b) => a - b);
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(54,34): error TS2339: Property 'sort' does not exist on type 'readonly number[]'.
   src/index.ts(54,40): error TS7006: Parameter 'a' implicitly has an 'any' type.
   src/index.ts(54,43): error TS7006: Parameter 'b' implicitly has an 'any' type.
   ```
5. **背后原理**：`readonly number[]` 移除了所有会原地破坏数组的方法（如 `.push()`、`.pop()`、`.splice()`、`.sort()`、`.reverse()`），所以 `tsc` 第一时间报 `TS2339`（且因 `.sort` 方法不存在，回调参数 `a`/`b` 失去类型上下文而连带报 `TS7006`），逼着我们改用非破坏性的 `.toSorted()`！
6. **还原代码**：改回 `.toSorted((a, b) => a - b)`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：故意跳过 `find` 返回值的 `undefined` 判空直接读属性
1. **改动位置**：打开 `src/index.ts` 第 `35–38` 行（`describeItemById` 函数内的注释与 `if` 判空块）
2. **临时修改**：暂时删掉第 `35–38` 行（注释及整个 `if (found === undefined) { ... }` 分支），让函数暂时变成：
   ```ts
   function describeItemById(items: readonly OrderItem[], targetId: string): string {
     const found = items.find((item) => item.id === targetId);
     return `找到商品：${found.title}（¥${(found.priceCents / 100).toFixed(2)}）`;
   }
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(35,18): error TS18048: 'found' is possibly 'undefined'.
   src/index.ts(35,35): error TS18048: 'found' is possibly 'undefined'.
   ```
5. **背后原理**：数组 `.find()` 找不到目标时必然返回 `undefined`，因此它的返回类型天然是 `OrderItem | undefined`。如果不先用 `if (found === undefined)` 收窄就直接读 `found.title`，运行时查 `ITEM-99` 会立刻触发 `TypeError` 崩溃！
6. **还原代码**：恢复 `if (found === undefined)` 判空分支，再次运行 `typecheck` 确认恢复无报错。

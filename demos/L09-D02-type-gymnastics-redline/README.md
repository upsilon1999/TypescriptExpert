# 最小化独立 Demo：`L09-D02` — `企业工程红线：过度类型体操反例 vs 清晰扁平派生`

- **关联课程**：[L09 - `类型体操的底层原理：条件类型、映射类型与 infer 实用边界`](../../lessons/phase-01-ts-core/L09-conditional-mapped-and-infer-boundaries/02-lesson.md)
- **包名**：`@ts-expert/demo-l09-d02-type-gymnastics-redline`
- **单一教学目标**：用同一份销售指标读取需求，正反对照“过度嵌套类型体操”与“清晰可控的扁平语义派生”，亲眼验证两者在代码可读性与编译报错友好度上的巨大差距。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：反例（过度嵌套类型体操）能运行，但阅读与报错成本极高 ===
过度体操版读取营收(分): 128500
模板字面量重映射调用: 42 单

=== 实验 2：正例（清晰可控的扁平派生）报错直观、同事 5 秒读懂 ===
总营收（分）: 128500
订单笔数: 42

=== 实验 3：企业级类型复杂度停手红线 ===
- 红线 1：条件类型嵌套超过 2 层，立刻拆出命名中间类型或改写为显式 interface
- 红线 2：故意传错参数后，若 tsc 报错吐出 never 或超过 3 行匿名展开，必须重构
- 红线 3：涉及外部 JSON 或动态业务数值校验，交由 Zod 运行时守卫（L10），别用类型硬拗
```

---

## 3. 代码结构说明

- `src/index.ts`：共 94 行，分为 3 段——实验 1 展示反例（嵌套条件参数函数 + 模板字面量键重映射对象）；实验 2 展示正例（1 层扁平 `KeysOfValueType<T, V>` + 显式命名 `SalesNumericKey`）；实验 3 总结企业级 3 条停手红线。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过给“反例”与“正例”传入完全相同的错误字段 `"region"`，亲眼对比哪种报错能让团队 3 秒定位问题！

### 实验 1：给“过度体操版”传入非数字字段 `"region"`
1. **改动位置**：打开 `src/index.ts` 第 `43` 行
2. **临时修改**：将 `const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "revenueCents");` 改为 `const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "region");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(43,66): error TS2345: Argument of type '"region"' is not assignable to parameter of type 'never'.
   ```
5. **背后原理**：反例把嵌套条件类型硬塞在第二个参数位置，传错字段后参数类型直接塌缩成令人一头雾水的 `'never'`，完全没有告诉调用方究竟可以传哪几个合法字段，IDE 自动补全也随之失效。
6. **还原代码**：将 `"region"` 改回 `"revenueCents"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：给“清晰扁平正例版”同样传入非数字字段 `"region"`
1. **改动位置**：打开 `src/index.ts` 第 `75` 行
2. **临时修改**：将 `const cleanRevenue = readCleanMetric(snapshot, "revenueCents");` 改为 `const cleanRevenue = readCleanMetric(snapshot, "region");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(75,48): error TS2345: Argument of type '"region"' is not assignable to parameter of type 'SalesNumericKey'.
   ```
5. **背后原理**：正例先用 1 层 `KeysOfValueType<SalesSnapshot, number>` 派生出语义清晰的具名联合类型 `SalesNumericKey`，报错直接点出它期待的是 `SalesNumericKey`（悬停即可看到精确白名单 `"revenueCents" | "orderCount" | "refundCents"`），团队新人 3 秒就能修好。
6. **还原代码**：将 `"region"` 改回 `"revenueCents"`，再次运行 `typecheck` 确认恢复无报错。

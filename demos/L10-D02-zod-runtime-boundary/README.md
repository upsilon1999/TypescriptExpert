# 最小化独立 Demo：`L10-D02` — Zod 运行时边界守卫与 `z.infer` 单一真相源

- **关联课程**：[L10 - 异步编程与运行时边界：Promise、`async/await` 与 Zod 校验](../../lessons/phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)
- **包名**：`@ts-expert/demo-l10-d02-zod-runtime-boundary`
- **单一教学目标**：剥离磁盘和网络噪音，亲眼验证 `JSON.parse()` 配合 `as` 断言如何在编译期零报错的前提下放行脏数据并把金额算炸，再用 Zod Schema、`safeParse()` 与 `z.infer<typeof Schema>` 建立坚不可摧的运行时安检门。

---

## 1. 如何运行

若你是首次运行本课 Demo，请先在仓库根目录执行一次 `pnpm install` 安装依赖 `zod`，然后执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面一致的结果（注：样本 B 中 `JSON.parse` 抛出的英文语法细节措辞可能随 Node.js 小版本略有差异，但必然在 `JSON_SYNTAX` 阶段被精准拦截）：

```text
=== 实验 1（反面警钟）：JSON.parse + as 断言放行脏数据 ===
  编译期 tsc 检查：0 报错（as 强转骗过了编译器）
  运行时 1000 + amountCents 竟然算成："10003850"（真实类型：string）
  非法分类也被静默放行：category = unknown_tag

=== 实验 2（正道防线）：Zod safeParse 拦截三类外部样本 ===
  [样本 A（合法 JSON）] 校验放行 -> ORD-01 | 分类=food | 金额=3850分 | 含运费合计=4850分
  [样本 B（缺右括号的损坏 JSON）] 在 JSON_SYNTAX 阶段拦截：
    - JSON 文本语法损坏：Expected ',' or '}' after property value in JSON at position 36 (line 1 column 37)
  [样本 C（空编号 + 负金额 + 非法分类）] 在 ZOD_SCHEMA 阶段拦截：
    - id -> 订单编号不能为空
    - amountCents -> 金额必须大于 0
    - category -> 分类必须是 food / study / transport 之一

=== 实验 3（单一真相源）：z.infer 驱动下游静态类型 ===
  下游纯函数安全消费：ORD-99 | 分类=study | 金额=1200分 | 含运费合计=2200分
```

---

## 3. 代码结构说明

- `src/index.ts`（115 行）：包含 3 组对照实验：
  1. 反面警钟：`JSON.parse(tamperedJson) as UnsafeOrderItem` 在编译期 0 报错，但运行时把 `1000 + "3850"` 拼成了字符串 `"10003850"`；
  2. 正道防线：用 `OrderItemSchema` + `safeParse()` 依次拦截语法损坏 JSON 与多字段违规脏 JSON；
  3. 单一真相源：用 `type OrderItem = z.infer<typeof OrderItemSchema>` 直接派生下游函数入参类型。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过同时演练一次“编译期改错”与一次“运行时改错”，彻底分清 Zod 与 TypeScript 如何分工合作。

### 实验 1（编译期联动）：在 Zod Schema 新增必填字段，观察 `z.infer` 自动拦停下游代码
1. **改动位置**：打开 `src/index.ts` 第 `35–38` 行（`OrderItemSchema` 的 `category` 字段下方）
2. **临时修改**：在 `OrderItemSchema` 中新增一行必填字段：
   ```ts
     currency: z.enum(["CNY", "USD"]),
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(111,7): error TS2741: Property 'currency' is missing in type '{ id: string; amountCents: number; category: "study"; }' but required in type '{ id: string; amountCents: number; category: "food" | "study" | "transport"; currency: "CNY" | "USD"; }'.
   ```
5. **背后原理**：因为 `OrderItem` 是由 `z.infer<typeof OrderItemSchema>` 自动推导出来的，只改了一处运行时校验蓝图，所有依赖 `OrderItem` 的 TypeScript 静态代码就会同步收到编译器提醒，彻底消灭“校验规则和类型接口两张皮脱节”。
6. **还原代码**：删掉刚才新增的 `currency` 行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2（运行时防线）：篡改外部 JSON 字符串里的金额为小数，观察 TS 放行而 Zod 精准拦停
1. **改动位置**：打开 `src/index.ts` 第 `85` 行
2. **临时修改**：将 `const validSampleJson = '{"id": "ORD-01", "amountCents": 3850, "category": "food"}';` 中的 `3850` 改为小数 `38.5`
3. **执行命令**：依次运行 `typecheck` 与 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck
   pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run start
   ```
4. **预期观察到的输出关键词**：
   - `typecheck` 依然 **0 报错通过**（因为修改藏在字符串内部，编译期根本看不见）；
   - `start` 输出中样本 A 立刻被 Zod 在运行时拦截：
   ```text
     [样本 A（合法 JSON）] 在 ZOD_SCHEMA 阶段拦截：
       - amountCents -> 金额必须为整数“分”，不能带小数
   ```
5. **背后原理**：外部 JSON 文本在编译期只是一段普通 `string`，TS 静态类型不可能透视字符串里的业务数据；必须依靠 Zod 在运行时入口执行 `.int()` 规则检查，才能把小数金额挡在核心计算逻辑之外。
6. **还原代码**：把 `38.5` 改回 `3850`，再次运行 `start` 确认样本 A 恢复校验放行。

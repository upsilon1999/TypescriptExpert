# 最小化独立 Demo：`L05-D01` — 类型即集合：字面量、联合与交叉实验室

- **关联课程**：[L05 - 类型是值的集合：基础类型、字面量类型、联合与交叉](../../lessons/phase-01-ts-core/L05-types-as-sets-unions-intersections/02-lesson.md)
- **包名**：`@ts-expert/demo-l05-d01-sets-literals-unions`
- **单一教学目标**：剥离业务项目噪音，用“类型 = 合法值的集合”一条主线，集中演示 `const` 字面量推导 vs `let` 自动拓宽、字面量联合（`|`）防拼错、联合类型先收窄再用，以及对象交叉（`&`）字段叠加 vs 原始值交叉为空集 `never`。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===
const 字面量传入通过：alipay -> 支付宝
显式标注的 let 变量安全切换：card -> 银行卡（未标注的 flexibleMethod 当前值："alipay"，类型已拓宽为宽泛 string）

=== 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===
本次结账方式：alipay（支付宝）

=== 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===
优惠券码：VIP2026
立减金额：¥15.00

=== 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===
工单 [TK-001] "修复登录按钮样式" | 创建人：小李 | 日期：2026-12-12
string & number 交叉结果是空集 never，空集数组只能保持 0 个元素，当前长度：0
```

---

## 3. 代码结构说明

- `src/index.ts`：单文件分 4 组递进实验，分别验证 `const`/`let` 推导差异、字面量联合白名单、联合类型 `typeof` 收窄、对象交叉 `&` 与空集 `never`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 的集合检查究竟在保护什么。

### 实验 1：故意拼错字面量联合值，体验精确白名单拦截（`TS2820`）
1. **改动位置**：打开 `src/index.ts` 第 `33` 行
2. **临时修改**：将 `const payMethod: PaymentMethod = "alipay";` 改为 `const payMethod: PaymentMethod = "aliPay";` 并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(33,7): error TS2820: Type '"aliPay"' is not assignable to type 'PaymentMethod'. Did you mean '"alipay"'?
   ```
5. **背后原理**：如果类型只是宽泛的 `string`，`"aliPay"` 这种大小写拼错会悄无声息溜进线上导致支付分支失效；字面量联合把合法集合锁死为 3 个精确值，连大小写打错都能当场拦截并贴心提示拼写建议。
6. **还原代码**：改回 `"alipay"` 并保存，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：交叉类型对象漏填一边字段，体验“两套约束同时生效”（`TS2322`）
1. **改动位置**：打开 `src/index.ts` 第 `76` 行
2. **临时修改**：将 `createdBy: "小李",` 临时注释为 `// createdBy: "小李",` 并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(73,7): error TS2322: Type '{ ticketId: string; title: string; createdAt: string; }' is not assignable to type 'AuditedTicket'.
     Property 'createdBy' is missing in type '{ ticketId: string; title: string; createdAt: string; }' but required in type 'AuditInfo'.
   ```
5. **背后原理**：`AuditedTicket = TicketCore & AuditInfo` 在集合论里表示“同时属于 `TicketCore` 和 `AuditInfo` 的对象交集”，因此缺少 `AuditInfo` 中的任意一个必填属性都会立刻被编译器拒之门外。
6. **还原代码**：取消第 `76` 行注释并保存，再次运行 `typecheck` 确认恢复无报错。

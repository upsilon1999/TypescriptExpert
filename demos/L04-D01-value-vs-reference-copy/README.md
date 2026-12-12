# 最小化独立 Demo：`L04-D01` — 值类型、引用类型、“隔山打牛”与深浅拷贝实验室

- **关联课程**：[L04 - 数据在内存里长什么样？值类型、引用类型与作用域心智](../../lessons/phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)
- **包名**：`@ts-expert/demo-l04-d01-value-vs-reference-copy`
- **单一教学目标**：剥离一切业务噪音，用 4 组递进对照实验眼见为实地验证“原始值手抄拷贝 vs 对象引用共享钥匙”、“`const` 锁钥匙不锁柜内属性”、“对象 `===` 比地址不比长相”以及“浅拷贝 `{ ...obj }` 嵌套污染 vs `structuredClone()` 彻底深拷贝”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck

# 2. 运行本 Demo 查看 4 组内存对比实验输出
pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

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

---

## 3. 代码结构说明

- `src/index.ts`：单文件共 101 行，依次包含 4 组独立对照实验：
  - 第 `1–13` 行：定义 `SimpleProfile` 与带嵌套对象/数组的 `MemberAccount` 类型蓝图；
  - 第 `15–27` 行（实验 1）：原始值手抄赋值互不干扰，以及 `null` 与 `undefined` 区分；
  - 第 `29–42` 行（实验 2）：对象引用共享导致的“隔山打牛”、`const` 改属性合法性，以及 `===` 引用比较；
  - 第 `44–63` 行（实验 3）：函数传入原始值 vs 传入对象引用并原地修改带来的副作用对照；
  - 第 `65–101` 行（实验 4）：`{ ...nestedAccount }` 浅拷贝嵌套翻车 vs `structuredClone(safeAccount)` 深拷贝彻底隔离。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察编译报错或运行时逻辑翻车，才能彻底把内存引用模型刻进肌肉记忆。

### 实验 1：亲手撞破 `const` 红线（区分“换钥匙”与“改柜内物品”）
1. **改动位置**：打开 `src/index.ts`，找到第 `35` 行 `profileB.city = "北京";` 的下方
2. **临时修改**：在第 `36` 行新增一行尝试给 `const` 变量重新绑定新对象：
   ```ts
   profileA = { name: "王五", city: "广州" };
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(36,1): error TS2588: Cannot assign to 'profileA' because it is a constant.
   ```
5. **背后原理**：第 `35` 行通过 `const` 变量的钥匙去改柜子里面的 `.city` 属性完全合法，但第 `36` 行试图把焊死在 `profileA` 手腕上的钥匙换成另一把新钥匙，立刻触发编译期报错 `TS2588`。
6. **还原代码**：删掉刚才新增的第 `36` 行并保存，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：把深拷贝退化成浅拷贝，亲眼复现嵌套“隔山打牛”
1. **改动位置**：打开 `src/index.ts` 第 `92` 行
2. **临时修改**：将
   ```ts
   const deepCopy: MemberAccount = structuredClone(safeAccount);
   ```
   临时改为浅拷贝：
   ```ts
   const deepCopy: MemberAccount = { ...safeAccount };
   ```
3. **执行命令**：先运行 `typecheck`，再运行 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run typecheck
   pnpm --filter @ts-expert/demo-l04-d01-value-vs-reference-copy run start
   ```
4. **预期观察到的现象**：`tsc --noEmit` 居然零报错放行，但终端末尾 `[深拷贝测试]` 的输出瞬间翻车：
   ```text
   [深拷贝测试]
     原对象 name = "小丽"（安全未变）
     原对象 address.city = "深圳"（内层对象安全隔离！）
     原对象 tags = [VIP, 新标签]（内层数组安全隔离！）
     deepCopy.address === safeAccount.address ? true
   ```
5. **背后原理**：类型上 `{ ...safeAccount }` 和 `structuredClone(safeAccount)` 都符合 `MemberAccount`，所以编译器不会报错；但运行时浅拷贝只复制了第一层属性，内层 `address` 对象和 `tags` 数组依然共用旧钥匙，修改副本就会污染原对象。
6. **还原代码**：把第 `92` 行改回 `const deepCopy: MemberAccount = structuredClone(safeAccount);` 并保存，重新运行 `start` 确认 `safeAccount.address.city` 恢复 `"上海"` 且 `deepCopy.address === safeAccount.address` 恢复 `false`。

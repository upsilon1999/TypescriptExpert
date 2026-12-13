# 最小化独立 Demo：`L09-D01` — `条件类型、映射类型修饰符与 infer 拆箱实验室`

- **关联课程**：[L09 - `类型体操的底层原理：条件类型、映射类型与 infer 实用边界`](../../lessons/phase-01-ts-core/L09-conditional-mapped-and-infer-boundaries/02-lesson.md)
- **包名**：`@ts-expert/demo-l09-d01-conditional-mapped-and-infer`
- **单一教学目标**：剥离一切业务噪音，用 3 组极简实验亲手拆解分布式条件类型（`MyExclude`/`MyExtract` 与 `[T]` 关分发）、映射类型修饰符与递归 `DeepReadonly`、以及 `infer` 拆箱（`MyReturnType`/`ElementOf`/`MyAwaited`）的底层机制。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：条件类型与分布式分发（MyExclude 与 [T] 关分发） ===
MyExclude 保留紧急级别: warn | error
MyExtract 提取交集级别: info
裸类型参数分发结果示例: yes | 元组封箱整体判断: no

=== 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly ===
服务名: ledger-worker | 最大重试: 3
主节点地址: https://api.example.local/v1
放行函数正常调用: [告警] 磁盘使用率达到 90%

=== 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited） ===
MyReturnType 提取会话: sess_9f2a (3600s)
ElementOf 提取数组元素类型: https://api.example.local/v1
MyAwaited 单层/双层拆箱: 单层 Promise 已拆箱为 string | 超时毫秒: 3000
```

---

## 3. 代码结构说明

- `src/index.ts`：共 117 行，分为 3 段独立实验——实验 1 手写 `MyExclude`/`MyExtract` 并对比裸类型参数分发与 `[T]` 关分发；实验 2 演示 `-readonly`/`-?` 修饰符与递归 `DeepReadonly<T>`（含函数放行）；实验 3 用 `infer` 手写 `MyReturnType`、`ElementOf` 与递归 `MyAwaited`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 编译期究竟在保护什么。

### 实验 1：去掉 `[T]` 元组包裹，亲眼看“分布式条件类型”触发
1. **改动位置**：打开 `src/index.ts` 第 `20` 行
2. **临时修改**：将 `type IsStrictString<T> = [T] extends [string] ? "yes" : "no";` 改为 `type IsStrictString<T> = T extends string ? "yes" : "no";`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(24,3): error TS2322: Type '"yes" | "no"' is not assignable to type '"no"'.
     Type '"yes"' is not assignable to type '"no"'.
   ```
5. **背后原理**：去掉方括号后，`T` 变成了裸类型参数，TS 会把 `string | number` 拆开成 `string` 和 `number` 分别送入条件分支，产出联合类型 `"yes" | "no"`，因此无法安全返回给要求严格 `"no"` 的位置；加上 `[T] extends [string]` 后才会关闭分发、做整体判断。
6. **还原代码**：改回 `[T] extends [string]`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：尝试篡改 `DeepReadonly<AppConfig>` 的深层属性与数组元素
1. **改动位置**：打开 `src/index.ts`，在第 `79` 行 `};` 紧下方临时新增两行赋值代码
2. **临时修改**：新增：
   ```ts
   lockedConfig.retry.maxAttempts = 99;
   lockedConfig.endpoints[0] = "https://evil.local";
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(80,20): error TS2540: Cannot assign to 'maxAttempts' because it is a read-only property.
   src/index.ts(81,1): error TS2542: Index signature in type 'readonly string[]' only permits reading.
   ```
5. **背后原理**：内置 `Readonly<T>` 只锁最外层，内层对象 `retry` 和数组 `endpoints` 依然会被改坏；而递归版 `DeepReadonly<T>` 会一路向内层逐级贴上 `readonly` 封条，同时在第 `56` 行优先放行函数类型，确保 `lockedConfig.onAlert(...)` 依旧可正常调用。
6. **还原代码**：删掉临时新增的两行代码，再次运行 `typecheck` 确认恢复无报错。

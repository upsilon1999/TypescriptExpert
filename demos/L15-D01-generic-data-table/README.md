# 最小化独立 Demo：`L15-D01` — 强类型泛型表格组件 `DataTable<T>`

- **关联课程**：[L15 - 企业级组件架构：泛型组件、组合模式与 Context 边界](../../lessons/phase-02-modern-frontend/L15-enterprise-component-architecture/02-lesson.md)
- **包名**：`@ts-expert/demo-l15-d01-generic-data-table`
- **单一教学目标**：剥离样式、路由与状态管理，仅用 1 份零 `any` 的泛型组件 `DataTable<T>` 与列定义契约 `ColumnDef<T>` 同时安全渲染习惯清单与员工花名册两种不同数据结构，并验证编译期跨列错配拦截。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：同一份 DataTable<T> 渲染“习惯清单”（TS 自动推导 T = HabitRow） ===
表头 -> | 习惯名称 | 连续坚持 | 今日状态 |
第 1 行 -> | 晨跑 30 分钟 | 14 天 | [已打卡] |
第 2 行 -> | TS 实战精读 | 9 天 | [待打卡] |

=== 实验 2：零改动复用同一份 DataTable<T> 渲染“员工花名册”（TS 自动推导 T = EmployeeRow） ===
表头 -> | 工号 | 姓名 | 部门与职级 |
第 1 行 -> | E-101 | 林晓 | 平台架构部 (P7) |
第 2 行 -> | E-102 | 陈默 | 研发效能组 (P6) |

=== 实验 3：空数组自动切换为友好空态提示（不渲染残缺空表） ===
空态提示 -> 当前没有可展示的习惯记录
```

---

## 3. 代码结构说明

- `src/index.tsx`：共 3 段核心内容——① 泛型列契约 `ColumnDef<T>` 与泛型组件 `DataTable<T>`（语义化 `<table>`/`<thead>`/`<tbody>`/`<th scope="col">` 与空态分支）；② `HabitRow` 与 `EmployeeRow` 两套异构数据与强类型列配置；③ 基于 `jsdom` + React 19 `createRoot`/`act` 的 3 组确定性渲染验证。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，开启 `jsx: "react-jsx"` 与浏览器 `DOM` 类型库，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 泛型组件究竟如何在编译期锁死数据结构与列渲染的配对关系。

### 实验 1：在 `renderCell` 回调里误读不存在的字段
1. **改动位置**：打开 `src/index.tsx` 第 `71` 行
2. **临时修改**：将
   `{ id: "streak", header: "连续坚持", renderCell: (row) => \`${row.streakDays} 天\` },`
   改为
   `{ id: "streak", header: "连续坚持", renderCell: (row) => \`${row.salary} 天\` },`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(71,63): error TS2339: Property 'salary' does not exist on type 'HabitRow'.
   ```
5. **背后原理**：`habitColumns` 显式标注了 `ColumnDef<HabitRow>[]`，因此 `renderCell` 回调里的 `row` 自动拥有精确的 `HabitRow` 类型，无需 `any` 就能在写错字段名时立刻报警。
6. **还原代码**：改回 `row.streakDays`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：把“员工花名册列配置”错传给“习惯清单数据”
1. **改动位置**：打开 `src/index.tsx` 第 `107` 行
2. **临时修改**：将
   `<DataTable rows={habitRows} columns={habitColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,`
   改为
   `<DataTable rows={habitRows} columns={employeeColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l15-d01-generic-data-table run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(107,14): error TS2322: Type 'readonly HabitRow[]' is not assignable to type 'readonly EmployeeRow[]'.
     Type 'HabitRow' is missing the following properties from type 'EmployeeRow': empNo, name, department, level
   src/index.tsx(107,77): error TS2339: Property 'id' does not exist on type 'EmployeeRow'.
   ```
5. **背后原理**：`DataTableProps<T>` 强约束 `rows`、`columns` 和 `getRowKey` 必须共享同一个类型参数 `T`；当把 `employeeColumns` 错配给 `habitRows` 时，编译器立刻发现三者无法统一到同一类型，把上线后整张表渲染出满屏 `undefined` 的事故彻底拦在编译期。
6. **还原代码**：改回 `columns={habitColumns}`，再次运行 `typecheck` 确认恢复全绿。

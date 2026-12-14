import { JSDOM } from "jsdom";
import { act, type ReactElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

// 在 Node.js 中搭建最小 DOM 环境，确定性检查泛型表格渲染出的真实语义结构
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

// 1. 泛型列定义契约：每一列知道自己如何安全地渲染一行 T 类型数据
interface ColumnDef<T> {
  readonly id: string;
  readonly header: string;
  readonly renderCell: (row: T) => ReactNode;
}
interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly ColumnDef<T>[];
  readonly getRowKey: (row: T) => string;
  readonly emptyText: string;
}

// 2. 强类型泛型组件：用 function DataTable<T> 规避 TSX 箭头函数 <T> 标签歧义，零 any
function DataTable<T>({ rows, columns, getRowKey, emptyText }: DataTableProps<T>): ReactElement {
  if (rows.length === 0) {
    return <p data-empty="true">{emptyText}</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.id} scope="col">{col.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={getRowKey(row)}>
            {columns.map((col) => (
              <td key={col.id}>{col.renderCell(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// 3. 两种截然不同的业务数据结构
interface HabitRow {
  readonly id: string;
  readonly title: string;
  readonly streakDays: number;
  readonly doneToday: boolean;
}
interface EmployeeRow {
  readonly empNo: string;
  readonly name: string;
  readonly department: string;
  readonly level: "P5" | "P6" | "P7";
}

const habitRows: readonly HabitRow[] = [
  { id: "h-1", title: "晨跑 30 分钟", streakDays: 14, doneToday: true },
  { id: "h-2", title: "TS 实战精读", streakDays: 9, doneToday: false },
];
const habitColumns: readonly ColumnDef<HabitRow>[] = [
  { id: "title", header: "习惯名称", renderCell: (row) => row.title },
  { id: "streak", header: "连续坚持", renderCell: (row) => `${row.streakDays} 天` },
  { id: "status", header: "今日状态", renderCell: (row) => (row.doneToday ? "[已打卡]" : "[待打卡]") },
];

const employeeRows: readonly EmployeeRow[] = [
  { empNo: "E-101", name: "林晓", department: "平台架构部", level: "P7" },
  { empNo: "E-102", name: "陈默", department: "研发效能组", level: "P6" },
];
const employeeColumns: readonly ColumnDef<EmployeeRow>[] = [
  { id: "empNo", header: "工号", renderCell: (row) => row.empNo },
  { id: "name", header: "姓名", renderCell: (row) => row.name },
  { id: "dept", header: "部门与职级", renderCell: (row) => `${row.department} (${row.level})` },
];

function renderAndPrint(title: string, element: ReactElement): void {
  console.log(`\n=== ${title} ===`);
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => { root.render(element); });
  const emptyEl = container.querySelector("[data-empty]");
  if (emptyEl !== null) {
    console.log(`空态提示 -> ${emptyEl.textContent}`);
  } else {
    const headers = Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent);
    console.log(`表头 -> | ${headers.join(" | ")} |`);
    const bodyRows = Array.from(container.querySelectorAll("tbody tr"));
    for (const [idx, tr] of bodyRows.entries()) {
      const cells = Array.from(tr.querySelectorAll("td")).map((td) => td.textContent);
      console.log(`第 ${idx + 1} 行 -> | ${cells.join(" | ")} |`);
    }
  }
  act(() => { root.unmount(); });
}

renderAndPrint(
  "实验 1：同一份 DataTable<T> 渲染“习惯清单”（TS 自动推导 T = HabitRow）",
  <DataTable rows={habitRows} columns={habitColumns} getRowKey={(r) => r.id} emptyText="暂无习惯" />,
);
renderAndPrint(
  "实验 2：零改动复用同一份 DataTable<T> 渲染“员工花名册”（TS 自动推导 T = EmployeeRow）",
  <DataTable rows={employeeRows} columns={employeeColumns} getRowKey={(r) => r.empNo} emptyText="暂无员工" />,
);
renderAndPrint(
  "实验 3：空数组自动切换为友好空态提示（不渲染残缺空表）",
  <DataTable rows={[]} columns={habitColumns} getRowKey={(r) => r.id} emptyText="当前没有可展示的习惯记录" />,
);

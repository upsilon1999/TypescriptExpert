import type { ReactElement, ReactNode } from "react";

export type DataTableAlign = "left" | "center" | "right";

export interface DataTableColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly align?: DataTableAlign;
  readonly renderCell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: readonly DataTableColumn<T>[];
  readonly getRowKey: (row: T) => string;
  readonly caption?: string;
  readonly emptyContent?: ReactNode;
  readonly compact?: boolean;
}

const ALIGN_STYLES: Readonly<Record<DataTableAlign, string>> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

/**
 * 强类型泛型数据表格原语：
 * - 任何领域行类型 T 均可通过 columns: DataTableColumn<T>[] 零 any 接入；
 * - 统一语义化 <table>/<thead>/<tbody>/<th scope="col"> 与紧凑密度控制。
 */
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  caption,
  emptyContent,
  compact = false,
}: DataTableProps<T>): ReactElement {
  if (rows.length === 0) {
    return (
      <div data-table-empty="true">
        {emptyContent ?? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            暂无数据
          </p>
        )}
      </div>
    );
  }

  const cellPadding = compact ? "px-3 py-2" : "px-4 py-3.5";

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        {caption !== undefined && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`${cellPadding} text-xs font-semibold text-slate-600 ${ALIGN_STYLES[column.align ?? "left"]}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => {
            const rowKey = getRowKey(row);
            return (
              <tr
                key={rowKey}
                data-row-key={rowKey}
                className="transition hover:bg-slate-50/70"
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={`${cellPadding} align-middle text-slate-700 ${ALIGN_STYLES[column.align ?? "left"]}`}
                  >
                    {column.renderCell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

import type { ChangeEvent, ReactElement } from "react";

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SelectProps<T extends string> {
  readonly id: string;
  readonly label: string;
  readonly value: T;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (nextValue: T) => void;
  readonly className?: string;
}

/**
 * 强类型泛型下拉选择原语：
 * - 通过 <T extends string> 保留精确字面量联合类型（如 "comfortable" | "compact"）；
 * - 变更时通过 options.find 做运行时白名单比对，零 `as T` 类型断言裸奔。
 */
export function Select<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  className = "",
}: SelectProps<T>): ReactElement {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const matched = options.find(
      (option) => option.value === event.target.value,
    );
    if (matched !== undefined) {
      onChange(matched.value);
    }
  };

  return (
    <div className={`inline-flex items-center gap-2 ${className}`.trim()}>
      <label
        htmlFor={id}
        className="shrink-0 text-xs font-medium text-slate-600"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={handleChange}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

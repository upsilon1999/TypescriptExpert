import type { ReactNode } from "react";
import { Card } from "./ui/Card";

export type SummaryAccent = "indigo" | "emerald" | "amber" | "slate";

export interface SummaryCardProps {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly accent?: SummaryAccent;
  readonly compact?: boolean;
  readonly footer?: ReactNode;
}

const ACCENT_STYLES: Readonly<Record<SummaryAccent, string>> = {
  indigo: "border-t-indigo-500 text-indigo-700",
  emerald: "border-t-emerald-500 text-emerald-700",
  amber: "border-t-amber-500 text-amber-700",
  slate: "border-t-slate-400 text-slate-800",
};

export function SummaryCard({
  label,
  value,
  hint,
  accent = "slate",
  compact = false,
  footer,
}: SummaryCardProps) {
  return (
    <Card
      as="article"
      padding={compact ? "compact" : "comfortable"}
      className={`border-t-4 ${ACCENT_STYLES[accent]}`}
    >
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p
        className={`mt-2 font-bold tracking-tight ${compact ? "text-2xl" : "text-3xl"}`}
      >
        {value}
      </p>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
      {footer !== undefined && (
        <div className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">
          {footer}
        </div>
      )}
    </Card>
  );
}

export type SummaryAccent = "indigo" | "emerald" | "amber" | "slate";

export interface SummaryCardProps {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly accent?: SummaryAccent;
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
}: SummaryCardProps) {
  return (
    <article
      className={`rounded-xl border border-slate-200 border-t-4 bg-white p-5 shadow-xs ${ACCENT_STYLES[accent]}`}
    >
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </article>
  );
}

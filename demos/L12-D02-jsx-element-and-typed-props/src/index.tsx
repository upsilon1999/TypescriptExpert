import type { ReactNode } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

// 实验 1：掀开 JSX 盖子 —— JSX 语法糖编译后就是普通 JS 对象（ReactElement）
type BadgeTone = "ok" | "pending" | "paused";

interface StatusBadgeProps {
  readonly label: string;
  readonly tone: BadgeTone;
}

function StatusBadge({ label, tone }: StatusBadgeProps) {
  return <span data-tone={tone}>[{label}]</span>;
}

const elementFromJsx = <StatusBadge label="今日已打卡" tone="ok" />;
const elementFromCall = jsx(StatusBadge, { label: "今日已打卡", tone: "ok" });
const nativeSpanElement = <span className="pill">连续 7 天</span>;

function inspectElement(el: { readonly type: unknown; readonly key: string | null; readonly props: unknown }) {
  const tag = "$$typeof" in el ? String(el.$$typeof) : "unknown";
  const typeLabel = typeof el.type === "function" ? el.type.name : String(el.type);
  return { $$typeof: tag, type: typeLabel, key: el.key, props: el.props };
}

console.log("=== 实验 1：掀开 JSX 盖子 —— JSX 语法糖 vs 手写 jsx() 产出的 ReactElement ===");
console.log("  [JSX 写法产出对象]", inspectElement(elementFromJsx));
console.log("  [手写 jsx() 产出对象]", inspectElement(elementFromCall));
console.log(`  两者 type 指向同一个函数：${elementFromJsx.type === elementFromCall.type}`);
console.log(
  `  两者 props 内容完全一致：${JSON.stringify(elementFromJsx.props) === JSON.stringify(elementFromCall.props)}`,
);
console.log("  [原生标签 <span> 产出的 ReactElement]", {
  type: nativeSpanElement.type,
  props: nativeSpanElement.props,
});

// 实验 2：Props 强类型契约 + children 插槽 + 条件渲染 + 列表唯一 key
type HabitStatus = "active" | "completed" | "paused";

interface HabitItem {
  readonly id: string;
  readonly title: string;
  readonly streakDays: number;
  readonly targetPerWeek: number;
  readonly status: HabitStatus;
}

interface HabitSectionProps {
  readonly heading: string;
  readonly children: ReactNode;
}

function HabitSection({ heading, children }: HabitSectionProps) {
  return (
    <section>
      <h2>{heading}</h2>
      <div>{children}</div>
    </section>
  );
}

interface HabitCardProps {
  readonly habit: HabitItem;
  readonly showStreak?: boolean;
}

const STATUS_BADGE_MAP: Readonly<Record<HabitStatus, StatusBadgeProps>> = {
  completed: { label: "今日已完成", tone: "ok" },
  active: { label: "进行中", tone: "pending" },
  paused: { label: "已暂停", tone: "paused" },
};

function HabitCard({ habit, showStreak = true }: HabitCardProps) {
  const badge = STATUS_BADGE_MAP[habit.status];

  return (
    <article data-habit-id={habit.id}>
      <h3>{habit.title}</h3>
      <StatusBadge label={badge.label} tone={badge.tone} />
      <p>
        每周目标：{habit.targetPerWeek} 天 |{" "}
        {showStreak && habit.streakDays > 0
          ? `连续打卡 ${habit.streakDays} 天`
          : "今日重新出发"}
      </p>
    </article>
  );
}

const sampleHabits: readonly HabitItem[] = [
  { id: "hb-run", title: "晨跑 30 分钟", streakDays: 12, targetPerWeek: 5, status: "completed" },
  { id: "hb-ts", title: "TypeScript 实战练习", streakDays: 6, targetPerWeek: 6, status: "active" },
  { id: "hb-read", title: "睡前技术阅读", streakDays: 0, targetPerWeek: 4, status: "paused" },
];

console.log("\n=== 实验 2：Props 强类型契约 + children 插槽 + 唯一 key 列表渲染 ===");
const renderedHtml = renderToStaticMarkup(
  <HabitSection heading="本周追踪列表">
    {sampleHabits.map((item) => (
      <HabitCard key={item.id} habit={item} />
    ))}
  </HabitSection>,
);
console.log(renderedHtml);

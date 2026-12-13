import { renderToStaticMarkup } from "react-dom/server";

interface HabitTask {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
}

// 实验 1：命令式手动维护 3 处内存 DOM 节点（展示“漏同步 1 处”导致的状态撕裂）
class ImperativeBoardView {
  private readonly tasks: Array<{ id: string; title: string; done: boolean }>;
  private listText = "";
  private counterText = "";
  private badgeText = "";

  constructor(initialTasks: readonly HabitTask[]) {
    this.tasks = initialTasks.map((item) => ({ ...item }));
    this.syncAllNodes();
  }

  private syncAllNodes(): void {
    const doneCount = this.tasks.filter((item) => item.done).length;
    this.listText = this.tasks
      .map((item) => `${item.done ? "[✓]" : "[ ]"} ${item.title}`)
      .join(" | ");
    this.counterText = `已完成 ${doneCount}/${this.tasks.length}`;
    this.badgeText =
      doneCount === this.tasks.length ? "今日全部达成！" : "今日待冲刺";
  }

  // 模拟打卡后手动逐个更新页面节点
  markDone(taskId: string): void {
    const target = this.tasks.find((item) => item.id === taskId);
    if (target === undefined) return;
    target.done = true;

    // 记得更新了“列表”和“统计数字”两处 DOM 节点……
    const doneCount = this.tasks.filter((item) => item.done).length;
    this.listText = this.tasks
      .map((item) => `${item.done ? "[✓]" : "[ ]"} ${item.title}`)
      .join(" | ");
    this.counterText = `已完成 ${doneCount}/${this.tasks.length}`;
    // 经典翻车：漏写了对 this.badgeText 的同步更新！
  }

  printScreen(stage: string): void {
    console.log(`  [${stage}]`);
    console.log(`    列表区   : ${this.listText}`);
    console.log(`    计数区   : ${this.counterText}`);
    console.log(`    顶部徽章 : ${this.badgeText}`);
  }
}

// 实验 2：声明式 React 函数组件 —— UI = f(state)
interface HabitBoardProps {
  readonly boardTitle: string;
  readonly tasks: readonly HabitTask[];
}

function HabitBoard(props: HabitBoardProps) {
  const { boardTitle, tasks } = props;
  const doneCount = tasks.filter((item) => item.done).length;
  const allDone = tasks.length > 0 && doneCount === tasks.length;
  const badgeText = allDone ? "今日全部达成！" : "今日待冲刺";

  return (
    <section>
      <h2>{boardTitle}</h2>
      <p>
        已完成 {doneCount}/{tasks.length} | 顶部徽章：{badgeText}
      </p>
      <ul>
        {tasks.map((item) => (
          <li key={item.id}>
            {item.done ? "[✓]" : "[ ]"} {item.title}
          </li>
        ))}
      </ul>
    </section>
  );
}

// 运行三组对照实验
const snapshotBefore: readonly HabitTask[] = [
  { id: "h-1", title: "晨跑 30 分钟", done: true },
  { id: "h-2", title: "学习 TypeScript 45 分钟", done: false },
];
const snapshotAfter: readonly HabitTask[] = snapshotBefore.map((item) =>
  item.id === "h-2" ? { ...item, done: true } : item,
);

console.log("=== 实验 1：命令式手动操作 DOM（漏同步 1 处导致界面撕裂）===");
const imperativeView = new ImperativeBoardView(snapshotBefore);
imperativeView.printScreen("初始画面");
imperativeView.markDone("h-2");
imperativeView.printScreen("打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）");

console.log("\n=== 实验 2：声明式 React UI = f(state)（单一快照，3 处自动一致）===");
console.log("  [状态快照 1]");
console.log(" ", renderToStaticMarkup(<HabitBoard boardTitle="今日习惯清单" tasks={snapshotBefore} />));
console.log("  [状态快照 2（仅替换数据快照，无需手找任何 DOM 节点）]");
console.log(" ", renderToStaticMarkup(<HabitBoard boardTitle="今日习惯清单" tasks={snapshotAfter} />));

console.log("\n=== 实验 3：手拼 HTML 字符串（XSS 风险）vs React JSX 自动转义 ===");
const maliciousTitle = '<script>alert("xss")</script> 每日阅读';
const rawHtmlString = `<li>${maliciousTitle}</li>`;
const safeJsxHtml = renderToStaticMarkup(<li>{maliciousTitle}</li>);
console.log(`  手拼 HTML 字符串（危险原样注入）: ${rawHtmlString}`);
console.log(`  React JSX 输出（自动安全转义） : ${safeJsxHtml}`);

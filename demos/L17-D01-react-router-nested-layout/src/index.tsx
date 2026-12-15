import { JSDOM } from "jsdom";
import { act, useEffect, type ReactElement } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "HTMLElement", dom.window.HTMLElement);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const { MemoryRouter, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams } =
  await import("react-router");

const HABITS = [
  { id: "h-1", title: "晨跑 30 分钟", streakDays: 12 },
  { id: "h-2", title: "精读 TS 文档", streakDays: 5 },
] as const;

let layoutMountCount = 0;

function AppLayout(): ReactElement {
  const { pathname } = useLocation();
  useEffect(() => {
    layoutMountCount += 1;
  }, []);
  const navCls = ({ isActive }: { readonly isActive: boolean }): string => (isActive ? "active" : "idle");

  return (
    <div>
      <header>
        <span data-path>{pathname}</span>
        <nav>
          <NavLink to="/" end data-link="home" className={navCls}>今日看板</NavLink>
          <NavLink to="/habits/h-1" data-link="h1" className={navCls}>晨跑详情</NavLink>
          <NavLink to="/habits/h-999" data-link="missing" className={navCls}>无效详情</NavLink>
          <NavLink to="/unknown-page" data-link="404" className={navCls}>未知路径</NavLink>
        </nav>
      </header>
      <main data-outlet>
        <Outlet />
      </main>
    </div>
  );
}

function BoardPage(): ReactElement {
  return <section>看板列表（共 {HABITS.length} 项）：{HABITS.map((h) => h.title).join(" / ")}</section>;
}
function HabitDetailPage(): ReactElement {
  const { habitId } = useParams<{ habitId: string }>();
  const navigate = useNavigate();
  const habit = habitId === undefined ? undefined : HABITS.find((item) => item.id === habitId);

  if (habit === undefined) {
    return (
      <section>
        未找到编号为 {habitId ?? "(空)"} 的习惯 |{" "}
        <button type="button" data-back onClick={() => void navigate("/")}>返回看板</button>
      </section>
    );
  }
  return <section>习惯详情：{habit.title}（已连续 {habit.streakDays} 天）</section>;
}
function NotFoundPage(): ReactElement {
  const navigate = useNavigate();
  return (
    <section>
      404 页面走丢了 | <button type="button" data-back onClick={() => void navigate("/")}>回到首页</button>
    </section>
  );
}

const found = dom.window.document.getElementById("root");
if (found === null) throw new Error("未找到 #root 容器");
const rootEl: HTMLElement = found;
const root = createRoot(rootEl);

function printSnapshot(title: string): void {
  const activeLinks = Array.from(rootEl.querySelectorAll("a.active")).map((el) => el.textContent);
  console.log(`\n=== ${title} ===`);
  console.log(`当前路径: ${rootEl.querySelector("[data-path]")?.textContent ?? ""}`);
  console.log(`高亮导航: ${activeLinks.length > 0 ? activeLinks.join(", ") : "(无)"}`);
  console.log(`Layout 累计挂载次数: ${layoutMountCount}`);
  console.log(`子路由内容 (<Outlet />): ${rootEl.querySelector("[data-outlet]")?.textContent ?? "(空)"}`);
}

function clickLink(selector: string): void {
  const target = rootEl.querySelector<HTMLElement>(selector);
  if (target === null) throw new Error(`未找到元素: ${selector}`);
  act(() => {
    target.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  });
}

act(() => {
  root.render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<BoardPage />} />
          <Route path="habits/:habitId" element={<HabitDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
});

printSnapshot("实验 1：初始命中根路由 /（共享 Layout 首次挂载）");
clickLink('[data-link="h1"]');
printSnapshot("实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活）");
clickLink('[data-link="missing"]');
printSnapshot("实验 3：访问不存在的 /habits/h-999（动态参数空态兜底）");
clickLink('[data-link="404"]');
printSnapshot("实验 4：访问未知路径 /unknown-page（通配路由 * 404 兜底）");
clickLink("[data-back]");
printSnapshot("实验 5：点击编程式导航 useNavigate('/') 返回首页");

act(() => root.unmount());
dom.window.close();

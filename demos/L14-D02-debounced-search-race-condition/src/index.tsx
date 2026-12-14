import { JSDOM } from "jsdom";
import { act, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

interface SearchDoc { readonly id: string; readonly title: string; }
interface TrackedRequest {
  readonly id: number;
  readonly keyword: string;
  aborted: boolean;
  readonly finish: (docs: readonly SearchDoc[]) => void;
}

// 确定性可控异步搜索模拟器：可人为控制任意请求先到或后到，100% 稳定复现网络竞态
function createControlledSearchApi() {
  const requests: TrackedRequest[] = [];
  const waiters: Array<() => void> = [];
  const search = (keyword: string, signal?: AbortSignal): Promise<readonly SearchDoc[]> =>
    new Promise((resolve) => {
      const entry: TrackedRequest = { id: requests.length + 1, keyword, aborted: false, finish: resolve };
      signal?.addEventListener("abort", () => { entry.aborted = true; }, { once: true });
      requests.push(entry);
      waiters.splice(0).forEach((wake) => wake());
    });
  const waitForRequestCount = async (target: number): Promise<void> => {
    while (requests.length < target) {
      await new Promise<void>((wake) => waiters.push(wake));
    }
  };
  return { search, requests, waitForRequestCount };
}
type SearchApi = ReturnType<typeof createControlledSearchApi>;

// 反例：无防抖、无清理取消，旧请求迟到直接把新搜索结果覆盖
function NaiveSearch({ query, api }: { readonly query: string; readonly api: SearchApi }) {
  const [docs, setDocs] = useState<readonly SearchDoc[]>([]);
  useEffect(() => {
    void api.search(query).then((list) => setDocs(list));
  }, [query, api]);
  return <p data-out="true">当前关键词={query} | 展示结果={docs.map((d) => d.title).join(", ") || "（加载中）"}</p>;
}

// 正例：强类型泛型自定义 Hook（防抖消噪 + AbortController + cancelled 双保险拦截过期响应）
function useDebouncedSearch<T>(
  query: string,
  fetcher: (keyword: string, signal: AbortSignal) => Promise<readonly T[]>,
  delayMs: number,
): readonly T[] {
  const [items, setItems] = useState<readonly T[]>([]);
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timerId = setTimeout(() => {
      void fetcher(trimmed, controller.signal).then((nextItems) => {
        if (!cancelled) setItems(nextItems);
      });
    }, delayMs);
    return () => {
      clearTimeout(timerId);
      cancelled = true;
      controller.abort();
    };
  }, [query, fetcher, delayMs]);
  return items;
}

function SafeDebouncedSearch({ query, api }: { readonly query: string; readonly api: SearchApi }) {
  const docs = useDebouncedSearch<SearchDoc>(query, api.search, 25);
  return <p data-out="true">当前关键词={query} | 展示结果={docs.map((d) => d.title).join(", ") || "（等待防抖/加载）"}</p>;
}

async function runExperiments(): Promise<void> {
  console.log("=== 实验 1：无清理取消的 useEffect 遭遇“先发后到”竞态覆盖惨案 ===");
  const api1 = createControlledSearchApi();
  const c1 = document.createElement("div");
  const r1 = createRoot(c1);
  act(() => { r1.render(<NaiveSearch query="r" api={api1} />); });
  act(() => { r1.render(<NaiveSearch query="react" api={api1} />); });
  await act(async () => { api1.requests[1]?.finish([{ id: "2", title: "React 19 核心教程" }]); });
  console.log(`1. 快请求 #2("react") 先到达 -> ${c1.textContent}`);
  await act(async () => { api1.requests[0]?.finish([{ id: "1", title: "Rust 入门（过期旧结果）" }]); });
  console.log(`2. 慢请求 #1("r") 迟到覆盖！ -> ${c1.textContent}`);
  act(() => { r1.unmount(); });

  console.log("\n=== 实验 2：自定义 Hook useDebouncedSearch<T>（防抖消噪 + 竞态取消） ===");
  const api2 = createControlledSearchApi();
  const c2 = document.createElement("div");
  const r2 = createRoot(c2);
  act(() => { r2.render(<SafeDebouncedSearch query="r" api={api2} />); });
  act(() => { r2.render(<SafeDebouncedSearch query="re" api={api2} />); });
  act(() => { r2.render(<SafeDebouncedSearch query="react" api={api2} />); });
  await api2.waitForRequestCount(1);
  console.log(`1. 连打 r -> re -> react，防抖后仅发请求数=${api2.requests.length}（关键词="${api2.requests[0]?.keyword}"）`);

  act(() => { r2.render(<SafeDebouncedSearch query="ts" api={api2} />); });
  await api2.waitForRequestCount(2);
  const abortedCount = api2.requests.filter((req) => req.aborted).length;
  console.log(`2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=${abortedCount}（请求#1 aborted=${String(api2.requests[0]?.aborted)}）`);

  await act(async () => { api2.requests[1]?.finish([{ id: "3", title: "TypeScript 严格模式" }]); });
  console.log(`3. 新请求 #2("ts") 到达 -> ${c2.textContent}`);
  await act(async () => { api2.requests[0]?.finish([{ id: "4", title: "React 旧版（应被拦截）" }]); });
  console.log(`4. 已取消旧请求 #1 强行迟到 -> ${c2.textContent}`);
  act(() => { r2.unmount(); });
}

await runExperiments();

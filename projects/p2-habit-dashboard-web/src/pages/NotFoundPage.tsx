import { Link } from "react-router";
import { Card } from "../components/ui/Card";

export function NotFoundPage() {
  return (
    <section aria-label="页面未找到" data-page="not-found">
      <Card tone="dashed" className="mx-auto max-w-lg p-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          404 · Not Found
        </p>
        <h2 className="mt-2 text-xl font-bold text-slate-900">
          哎呀，这个路由地址走丢了
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          你访问的路径没有匹配到任何习惯视图，可以一键回到今日看板继续追踪。
        </p>
        <div className="mt-6">
          <Link
            to="/"
            data-action="back-home"
            className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            返回今日看板
          </Link>
        </div>
      </Card>
    </section>
  );
}

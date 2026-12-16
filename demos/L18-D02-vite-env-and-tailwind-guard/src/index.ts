import { z } from "zod";

// 实验 1：Vite 前端环境变量安全边界（VITE_ 白名单 + Zod 启动校验）
const CLIENT_ENV_SCHEMA = z.object({
  VITE_APP_TITLE: z.string().trim().min(1, "VITE_APP_TITLE 不能为空"),
  VITE_API_BASE_URL: z
    .string()
    .url("VITE_API_BASE_URL 必须是合法的 http/https 地址")
    .refine((raw) => {
      const protocol = new URL(raw).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "VITE_API_BASE_URL 必须是合法的 http/https 地址"),
  VITE_DEFAULT_DELAY_MS: z
    .string()
    .optional()
    .transform((raw) => (raw === undefined || raw.trim() === "" ? 80 : Number(raw)))
    .refine(
      (num) => Number.isInteger(num) && num >= 0 && num <= 5000,
      "VITE_DEFAULT_DELAY_MS 必须是 0~5000 的整数毫秒",
    ),
});

type ClientEnv = z.infer<typeof CLIENT_ENV_SCHEMA>;
type EnvParseResult =
  | { readonly ok: true; readonly env: ClientEnv; readonly strippedKeys: readonly string[] }
  | { readonly ok: false; readonly errors: readonly string[]; readonly strippedKeys: readonly string[] };

function parseViteClientEnv(rawEnv: Readonly<Record<string, unknown>>): EnvParseResult {
  const publicEntries: Record<string, unknown> = {};
  const strippedKeys: string[] = [];

  for (const [key, value] of Object.entries(rawEnv)) {
    if (key.startsWith("VITE_")) {
      publicEntries[key] = value;
    } else {
      strippedKeys.push(key);
    }
  }

  const parsed = CLIENT_ENV_SCHEMA.safeParse(publicEntries);
  if (!parsed.success) {
    const errors = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`,
    );
    return { ok: false, errors, strippedKeys };
  }
  return { ok: true, env: parsed.data, strippedKeys };
}

console.log("=== 实验 1：Vite 环境变量安全边界与 Zod 启动校验 ===");
const validResult = parseViteClientEnv({
  VITE_APP_TITLE: "HabitFlow 习惯追踪面板",
  VITE_API_BASE_URL: "https://api.habitflow.example/v1",
  VITE_DEFAULT_DELAY_MS: "120",
  DATABASE_URL: "postgres://admin:secret@db.internal:5432/prod",
  JWT_SECRET: "super-secret-server-key",
});
console.log("合法配置解析结果:", JSON.stringify(validResult));

const brokenResult = parseViteClientEnv({
  VITE_APP_TITLE: "   ",
  VITE_API_BASE_URL: "javascript:alert(1)",
  VITE_DEFAULT_DELAY_MS: "-50",
});
console.log("非法配置启动拦截:", JSON.stringify(brokenResult));

// 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 静态映射
type BadgeTone = "success" | "warning" | "neutral";

const BADGE_TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
  success: "bg-emerald-500 text-white",
  warning: "bg-amber-500 text-white",
  neutral: "bg-slate-200 text-slate-800",
};

const EXPECTED_BG_CLASSES = ["bg-emerald-500", "bg-amber-500", "bg-slate-200"] as const;

function scanStaticCssTokens(sourceCode: string, expected: readonly string[]): readonly string[] {
  return expected.filter((token) => sourceCode.includes(token));
}

const dynamicBadSource = 'const cls = `bg-${tone}-500 text-white`;';
const staticGoodSource = Object.values(BADGE_TONE_CLASSES).join(" ");

console.log("\n=== 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 查表 ===");
console.log(
  "反例（动态拼串源码）可被 Tailwind 扫描生成的背景类:",
  JSON.stringify(scanStaticCssTokens(dynamicBadSource, EXPECTED_BG_CLASSES)),
);
console.log(
  "正例（Record 静态表）可被 Tailwind 扫描生成的背景类:",
  JSON.stringify(scanStaticCssTokens(staticGoodSource, EXPECTED_BG_CLASSES)),
);

// 实验 3：生产打包分包与首屏体积预算体检（Bundle Budget）
interface ChunkMetric {
  readonly name: string;
  readonly gzipKb: number;
  readonly isInitial: boolean;
}

const INITIAL_BUDGET_KB = 180;

function auditInitialBudget(label: string, chunks: readonly ChunkMetric[]): void {
  const initialKb = chunks.filter((c) => c.isInitial).reduce((sum, c) => sum + c.gzipKb, 0);
  const lazyKb = chunks.filter((c) => !c.isInitial).reduce((sum, c) => sum + c.gzipKb, 0);
  const status = initialKb <= INITIAL_BUDGET_KB ? "PASS" : "OVER_BUDGET";
  console.log(
    `${label} -> 首屏加载=${initialKb}KB (预算<=${INITIAL_BUDGET_KB}KB) | 懒加载=${lazyKb}KB | 判定=${status}`,
  );
}

console.log("\n=== 实验 3：生产打包分包与首屏体积预算体检 ===");
auditInitialBudget("未拆包单主包", [{ name: "index.js", gzipKb: 235, isInitial: true }]);
auditInitialBudget("manualChunks + React.lazy 拆包", [
  { name: "react-vendor.js", gzipKb: 62, isInitial: true },
  { name: "data-vendor.js", gzipKb: 48, isInitial: true },
  { name: "index.js", gzipKb: 24, isInitial: true },
  { name: "InsightsPage.js (lazy)", gzipKb: 18, isInitial: false },
]);

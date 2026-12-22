import { fileURLToPath } from "node:url";

export type ReviewFindingCode =
  | "DEFECT_1_TYPE_ESCAPE_HATCH"
  | "DEFECT_2_CROSS_TENANT_IDOR"
  | "DEFECT_3_NON_ATOMIC_TOCTOU"
  | "DEFECT_4_SQL_STRING_INJECTION"
  | "DEFECT_5_SWALLOWED_ERROR_AND_WEAK_TEST";

export interface ReviewFinding {
  readonly code: ReviewFindingCode;
  readonly severity: "critical" | "high";
  readonly detail: string;
}

export interface ParameterizedSql {
  readonly sql: string;
  readonly params: readonly (string | number)[];
}

// 靶场样本 A：模拟“表面能跑、暗藏 5 处隐蔽缺陷的 AI 生成全栈 PR”文本
export const BUGGY_AI_PR_DIFF = [
  "export function parseRequest(raw: string) {",
  "  return JSON.parse(raw) as unknown as { tenantSlug: string; amount: number };",
  "}",
  "export function getTaskById(db: Map<string, { tenantSlug: string }>, id: string) {",
  "  return db.get(id); // 漏掉 tenantSlug 归属校验",
  "}",
  "export function buildSearchSql(keyword: string) {",
  "  return `SELECT * FROM tasks WHERE title LIKE '%${keyword}%'`;",
  "}",
  "export async function syncWebhook(fn: () => Promise<void>) {",
  "  try { await fn(); } catch {}",
  "}",
  "it.skip('should reject cross-tenant access', () => { expect(true).toBe(true); });",
].join("\n");

// 靶场样本 B：经人工深度对抗 Review 修复后的生产级 PR 文本
export const FIXED_PRODUCTION_PR_DIFF = [
  "export function parseRequest(raw: string) {",
  "  return RequestSchema.parse(JSON.parse(raw));",
  "}",
  "export function getTaskById(db: Map<string, { tenantSlug: string }>, actorTenant: string, id: string) {",
  "  const row = db.get(id);",
  "  return row && row.tenantSlug === actorTenant ? row : undefined;",
  "}",
  "export function buildSearchSql(tenantSlug: string, keyword: string) {",
  "  return { sql: 'SELECT id, title FROM tasks WHERE tenant_slug = $1 AND title ILIKE $2', params: [tenantSlug, `%${keyword}%`] };",
  "}",
  "export async function syncWebhook(fn: () => Promise<void>, onError: (err: unknown) => void) {",
  "  try { await fn(); } catch (err) { onError(err); throw err; }",
  "}",
  "it('should reject cross-tenant access', () => { expect(actual.status).toBe(404); });",
].join("\n");

// 动态靶场 1（正反对比）：安全参数化 SQL 构造器，彻底阻断 SQL 注入
export function buildSafeTaskQuery(tenantSlug: string, keyword: string): ParameterizedSql {
  return {
    sql: "SELECT id, title FROM tasks WHERE tenant_slug = $1 AND title ILIKE $2",
    params: [tenantSlug, `%${keyword}%`],
  };
}

// 动态靶场 2（正反对比）：并发扣减配额 —— 非原子 TOCTOU 超卖 vs 原子版本 CAS 防超卖
export async function simulateConcurrentQuotaSpend(mode: "buggy-toctou" | "fixed-cas"): Promise<{
  readonly initialQuota: number;
  readonly succeeded: number;
  readonly finalQuota: number;
}> {
  let quota = 1;
  let version = 1;
  const attempt = async (): Promise<boolean> => {
    if (mode === "buggy-toctou") {
      // ❌ AI 常见写法：先读再 await 异步 I/O 再扣减，高并发下 3 个请求同时看到 quota === 1
      if (quota < 1) return false;
      await Promise.resolve();
      quota -= 1;
      return true;
    }
    // ✅ 人工修复：读取快照版本，更新瞬间做原子 CAS 校验
    const seenQuota = quota;
    const seenVersion = version;
    if (seenQuota < 1) return false;
    await Promise.resolve();
    if (version !== seenVersion || quota < 1) return false;
    quota -= 1;
    version += 1;
    return true;
  };
  const results = await Promise.all([attempt(), attempt(), attempt()]);
  return {
    initialQuota: 1,
    succeeded: results.filter(Boolean).length,
    finalQuota: quota,
  };
}

// 自动化 AI PR 安全审查门禁（静态 + 动态双检）
export async function reviewAiPullRequest(
  prDiffText: string,
  concurrencyMode: "buggy-toctou" | "fixed-cas",
): Promise<readonly ReviewFinding[]> {
  const findings: ReviewFinding[] = [];

  if (/\bas\s+unknown\s+as\b|\bas\s+any\b|@ts-ignore/.test(prDiffText)) {
    findings.push({
      code: "DEFECT_1_TYPE_ESCAPE_HATCH",
      severity: "high",
      detail: "检测到类型逃生舱（as unknown as / 强转 any / 忽略编译注解），绕过编译器与运行时边界校验",
    });
  }
  if (/db\.get\(id\)/.test(prDiffText) && !/tenantSlug\s*===\s*actorTenant/.test(prDiffText)) {
    findings.push({
      code: "DEFECT_2_CROSS_TENANT_IDOR",
      severity: "critical",
      detail: "按 ID 查库未校验 tenantSlug 归属，存在跨租户 IDOR 越权数据泄露风险",
    });
  }
  const quotaRun = await simulateConcurrentQuotaSpend(concurrencyMode);
  if (quotaRun.finalQuota < 0 || quotaRun.succeeded > quotaRun.initialQuota) {
    findings.push({
      code: "DEFECT_3_NON_ATOMIC_TOCTOU",
      severity: "critical",
      detail: `高并发扣减出现 TOCTOU 超卖：初始配额 ${quotaRun.initialQuota}，实际成功 ${quotaRun.succeeded} 次，余额跌至 ${quotaRun.finalQuota}`,
    });
  }
  if (/`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{/.test(prDiffText)) {
    findings.push({
      code: "DEFECT_4_SQL_STRING_INJECTION",
      severity: "critical",
      detail: "检测到模板字符串直接拼接 SQL（${...}），存在 SQL 注入漏洞，必须改用参数化占位符 $1/$2",
    });
  }
  if (/catch\s*\{\s*\}|it\.skip\(|expect\(true\)\.toBe\(true\)/.test(prDiffText)) {
    findings.push({
      code: "DEFECT_5_SWALLOWED_ERROR_AND_WEAK_TEST",
      severity: "high",
      detail: "检测到空 catch {} 静默吞异常或 it.skip / 永真断言，属于高危质量门禁放水",
    });
  }

  return findings;
}

async function main(): Promise<void> {
  const buggyFindings = await reviewAiPullRequest(BUGGY_AI_PR_DIFF, "buggy-toctou");
  console.log("=== 实验 1：审查“含 5 处隐蔽缺陷的 AI PR”靶场（静态扫描 + 动态攻防） ===");
  for (const item of buggyFindings) {
    console.log(`- [${item.severity.toUpperCase()}] ${item.code}: ${item.detail}`);
  }
  console.log(`审查裁决: BLOCKED（共拦截 ${buggyFindings.length}/5 处高危缺陷）`);

  const fixedFindings = await reviewAiPullRequest(FIXED_PRODUCTION_PR_DIFF, "fixed-cas");
  const safeQuery = buildSafeTaskQuery("acme-eng", "支付' OR '1'='1");
  console.log("\n=== 实验 2：复审“人工深度 Review 修复后 PR” ===");
  console.log(`参数化 SQL 占位符校验: ${safeQuery.sql} | params=${JSON.stringify(safeQuery.params)}`);
  console.log(`审查裁决: ${fixedFindings.length === 0 ? "APPROVED（0 处高危漏洞，允许合入）" : "BLOCKED"}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  void main();
}

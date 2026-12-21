export type E2eAntiPatternRule =
  | "NO_HARDCODED_WAIT_FOR_TIMEOUT"
  | "NO_FRAGILE_CSS_OR_XPATH_SELECTOR"
  | "NO_FORCE_CLICK_BYPASS"
  | "MUST_CONTAIN_ASSERTION";

export interface E2eAuditFinding {
  readonly rule: E2eAntiPatternRule;
  readonly line: number;
  readonly snippet: string;
  readonly reason: string;
}

const FRAGILE_SELECTOR_PATTERN =
  /\.locator\(\s*["'`](?:\/\/|xpath=|[^"'`]*:nth-child\(|[^"'`]*\s*>\s*[^"'`]*>)/;

/**
 * 针对 AI 生成或手工编写的 Playwright E2E 测试源码执行静态反模式审计
 */
export function auditPlaywrightTestSource(source: string): readonly E2eAuditFinding[] {
  const findings: E2eAuditFinding[] = [];
  const lines = source.split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line.startsWith("//") || line.startsWith("*")) return;

    if (line.includes("waitForTimeout(")) {
      findings.push({
        rule: "NO_HARDCODED_WAIT_FOR_TIMEOUT",
        line: index + 1,
        snippet: line,
        reason: "严禁使用 waitForTimeout 赌时序，请改用 Auto-Waiting 定位器或 Web-First 断言",
      });
    }

    if (FRAGILE_SELECTOR_PATTERN.test(line)) {
      findings.push({
        rule: "NO_FRAGILE_CSS_OR_XPATH_SELECTOR",
        line: index + 1,
        snippet: line,
        reason: "检测到脆弱的深层 CSS / :nth-child / XPath 选择器，请改用 getByRole / getByLabel / getByTestId",
      });
    }

    if (/\{\s*force\s*:\s*true\s*\}/.test(line)) {
      findings.push({
        rule: "NO_FORCE_CLICK_BYPASS",
        line: index + 1,
        snippet: line,
        reason: "禁止用 { force: true } 绕过 Playwright 可操作性检查，它会掩盖真实按钮被遮挡或禁用的 Bug",
      });
    }
  });

  if (/\b(?:test|setup)\s*\(/.test(source) && !/\bexpect\s*\(/.test(source)) {
    findings.push({
      rule: "MUST_CONTAIN_ASSERTION",
      line: 1,
      snippet: "(file-level)",
      reason: "测试文件包含测试用例但缺少任何 expect(...) 断言，属于只点不验的无效测试",
    });
  }

  return findings;
}

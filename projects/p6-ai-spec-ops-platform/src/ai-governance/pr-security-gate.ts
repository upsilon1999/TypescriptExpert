import fs from "node:fs";
import path from "node:path";

export type PrSecurityViolationCode =
  | "AI_TYPE_ESCAPE_HATCH"
  | "AI_UNVALIDATED_JSON_PARSE"
  | "AI_SILENT_EMPTY_CATCH"
  | "AI_SQL_TEMPLATE_INJECTION"
  | "AI_HARDCODED_SECRET"
  | "AI_SKIPPED_OR_WEAK_TEST"
  | "AI_DYNAMIC_CODE_EXEC"
  | "AI_SENSITIVE_CONSOLE_LOG";

export interface PrSecurityViolation {
  readonly file: string;
  readonly line: number;
  readonly code: PrSecurityViolationCode;
  readonly severity: "critical" | "high";
  readonly message: string;
}

export interface PrSecurityRule {
  readonly code: PrSecurityViolationCode;
  readonly severity: "critical" | "high";
  readonly pattern: RegExp;
  readonly message: string;
}

const AI_PR_SECURITY_RULES: readonly PrSecurityRule[] = [
  {
    code: "AI_TYPE_ESCAPE_HATCH",
    severity: "high",
    pattern: /:\s*an[y]\b|\bas\s+an[y]\b|\bas\s+unknown\s+as\b|@ts-ignore\b/,
    message: "严禁使用类型逃生舱绕过 TypeScript 严格检查，请改用明确接口或 Zod 运行时校验",
  },
  {
    code: "AI_UNVALIDATED_JSON_PARSE",
    severity: "high",
    pattern: /JSON\.parse\([^)]*\)\s+as\s+(?!unknown\b)/,
    message: "禁止对 JSON.parse() 直接使用类型断言强转业务类型，必须先经 Zod Schema.safeParse 校验",
  },
  {
    code: "AI_SILENT_EMPTY_CATCH",
    severity: "high",
    pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/,
    message: "禁止空 catch 块静默吞异常，必须记录结构化错误上下文或显式映射业务错误",
  },
  {
    code: "AI_SQL_TEMPLATE_INJECTION",
    severity: "critical",
    pattern: /`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{/,
    message: "禁止使用模板字符串拼接 SQL，必须改用参数化查询占位符防止 SQL 注入",
  },
  {
    code: "AI_HARDCODED_SECRET",
    severity: "critical",
    pattern: /(?:sk_live_|ghp_|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA )?PRIVATE KEY-----)/,
    message: "检测到疑似硬编码生产密钥或私钥，必须立即轮换凭证并改由环境变量注入",
  },
  {
    code: "AI_SKIPPED_OR_WEAK_TEST",
    severity: "high",
    pattern: /\b(?:it|test|describe)\.skip\(|expect\(true\)\.toBe\(true\)|^\s*continue-on-error:\s*true\b/,
    message: "禁止跳过测试用例、编写永真断言或对 CI 门禁开启 continue-on-error 放水",
  },
  {
    code: "AI_DYNAMIC_CODE_EXEC",
    severity: "critical",
    pattern: /\beval\s*\(|\bnew\s+Function\s*\(/,
    message: "禁止动态执行字符串代码（eval / new Function），防止远程代码执行漏洞",
  },
  {
    code: "AI_SENSITIVE_CONSOLE_LOG",
    severity: "high",
    pattern: /console\.log\([^)]*(?:password|secret|privateKey|authorization)/i,
    message: "禁止向控制台直接打印密码、密钥或鉴权头等敏感信息",
  },
];

export function auditSourceTextForAiPrGate(
  fileName: string,
  sourceText: string,
): readonly PrSecurityViolation[] {
  const violations: PrSecurityViolation[] = [];
  const lines = sourceText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i] ?? "";
    const trimmed = lineText.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) {
      continue;
    }
    for (const rule of AI_PR_SECURITY_RULES) {
      if (rule.pattern.test(lineText)) {
        violations.push({
          file: fileName,
          line: i + 1,
          code: rule.code,
          severity: rule.severity,
          message: rule.message,
        });
      }
    }
  }

  return violations;
}

function collectTsFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

export function auditDirectoryWithAiPrGate(
  rootDir: string,
  excludeRelativePaths: readonly string[] = [],
): readonly PrSecurityViolation[] {
  const excluded = new Set(excludeRelativePaths.map((p) => p.replace(/\\/g, "/")));
  const files = collectTsFiles(rootDir);
  const allViolations: PrSecurityViolation[] = [];

  for (const absPath of files) {
    const relPath = path.relative(rootDir, absPath).replace(/\\/g, "/");
    if (excluded.has(relPath)) {
      continue;
    }
    const content = fs.readFileSync(absPath, "utf8");
    allViolations.push(...auditSourceTextForAiPrGate(relPath, content));
  }

  return allViolations;
}

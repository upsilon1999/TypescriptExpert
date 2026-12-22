import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface AdrAuditFinding {
  readonly file: string;
  readonly ruleId: string;
  readonly message: string;
}

const VALID_STATUS_PATTERN = /\*\*状态（Status）\*\*：`?(Proposed|Accepted|Deprecated|Superseded)`?/;

interface SectionRule {
  readonly ruleId: string;
  readonly pattern: RegExp;
  readonly message: string;
}

const REQUIRED_SECTIONS: readonly SectionRule[] = [
  {
    ruleId: "ADR_MISSING_STATUS",
    pattern: VALID_STATUS_PATTERN,
    message: "缺少合法的状态声明（Proposed / Accepted / Deprecated / Superseded）",
  },
  {
    ruleId: "ADR_MISSING_CONTEXT",
    pattern: /^##\s+\d+\.\s+背景与约束（Context）/m,
    message: "缺少“背景与约束（Context）”章节",
  },
  {
    ruleId: "ADR_MISSING_OPTIONS",
    pattern: /^##\s+\d+\.\s+备选方案（Options Considered）/m,
    message: "缺少“备选方案（Options Considered）”章节",
  },
  {
    ruleId: "ADR_MISSING_DECISION",
    pattern: /^##\s+\d+\.\s+架构决策（Decision）/m,
    message: "缺少“架构决策（Decision）”章节",
  },
  {
    ruleId: "ADR_MISSING_POSITIVE_CONSEQUENCES",
    pattern: /^###\s+正面收益（Positive）/m,
    message: "缺少“正面收益（Positive）”权衡分析",
  },
  {
    ruleId: "ADR_MISSING_NEGATIVE_CONSEQUENCES",
    pattern: /^###\s+负面代价与风险（Negative）/m,
    message: "缺少“负面代价与风险（Negative）”分析，严禁只报喜不报忧",
  },
  {
    ruleId: "ADR_MISSING_REVIEW_TRIGGERS",
    pattern: /^##\s+\d+\.\s+演进与复审触发条件（Review Triggers）/m,
    message: "缺少“演进与复审触发条件（Review Triggers）”章节",
  },
];

// 校验单份 Markdown ADR 文档的结构完整性与至少 2 个备选方案
export function auditAdrMarkdown(file: string, content: string): readonly AdrAuditFinding[] {
  const findings: AdrAuditFinding[] = [];

  for (const rule of REQUIRED_SECTIONS) {
    if (!rule.pattern.test(content)) {
      findings.push({ file, ruleId: rule.ruleId, message: rule.message });
    }
  }

  // 检查“备选方案”章节中至少包含 2 个编号候选方案（1. / 2.）
  const optionsSectionMatch = content.match(
    /^##\s+\d+\.\s+备选方案（Options Considered）([\s\S]*?)(?=^##\s+\d+\.|(?![\s\S]))/m,
  );
  if (optionsSectionMatch) {
    const numberedOptions = optionsSectionMatch[1]?.match(/^\d+\.\s+\S/gm) ?? [];
    if (numberedOptions.length < 2) {
      findings.push({
        file,
        ruleId: "ADR_INSUFFICIENT_OPTIONS",
        message: `备选方案至少需要 2 个候选对比，当前仅发现 ${numberedOptions.length} 个`,
      });
    }
  }

  // 若状态为 Superseded，必须指明替代 ADR 编号
  const statusMatch = content.match(VALID_STATUS_PATTERN);
  if (statusMatch?.[1] === "Superseded" && !/Superseded by ADR-\d+/i.test(content)) {
    findings.push({
      file,
      ruleId: "ADR_SUPERSEDED_WITHOUT_TARGET",
      message: "状态为 Superseded 的 ADR 必须标明替代编号（如 Superseded by ADR-003）",
    });
  }

  return findings;
}

// 扫描整个 docs/adr 目录下的全部 ADR-*.md 文件
export function auditAdrDirectory(adrDirPath: string): {
  readonly scannedFiles: readonly string[];
  readonly findings: readonly AdrAuditFinding[];
} {
  const files = readdirSync(adrDirPath)
    .filter((name) => /^ADR-\d+.*\.md$/i.test(name))
    .sort();

  const findings: AdrAuditFinding[] = [];
  for (const file of files) {
    const content = readFileSync(join(adrDirPath, file), "utf-8");
    findings.push(...auditAdrMarkdown(file, content));
  }

  return { scannedFiles: files, findings };
}

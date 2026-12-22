export type DeliveryViolationCode =
  | "DOCKER_SINGLE_STAGE"
  | "DOCKER_MISSING_NON_ROOT_USER"
  | "DOCKER_COPY_ALL_BEFORE_INSTALL"
  | "DOCKER_SECRET_OR_ENV_LAYER"
  | "DOCKER_MISSING_HEALTHCHECK"
  | "DOCKER_SHELL_FORM_CMD"
  | "COMPOSE_MISSING_HEALTHY_DEPENDS"
  | "COMPOSE_HARDCODED_PASSWORD"
  | "COMPOSE_MISSING_NO_NEW_PRIVILEGES"
  | "CI_MISSING_FROZEN_LOCKFILE"
  | "CI_CONTINUE_ON_ERROR_BYPASS"
  | "CI_MISSING_MINIMAL_PERMISSIONS"
  | "CI_MISSING_CONCURRENCY"
  | "CI_HARDCODED_SECRET"
  | "CI_MISSING_GATE_ORDER";

export interface DeliveryViolation {
  readonly code: DeliveryViolationCode;
  readonly severity: "high" | "critical";
  readonly message: string;
}

export interface DeliveryAuditResult {
  readonly passed: boolean;
  readonly violations: readonly DeliveryViolation[];
}

interface ParsedDockerStage {
  readonly lines: readonly string[];
}

function parseDockerfileStages(content: string): readonly ParsedDockerStage[] {
  // 还原 Dockerfile 反斜杠续行（如多行 HEALTHCHECK / RUN），避免续行被误判为独立指令
  const normalized = content.replace(/\\\r?\n\s*/g, " ");
  const stages: { lines: string[] }[] = [];
  for (const rawLine of normalized.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^FROM\s+/i.test(line)) {
      stages.push({ lines: [line] });
    } else if (stages.length > 0) {
      stages[stages.length - 1]!.lines.push(line);
    }
  }
  return stages;
}

export function auditProductionDockerfile(content: string): DeliveryAuditResult {
  const stages = parseDockerfileStages(content);
  const violations: DeliveryViolation[] = [];
  const finalStage = stages[stages.length - 1];
  const finalLines = finalStage?.lines ?? [];

  if (stages.length < 2) {
    violations.push({
      code: "DOCKER_SINGLE_STAGE",
      severity: "high",
      message: "必须使用多阶段构建（至少 2 个 FROM 阶段），避免把 devDependencies 与构建工具打进生产镜像",
    });
  }

  const userLines = finalLines.filter((line) => /^USER\s+\S+/i.test(line));
  const lastUserLine = userLines[userLines.length - 1];
  const lastUserSpec = lastUserLine ? /^USER\s+(\S+)/i.exec(lastUserLine)?.[1] : undefined;
  const isEffectiveNonRoot =
    lastUserSpec !== undefined && !/^(root|0)(:.*)?$/i.test(lastUserSpec);
  if (!isEffectiveNonRoot) {
    violations.push({
      code: "DOCKER_MISSING_NON_ROOT_USER",
      severity: "critical",
      message: "最终运行阶段最后生效的 USER 必须为非 root/非 0 用户（如 USER node），违反最小权限安全基线",
    });
  }

  for (const stage of stages) {
    const copyAllIdx = stage.lines.findIndex((line) => /^COPY\s+\.\s+\./i.test(line));
    const installIdx = stage.lines.findIndex((line) => /pnpm\s+install/i.test(line));
    if (copyAllIdx !== -1 && installIdx !== -1 && copyAllIdx < installIdx) {
      violations.push({
        code: "DOCKER_COPY_ALL_BEFORE_INSTALL",
        severity: "high",
        message: "在 pnpm install 之前执行了 COPY . .，会导致每次改业务代码都击穿依赖安装层缓存",
      });
      break;
    }
  }

  const hasSecretLayer = stages.some((stage) =>
    stage.lines.some((line) => /^COPY\s+.*\.env\b|^ENV\s+\S*(SECRET|PASSWORD|TOKEN)=/i.test(line)),
  );
  if (hasSecretLayer) {
    violations.push({
      code: "DOCKER_SECRET_OR_ENV_LAYER",
      severity: "critical",
      message: "禁止把 .env 文件或明文密钥写入镜像层（即便后续 RUN rm 也无法抹去下层记录）",
    });
  }

  const hasHealthcheck = finalLines.some((line) => /^HEALTHCHECK\b/i.test(line));
  if (!hasHealthcheck) {
    violations.push({
      code: "DOCKER_MISSING_HEALTHCHECK",
      severity: "high",
      message: "最终运行阶段缺少 HEALTHCHECK 探针，容器编排层无法及时摘除僵死实例",
    });
  }

  const cmdLines = finalLines.filter((line) => /^CMD\b/i.test(line));
  const hasShellFormCmd = cmdLines.some((line) => !/^CMD\s*\[/i.test(line));
  if (cmdLines.length === 0 || hasShellFormCmd) {
    violations.push({
      code: "DOCKER_SHELL_FORM_CMD",
      severity: "high",
      message: "CMD 必须使用 exec JSON 数组形式（如 CMD [\"node\", \"dist/server/start.js\"]），避免 sh -c 吞掉 SIGTERM",
    });
  }

  return { passed: violations.length === 0, violations };
}

export function auditProductionCompose(content: string): DeliveryAuditResult {
  const violations: DeliveryViolation[] = [];

  if (!/condition\s*:\s*service_healthy/i.test(content)) {
    violations.push({
      code: "COMPOSE_MISSING_HEALTHY_DEPENDS",
      severity: "high",
      message: "应用服务依赖数据库/缓存时必须声明 condition: service_healthy，避免启动竞态崩溃",
    });
  }

  // 检测 YAML 键值行中的明文硬编码密码（允许 ${VAR:?...} 环境变量占位符）
  const hardcodedSecretPattern =
    /^\s*(?:-\s*)?(POSTGRES_PASSWORD|REDIS_PASSWORD|DB_PASSWORD)\s*[:=]\s*(?!["']?\$\{)([^\s#]+)/im;
  if (hardcodedSecretPattern.test(content)) {
    violations.push({
      code: "COMPOSE_HARDCODED_PASSWORD",
      severity: "critical",
      message: "docker-compose 生产编排禁止硬编码数据库或缓存密码，必须使用 ${VAR:?...} 外部注入",
    });
  }

  if (!/no-new-privileges\s*:\s*true/i.test(content)) {
    violations.push({
      code: "COMPOSE_MISSING_NO_NEW_PRIVILEGES",
      severity: "high",
      message: "应用容器缺少 security_opt: no-new-privileges:true 安全加固选项",
    });
  }

  return { passed: violations.length === 0, violations };
}

export function auditGithubActionsWorkflow(content: string): DeliveryAuditResult {
  const violations: DeliveryViolation[] = [];

  if (/pnpm\s+install\b(?![^\n]*--frozen-lockfile)/i.test(content)) {
    violations.push({
      code: "CI_MISSING_FROZEN_LOCKFILE",
      severity: "critical",
      message: "CI 中的 pnpm install 必须附带 --frozen-lockfile，防止依赖树悄悄漂移",
    });
  }

  if (/continue-on-error\s*:\s*true/i.test(content)) {
    violations.push({
      code: "CI_CONTINUE_ON_ERROR_BYPASS",
      severity: "critical",
      message: "质量门禁严禁使用 continue-on-error: true 放水绕过失败校验",
    });
  }

  if (/permissions\s*:\s*write-all/i.test(content) || !/^permissions\s*:/m.test(content)) {
    violations.push({
      code: "CI_MISSING_MINIMAL_PERMISSIONS",
      severity: "high",
      message: "GitHub Actions 必须显式声明最小权限 permissions（如 contents: read），禁止 write-all",
    });
  }

  if (!/^concurrency\s*:/m.test(content)) {
    violations.push({
      code: "CI_MISSING_CONCURRENCY",
      severity: "high",
      message: "工作流缺少 concurrency 并发控制组，连续推送可能引发算力浪费或发布覆盖竞态",
    });
  }

  if (/postgres(?:ql)?:\/\/[^:\s]+:[^$\s{]+@/i.test(content)) {
    violations.push({
      code: "CI_HARDCODED_SECRET",
      severity: "critical",
      message: "工作流 YAML 中存在明文数据库连接串密码，必须通过 ${{ secrets.* }} 注入",
    });
  }

  const hasAllGates =
    /lint/i.test(content) &&
    /typecheck/i.test(content) &&
    /\btest\b/i.test(content) &&
    /\bbuild\b/i.test(content) &&
    /migrate/i.test(content);
  if (!hasAllGates) {
    violations.push({
      code: "CI_MISSING_GATE_ORDER",
      severity: "high",
      message: "企业级交付流水线必须完整覆盖 Lint、Typecheck、Test、Build 与 Migrate 门禁环节",
    });
  }

  return { passed: violations.length === 0, violations };
}

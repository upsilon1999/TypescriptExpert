# 最小化独立 Demo：`L40-D01` — Docker 多阶段瘦身与层缓存安全审计实验室

- **关联课程**：[L40 - 容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions](../../lessons/phase-06-quality-ops-and-ai-engineering/L40-docker-multistage-and-ci-cd/02-lesson.md)
- **包名**：`@ts-expert/demo-l40-d01-dockerfile-multistage-audit`
- **单一教学目标**：剥离宿主机 Docker 守护进程与外网拉取波动，用纯 TypeScript 镜像层体积与安全审计引擎，直观对比“单阶段肥胖镜像（1,240 MB）”与“三阶段瘦身镜像（168 MB）”，以及层缓存排序对热构建耗时的决定性影响。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run typecheck

# 2. 运行 Vitest 自动化测试（3 条核心断言）
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 反面教材：单阶段肥胖 Dockerfile ===
阶段数: 1 | 估算体积: 1240 MB | 热构建耗时: 185s | 非 root: false
命中告警 (5): SINGLE_STAGE_BLOAT, MISSING_NON_ROOT_USER, CACHE_BUST_COPY_BEFORE_INSTALL, SECRET_OR_ENV_IN_LAYER, MISSING_HEALTHCHECK

=== [实验 2] 生产规范：三阶段瘦身 Dockerfile ===
阶段数: 3 | 估算体积: 168 MB (瘦身 86.5%) | 热构建耗时: 12s | 非 root: true
命中告警 (0): NONE (通过)

=== [实验 3] 缓存排序破坏对照（COPY . . 提前到 pnpm install 之前） ===
热构建耗时变化: 12s -> 185s | 命中告警: CACHE_BUST_COPY_BEFORE_INSTALL
```

---

## 3. 代码结构说明

- `src/index.ts`：包含单阶段反面教材 `BAD_SINGLE_STAGE_DOCKERFILE`、三阶段生产规范 `GOOD_MULTISTAGE_DOCKERFILE`、多阶段体积与安全缓存审计器 `auditDockerfile()` 及三组对照演示。
- `src/index.test.ts`：3 条 Vitest 自动化断言，锁死体积瘦身（`< 200 MB`）、非 `root` 基线与层缓存顺序。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解生产镜像安全基线与层缓存门禁在保护什么。

### 实验 1：故意删掉运行阶段的 `USER node`
1. **改动位置**：打开 `src/index.ts` 第 `49` 行
2. **临时修改**：删除 `GOOD_MULTISTAGE_DOCKERFILE` 中的 `USER node` 一行
3. **执行命令**：`pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L40-D01: Docker 多阶段瘦身与安全缓存审计 > 三阶段瘦身 Dockerfile 体积小于 200MB、非 root 运行且 0 告警通过
   AssertionError: expected false to be true // Object.is equality
   ```
5. **背后原理**：不显式切换非 `root` 用户时，容器内 Node.js 默认以 UID 0（`root`）运行，一旦应用出现文件写入或命令注入漏洞，攻击者会直接拥有容器最高权限；门禁测试会立刻红灯拦住。
6. **还原代码**：补回 `USER node`，再次运行 `test` 确认恢复全绿。

### 实验 2：故意把 `COPY . .` 提前到 `pnpm install` 之前
1. **改动位置**：打开 `src/index.ts` 第 `35` 行
2. **临时修改**：将 `COPY package.json pnpm-lock.yaml ./` 改为 `COPY . .`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L40-D01: Docker 多阶段瘦身与安全缓存审计 > 三阶段瘦身 Dockerfile 体积小于 200MB、非 root 运行且 0 告警通过
   AssertionError: expected 185 to be 12 // Object.is equality
   ```
5. **背后原理**：Docker 按层顺序复用构建缓存。一旦把频繁变动的源码拷在 `pnpm install` 前面，哪怕只改一行注释也会让后续依赖安装层全部失效，热构建耗时从 `12s` 退化到 `185s`。
6. **还原代码**：改回 `COPY package.json pnpm-lock.yaml ./`，再次运行 `test` 确认恢复全绿。

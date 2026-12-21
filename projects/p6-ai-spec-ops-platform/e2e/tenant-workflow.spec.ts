import { expect, test } from "@playwright/test";

test.describe("P6 多租户工单工作台核心主链路 E2E", () => {
  test("复用 storageState 免登录进入工作台：创建工单并完成接口 201 与 DOM 双重断言", async ({ page }) => {
    await page.goto("/workbench");
    await expect(page.getByRole("heading", { name: "多租户工单工作台" })).toBeVisible();
    await expect(page.getByTestId("actor-badge")).toContainText("alice@acme.dev");

    const title = "上线 Playwright 失败 Trace 归档流水线";
    await page.getByLabel("工单标题").fill(title);

    const createRespPromise = page.waitForResponse(
      (resp) => resp.url().includes("/api/v1/tasks") && resp.request().method() === "POST",
    );
    await page.getByRole("button", { name: "创建工单" }).click();

    const createResp = await createRespPromise;
    expect(createResp.status()).toBe(201);
    const created = (await createResp.json()) as { id: string; status: string };
    expect(created.status).toBe("todo");

    const newRow = page.getByTestId(`task-row-${created.id}`);
    await expect(newRow).toContainText(title);
    await expect(newRow).toContainText("状态: todo");
  });

  test("工单从 todo 流转到 in_progress：点击行内语义按钮并校验接口 200 与状态变更", async ({ page }) => {
    await page.goto("/workbench");
    const targetRow = page.getByTestId("task-row-TF-1001");
    await expect(targetRow).toContainText("状态: todo");

    const transitionRespPromise = page.waitForResponse(
      (resp) =>
        resp.url().includes("/api/v1/tasks/TF-1001/transition") &&
        resp.request().method() === "POST",
    );
    await targetRow.getByRole("button", { name: "开始处理" }).click();

    const transitionResp = await transitionRespPromise;
    expect(transitionResp.status()).toBe(200);
    await expect(targetRow).toContainText("状态: in_progress");
    await expect(page.getByRole("alert")).toContainText("已开始处理 TF-1001");
  });

  test("安全红线：acme-eng 成员越权写入或流转 beta-labs 工单必须被 403 / 404 严格拦截", async ({ page }) => {
    const crossCreate = await page.request.post("/api/v1/tasks", {
      data: { title: "跨租户恶意工单", tenantSlug: "beta-labs" },
    });
    expect(crossCreate.status()).toBe(403);

    const crossTransition = await page.request.post("/api/v1/tasks/TF-2001/transition", {
      data: { action: "start" },
    });
    expect(crossTransition.status()).toBe(404);
  });

  test("只读 viewer 成员在独立上下文登录后创建工单被 403 拦截并展示错误提示", async ({ browser }) => {
    const viewerContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const viewerPage = await viewerContext.newPage();
    try {
      await viewerPage.goto("/login");
      await viewerPage.getByLabel("工作邮箱").fill("viewer@acme.dev");
      await viewerPage.getByLabel("登录密码").fill("viewer-password-123");
      await viewerPage.getByRole("button", { name: "登录工作台" }).click();
      await expect(viewerPage).toHaveURL(/\/workbench$/);

      await viewerPage.getByLabel("工单标题").fill("只读成员越权建单");
      const respPromise = viewerPage.waitForResponse(
        (resp) => resp.url().includes("/api/v1/tasks") && resp.request().method() === "POST",
      );
      await viewerPage.getByRole("button", { name: "创建工单" }).click();

      const resp = await respPromise;
      expect(resp.status()).toBe(403);
      await expect(viewerPage.getByRole("alert")).toContainText("只读成员无权创建工单");
    } finally {
      await viewerContext.close();
    }
  });
});

test.describe("未登录访客重定向守卫", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("未携带登录态访问 /workbench 自动重定向至 /login", async ({ page }) => {
    await page.goto("/workbench");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "P6 企业交付工作台登录" })).toBeVisible();
  });
});

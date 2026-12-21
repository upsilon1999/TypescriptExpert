import fs from "node:fs";
import path from "node:path";
import { expect, test as setup } from "@playwright/test";
import { ACME_AUTH_FILE } from "../playwright.config.js";

setup("为 acme-eng 成员执行一次登录并落盘 storageState", async ({ page }) => {
  fs.mkdirSync(path.dirname(ACME_AUTH_FILE), { recursive: true });

  await page.goto("/login");
  await page.getByLabel("工作邮箱").fill("alice@acme.dev");
  await page.getByLabel("登录密码").fill("acme-password-123");

  const loginResponsePromise = page.waitForResponse(
    (resp) => resp.url().includes("/api/v1/auth/login") && resp.request().method() === "POST",
  );
  await page.getByRole("button", { name: "登录工作台" }).click();

  const loginResp = await loginResponsePromise;
  expect(loginResp.status()).toBe(200);
  await expect(page).toHaveURL(/\/workbench$/);
  await expect(page.getByTestId("actor-badge")).toContainText("租户: acme-eng");

  await page.context().storageState({ path: ACME_AUTH_FILE });
});

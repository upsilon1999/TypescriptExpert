import { describe, expect, it } from "vitest";
import {
  GENERATED_SPEC_FINGERPRINT,
  OPENAPI_SPEC,
  createTypedSdk,
  mockServerTransport,
  verifySdkSync,
} from "./index.js";

describe("L35-D01: OpenAPI SDK 代码生成与契约漂移门禁", () => {
  it("通过强类型 SDK 完成创建与路径参数查询", async () => {
    const sdk = createTypedSdk(mockServerTransport);
    const created = await sdk.request("POST", "/api/v1/tasks", {
      body: { title: "验证端到端类型", priority: "urgent" },
    });
    expect(created).toEqual({
      id: "TF-0001",
      title: "验证端到端类型",
      priority: "urgent",
      status: "todo",
    });

    const fetched = await sdk.request("GET", "/api/v1/tasks/{taskId}", {
      params: { taskId: "TF-0001" },
    });
    expect(fetched.id).toBe("TF-0001");
  });

  it("服务端返回 404 或缺失核心字段时，SDK 运行时边界会立即报错阻断", async () => {
    const sdk = createTypedSdk(mockServerTransport);
    await expect(
      sdk.request("GET", "/api/v1/tasks/{taskId}", { params: { taskId: "TF-9999" } }),
    ).rejects.toThrow("HTTP 404");
  });

  it("CI 漂移门禁能在后端修改 OpenAPI 规范却未重生成 SDK 时精准拦截", () => {
    expect(verifySdkSync(OPENAPI_SPEC, GENERATED_SPEC_FINGERPRINT).inSync).toBe(true);
    const modifiedSpec = {
      ...OPENAPI_SPEC,
      info: { ...OPENAPI_SPEC.info, version: "1.2.0" },
    };
    expect(verifySdkSync(modifiedSpec, GENERATED_SPEC_FINGERPRINT).inSync).toBe(false);
  });
});

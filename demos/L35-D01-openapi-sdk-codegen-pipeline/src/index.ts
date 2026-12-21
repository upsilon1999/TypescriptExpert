import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

// 1. 后端单一真相源：精简版 OpenAPI 3.1 契约文档（零外部依赖，便于肉眼看懂原理）
export const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: { title: "TeamFlow Mini API", version: "1.0.0" },
  paths: {
    "/api/v1/tasks": { POST: { requestBody: ["title", "priority"] as const, responses: { 201: ["id", "title", "priority", "status"] as const } } },
    "/api/v1/tasks/{taskId}": { GET: { pathParams: ["taskId"] as const, responses: { 200: ["id", "title", "priority", "status"] as const } } },
  },
} as const;

// 2. 由 OpenAPI Codegen（如 openapi-typescript）自动生成的强类型路径映射表
export interface GeneratedApiPaths {
  readonly "/api/v1/tasks": {
    readonly POST: {
      readonly body: { readonly title: string; readonly priority: "low" | "high" | "urgent" };
      readonly response: { readonly id: string; readonly title: string; readonly priority: "low" | "high" | "urgent"; readonly status: "todo" | "done" };
    };
  };
  readonly "/api/v1/tasks/{taskId}": {
    readonly GET: {
      readonly params: { readonly taskId: string };
      readonly response: { readonly id: string; readonly title: string; readonly priority: "low" | "high" | "urgent"; readonly status: "todo" | "done" };
    };
  };
}

export function computeSpecFingerprint(spec: unknown): string {
  return createHash("sha256").update(JSON.stringify(spec)).digest("hex").slice(0, 16);
}

// 生成产物中固化的契约指纹（CI 门禁靠它抓出“改了后端契约却忘重生成 SDK”）
export const GENERATED_SPEC_FINGERPRINT = computeSpecFingerprint(OPENAPI_SPEC);

export function verifySdkSync(liveSpec: unknown, generatedFingerprint: string): { readonly inSync: boolean; readonly liveFingerprint: string } {
  const liveFingerprint = computeSpecFingerprint(liveSpec);
  return { inSync: liveFingerprint === generatedFingerprint, liveFingerprint };
}

export interface HttpResponse { readonly status: number; readonly body: unknown }
export type HttpTransport = (method: string, url: string, body?: unknown) => Promise<HttpResponse>;

// 3. 模拟内存后端服务：仅认可真实路径与字段
export const mockServerTransport: HttpTransport = async (method, url, body) => {
  if (method === "POST" && url === "/api/v1/tasks" && typeof body === "object" && body !== null) {
    const payload = body as Record<string, unknown>;
    return { status: 201, body: { id: "TF-0001", title: payload.title, priority: payload.priority, status: "todo" } };
  }
  if (method === "GET" && url === "/api/v1/tasks/TF-0001") {
    return { status: 200, body: { id: "TF-0001", title: "修复多租户缓存隔离", priority: "high", status: "todo" } };
  }
  return { status: 404, body: { error: "ROUTE_NOT_FOUND", path: url } };
};

// 4. 强类型 SDK 客户端：路径、方法、params、body、response 全部在编译期联动锁定
type OperationOptions<Op> = Op extends { readonly params: infer Pa }
  ? { readonly params: Pa }
  : Op extends { readonly body: infer B }
    ? { readonly body: B }
    : Record<string, never>;
type OperationResponse<Op> = Op extends { readonly response: infer R } ? R : never;

export function createTypedSdk(transport: HttpTransport) {
  return {
    async request<
      P extends keyof GeneratedApiPaths,
      M extends keyof GeneratedApiPaths[P] & ("GET" | "POST"),
    >(
      method: M,
      path: P,
      options: OperationOptions<GeneratedApiPaths[P][M]>,
    ): Promise<OperationResponse<GeneratedApiPaths[P][M]>> {
      let resolvedUrl: string = path;
      if ("params" in options && options.params !== undefined) {
        for (const [k, v] of Object.entries(options.params as Record<string, string>)) {
          resolvedUrl = resolvedUrl.replace(`{${k}}`, encodeURIComponent(v));
        }
      }
      const res = await transport(method, resolvedUrl, "body" in options ? options.body : undefined);
      if (res.status >= 400 || typeof res.body !== "object" || res.body === null || !("id" in res.body)) {
        throw new Error(`SDK 边界校验拦截：${method} ${resolvedUrl} 返回异常（HTTP ${res.status}）`);
      }
      return res.body as OperationResponse<GeneratedApiPaths[P][M]>;
    },
  };
}

async function main(): Promise<void> {
  console.log("=== 实验 1：反例 — 手写 fetch 路径拼错 + as 强行断言（编译全绿，上线崩溃） ===");
  // 手写 "/api/v1/taks"（拼错 tasks），TypeScript 完全不知情，还用 as 骗过编译器
  const raw = await mockServerTransport("POST", "/api/v1/taks", { title: "上线前检查", priority: "high" });
  const unsafeTask = raw.body as { readonly id: string; readonly title: string };
  console.log(`手写调用 HTTP=${raw.status}，读取 unsafeTask.title -> ${String(unsafeTask.title)}（静默 undefined！）`);

  console.log("\n=== 实验 2：正例 — OpenAPI 派生强类型 SDK 全链路锁定 ===");
  const sdk = createTypedSdk(mockServerTransport);
  const created = await sdk.request("POST", "/api/v1/tasks", { body: { title: "打通 OpenAPI SDK", priority: "high" } });
  const fetched = await sdk.request("GET", "/api/v1/tasks/{taskId}", { params: { taskId: created.id } });
  console.log(`创建成功: ${created.id} | ${created.title} (${created.priority}/${created.status})`);
  console.log(`查询成功: ${fetched.id} | ${fetched.title}`);

  console.log("\n=== 实验 3：CI 契约漂移门禁（Spec-SDK Drift Check） ===");
  const okCheck = verifySdkSync(OPENAPI_SPEC, GENERATED_SPEC_FINGERPRINT);
  const driftedSpec = { ...OPENAPI_SPEC, info: { ...OPENAPI_SPEC.info, version: "1.1.0" } };
  const driftCheck = verifySdkSync(driftedSpec, GENERATED_SPEC_FINGERPRINT);
  console.log(`当前规范同步状态: ${okCheck.inSync ? "IN_SYNC" : "DRIFT_DETECTED"} (fingerprint=${okCheck.liveFingerprint})`);
  console.log(`后端私改规范未重生成 SDK: ${driftCheck.inSync ? "IN_SYNC" : "DRIFT_DETECTED"} (live=${driftCheck.liveFingerprint} != sdk=${GENERATED_SPEC_FINGERPRINT})`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}

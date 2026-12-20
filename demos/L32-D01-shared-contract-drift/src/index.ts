import { buildContractApiPayload, buildLegacyDriftedApiJson } from "./api-producer.js";
import { parseContractResponse, renderContractTaskBadge, renderLegacyTaskBadge } from "./web-consumer.js";

console.log("=== 实验 1（反例）：前后端各抄一份类型，后端改字段名后前端编译全绿但运行期崩溃 ===");
const driftedJson = buildLegacyDriftedApiJson();
console.log("后端实际返回 JSON:", driftedJson);
try {
  const badge = renderLegacyTaskBadge(driftedJson);
  console.log("前端渲染结果:", badge);
} catch (error) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.log("前端运行期直接崩溃:", message);
}

console.log("\n=== 实验 2（正例）：共用 Zod 契约源（z.infer），前后端字段与类型强绑定 ===");
const sharedPayload = buildContractApiPayload();
console.log("共享契约出参:", JSON.stringify(sharedPayload));
console.log("前端安全渲染:", renderContractTaskBadge(sharedPayload));

console.log("\n=== 实验 3：运行时边界防御——共享 Schema 精准拦截漂移脏数据 ===");
const validation = parseContractResponse(JSON.parse(driftedJson));
console.log("校验是否通过:", validation.ok);
if (!validation.ok) {
  console.log("拦截明细:", validation.issues.join(" | "));
}

import { describe, expect, it } from "vitest";
import { ConcurrencyLabService } from "./index.js";

describe("L36-D01 Idempotency-Key 与 ETag/If-Match 乐观锁实验", () => {
  it("同键同参精准重放同一工单，同键异参返回 422 防止张冠李戴", () => {
    const lab = new ConcurrencyLabService();
    const first = lab.createTaskIdempotent("acme-eng", "idem-1", "上线灰度开关", 1000);
    const retry = lab.createTaskIdempotent("acme-eng", "idem-1", "上线灰度开关", 2000);
    const tampered = lab.createTaskIdempotent("acme-eng", "idem-1", "改成另一件事", 2500);

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    if (first.status === 201 && retry.status === 201) {
      expect(first.replayed).toBe(false);
      expect(retry.replayed).toBe(true);
      expect(retry.task.id).toBe(first.task.id);
    }
    expect(tampered.status).toBe(422);
    if (tampered.status === 422) {
      expect(tampered.code).toBe("IDEMPOTENCY_PAYLOAD_MISMATCH");
    }
  });

  it("在途并发同键返回 409，不同租户使用相同幂等键互不串味", () => {
    const lab = new ConcurrencyLabService();
    lab.seedInProgressKey("acme-eng", "idem-inflight", "批量导出", 1000);

    const inflight = lab.createTaskIdempotent("acme-eng", "idem-inflight", "批量导出", 1500);
    const otherTenant = lab.createTaskIdempotent("beta-labs", "idem-inflight", "批量导出", 1500);

    expect(inflight.status).toBe(409);
    expect(otherTenant.status).toBe(201);
  });

  it("两人基于旧 ETag 并发修改时，后者触发 409 VERSION_CONFLICT 并获知最新快照", () => {
    const lab = new ConcurrencyLabService();
    const task = lab.createTaskUnsafe("acme-eng", "核对计费账单");

    const alice = lab.updateStatusWithIfMatch(task.id, '"v1"', "in_progress");
    const bob = lab.updateStatusWithIfMatch(task.id, '"v1"', "done");

    expect(alice.status).toBe(200);
    expect(bob.status).toBe(409);
    if (bob.status === 409) {
      expect(bob.code).toBe("VERSION_CONFLICT");
      expect(bob.latest.status).toBe("in_progress");
      expect(bob.latest.etag).toBe('"v2"');
    }
  });
});

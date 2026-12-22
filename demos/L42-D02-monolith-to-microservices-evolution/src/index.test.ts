import { describe, expect, it } from "vitest";
import {
  GROWTH_PROFILE,
  RDD_ANTI_PATTERN_PROFILE,
  STARTUP_PROFILE,
  diagnoseEvolution,
} from "./index.js";

describe("L42-D02 单体到微服务演进触发门槛与分布式运维税", () => {
  it("5 人初创团队采用模块化单体时零告警，运维税仅 5% 且跨模块调用 0.1ms", () => {
    const result = diagnoseEvolution(STARTUP_PROFILE);
    expect(result.recommended).toBe("modular-monolith");
    expect(result.alerts).toEqual([]);
    expect(result.avgCrossModuleCallMs).toBe(0.1);
    expect(result.distributedTaxPercent).toBe(5);
  });

  it("5 人无专职 SRE 团队强上微服务会触发 PREMATURE_MICROSERVICES_TAX，运维税飙升至 70%", () => {
    const result = diagnoseEvolution(RDD_ANTI_PATTERN_PROFILE);
    expect(result.recommended).toBe("modular-monolith");
    expect(result.alerts).toContain("PREMATURE_MICROSERVICES_TAX");
    expect(result.distributedTaxPercent).toBe(70);
    expect(result.avgCrossModuleCallMs).toBe(18);
  });

  it("成长期热点模块 10x 流量应采用绞杀者模式抽离单子域；大团队死守大泥球会触发发布冲突告警", () => {
    const growth = diagnoseEvolution(GROWTH_PROFILE);
    expect(growth.recommended).toBe("strangler-extract-subdomain");
    expect(growth.alerts).toEqual([]);

    const enterpriseMud = diagnoseEvolution({
      label: "40 人团队大泥球",
      engineers: 40,
      dedicatedSreCount: 4,
      releaseConflictRatePercent: 65,
      hottestModuleTrafficMultiplier: 12,
      plannedArchitecture: "big-ball-of-mud",
    });
    expect(enterpriseMud.recommended).toBe("microservices");
    expect(enterpriseMud.alerts).toEqual(["UNBOUNDED_MONOLITH_DECAY", "MONOLITH_RELEASE_CONTENTION"]);
  });
});

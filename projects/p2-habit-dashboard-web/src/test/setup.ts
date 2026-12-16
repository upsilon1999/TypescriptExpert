import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// 在 jsdom 测试环境中每条用例结束后自动卸载残留组件树，彻底杜绝跨用例 DOM 串味
afterEach(() => {
  if (typeof document !== "undefined") {
    cleanup();
  }
});

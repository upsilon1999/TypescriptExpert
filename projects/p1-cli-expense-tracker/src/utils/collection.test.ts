import { describe, expect, it } from "vitest";
import { filterItems, groupBy, paginateItems } from "./collection.js";

describe("filterItems — 通用泛型条件筛选", () => {
  it("应按谓词返回匹配元素且绝不修改原数组", () => {
    // Arrange
    const numbers = [10, 25, 30, 45];
    const snapshot = [...numbers];

    // Act
    const result = filterItems(numbers, (n) => n >= 30);

    // Assert
    expect(result).toEqual([30, 45]);
    expect(numbers).toEqual(snapshot);
  });
});

describe("paginateItems — 通用泛型分页与边界检查", () => {
  it("应正确返回首页与末页数据及上下页标志", () => {
    // Arrange
    const items = ["a", "b", "c", "d", "e"];

    // Act
    const page1 = paginateItems(items, { page: 1, pageSize: 2 });
    const page3 = paginateItems(items, { page: 3, pageSize: 2 });

    // Assert
    expect(page1).toEqual({
      ok: true,
      value: {
        items: ["a", "b"],
        page: 1,
        pageSize: 2,
        totalItems: 5,
        totalPages: 3,
        hasPrev: false,
        hasNext: true,
      },
    });
    expect(page3).toEqual({
      ok: true,
      value: {
        items: ["e"],
        page: 3,
        pageSize: 2,
        totalItems: 5,
        totalPages: 3,
        hasPrev: true,
        hasNext: false,
      },
    });
  });

  it("请求越界空页时应返回空数组，且 hasPrev 与 hasNext 均为 false", () => {
    // Arrange
    const items = ["a", "b", "c", "d"];

    // Act
    const outOfRange = paginateItems(items, { page: 3, pageSize: 2 });

    // Assert
    expect(outOfRange).toEqual({
      ok: true,
      value: {
        items: [],
        page: 3,
        pageSize: 2,
        totalItems: 4,
        totalPages: 2,
        hasPrev: false,
        hasNext: false,
      },
    });
  });

  it("空数组分页应返回 totalPages=0 且无上下页", () => {
    // Arrange
    const empty: readonly string[] = [];

    // Act
    const result = paginateItems(empty, { page: 1, pageSize: 5 });

    // Assert
    expect(result).toEqual({
      ok: true,
      value: {
        items: [],
        page: 1,
        pageSize: 5,
        totalItems: 0,
        totalPages: 0,
        hasPrev: false,
        hasNext: false,
      },
    });
  });

  it("页码或每页条数为 0、负数或小数时应返回结构化 PaginationError", () => {
    // Arrange
    const items = ["a", "b"];

    // Act & Assert
    expect(paginateItems(items, { page: 0, pageSize: 2 })).toEqual({
      ok: false,
      error: { code: "INVALID_PAGE", received: 0 },
    });
    expect(paginateItems(items, { page: 1.5, pageSize: 2 })).toEqual({
      ok: false,
      error: { code: "INVALID_PAGE", received: 1.5 },
    });
    expect(paginateItems(items, { page: 1, pageSize: -3 })).toEqual({
      ok: false,
      error: { code: "INVALID_PAGE_SIZE", received: -3 },
    });
  });
});

describe("groupBy — 通用泛型分组与原型安全边界", () => {
  it("应按分组键正确聚合元素，空数组返回空对象", () => {
    // Arrange
    const records = [
      { id: 1, tag: "food" },
      { id: 2, tag: "study" },
      { id: 3, tag: "food" },
    ] as const;

    // Act
    const grouped = groupBy(records, (item) => item.tag);
    const emptyGrouped = groupBy([] as readonly { tag: string }[], (item) => item.tag);

    // Assert
    expect(grouped).toEqual({
      food: [
        { id: 1, tag: "food" },
        { id: 3, tag: "food" },
      ],
      study: [{ id: 2, tag: "study" }],
    });
    expect(emptyGrouped).toEqual({});
  });

  it("遇到 __proto__ 与 toString 等原型敏感键时应安全落为自有属性且不污染原型", () => {
    // Arrange
    const maliciousItems = [
      { id: 1, key: "__proto__" },
      { id: 2, key: "__proto__" },
      { id: 3, key: "toString" },
    ];

    // Act
    const grouped = groupBy(maliciousItems, (item) => item.key);

    // Assert
    expect(Object.hasOwn(grouped, "__proto__")).toBe(true);
    expect(Object.hasOwn(grouped, "toString")).toBe(true);
    expect(grouped["__proto__"]).toEqual([
      { id: 1, key: "__proto__" },
      { id: 2, key: "__proto__" },
    ]);
    expect(grouped["toString"]).toEqual([{ id: 3, key: "toString" }]);
    // 原型链仍为标准 Object.prototype，未被篡改
    expect(Object.getPrototypeOf(grouped)).toBe(Object.prototype);
  });
});

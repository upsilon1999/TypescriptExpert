// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Card, CardBody, CardFooter, CardHeader } from "./Card";
import { DataTable, type DataTableColumn } from "./DataTable";
import { Modal } from "./Modal";
import { Select, type SelectOption } from "./Select";

function getRequiredElement<T extends Element>(
  parent: ParentNode,
  selector: string,
): T {
  const element = parent.querySelector<T>(selector);
  if (element === null) {
    throw new Error(`未找到预期 DOM 元素：${selector}`);
  }
  return element;
}

describe("P2 通用 UI 原语单元测试（Card / Select / Modal / DataTable）", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("Card 应支持 semantic 标签、插槽组合与自定义 data 属性", () => {
    act(() => {
      root.render(
        <Card
          as="article"
          padding="compact"
          tone="warning"
          role="alert"
          dataAttributes={{ "data-card-kind": "notice" }}
        >
          <CardHeader>
            <span>顶部标题</span>
          </CardHeader>
          <CardBody>主体说明</CardBody>
          <CardFooter>底部动作</CardFooter>
        </Card>,
      );
    });

    const card = getRequiredElement<HTMLElement>(
      container,
      'article[data-card-kind="notice"]',
    );
    expect(card.getAttribute("role")).toBe("alert");
    expect(card.className).toContain("p-3.5");
    expect(card.className).toContain("bg-amber-50");
    expect(card.textContent).toContain("顶部标题");
    expect(card.textContent).toContain("主体说明");
    expect(card.textContent).toContain("底部动作");
    // CardBody 未传 className 时不应输出空 class="" 属性
    const bodyDiv = Array.from(card.children)[1];
    expect(bodyDiv?.getAttribute("class")).toBeNull();
  });

  it("泛型 Select<T> 应回传精确字面量值，并安全忽略不在白名单内的非法 DOM 值", () => {
    type Priority = "low" | "high";
    const options: readonly SelectOption<Priority>[] = [
      { value: "low", label: "低优先级" },
      { value: "high", label: "高优先级" },
    ];
    const onChange = vi.fn<(next: Priority) => void>();

    act(() => {
      root.render(
        <Select<Priority>
          id="priority-select"
          label="优先级"
          value="low"
          options={options}
          onChange={onChange}
        />,
      );
    });

    const selectEl = getRequiredElement<HTMLSelectElement>(
      container,
      "#priority-select",
    );

    // 1. 合法切换：通过白名单比对精确触发 "high"
    act(() => {
      selectEl.value = "high";
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("high");

    // 2. 注入非法外部选项值：运行时白名单拦截，不触发 onChange
    const forged = document.createElement("option");
    forged.value = "hacked";
    selectEl.appendChild(forged);
    act(() => {
      selectEl.value = "hacked";
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("Modal 在关闭时不渲染 DOM；打开时具备无障碍语义，点内部不关、点遮罩或按 Escape 均会关闭", () => {
    const onClose = vi.fn();

    // 1. 关闭状态
    act(() => {
      root.render(
        <Modal isOpen={false} title="详情弹窗" onClose={onClose}>
          <p>隐藏内容</p>
        </Modal>,
      );
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    // 2. 打开状态
    act(() => {
      root.render(
        <Modal
          isOpen={true}
          title="习惯详情"
          onClose={onClose}
          footer={<button type="button">确定</button>}
        >
          <p>弹窗主体</p>
        </Modal>,
      );
    });

    const dialog = getRequiredElement<HTMLDivElement>(
      container,
      '[role="dialog"]',
    );
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).not.toBeNull();
    expect(container.querySelector(`#${labelledBy}`)?.textContent).toBe(
      "习惯详情",
    );

    // 3. 点击对话框面板内部（stopPropagation 阻断冒泡，不触发关闭）
    act(() => {
      dialog.click();
    });
    expect(onClose).toHaveBeenCalledTimes(0);

    // 4. 点击外部遮罩层触发关闭
    const backdrop = getRequiredElement<HTMLDivElement>(
      container,
      '[data-modal-backdrop="true"]',
    );
    act(() => {
      backdrop.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // 5. 按下 Escape 触发关闭
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    // 6. 传入 footer={false} 时不渲染空白底部操作条容器
    act(() => {
      root.render(
        <Modal isOpen={true} title="无底部弹窗" onClose={onClose} footer={false}>
          <p>仅主体</p>
        </Modal>,
      );
    });
    const panel = getRequiredElement<HTMLDivElement>(
      container,
      '[data-modal-panel="true"]',
    );
    expect(panel.children.length).toBe(2);
  });

  it("泛型 DataTable<T> 应支持异构数据渲染与自定义空态插槽", () => {
    interface MetricRow {
      readonly code: string;
      readonly score: number;
    }
    const columns: readonly DataTableColumn<MetricRow>[] = [
      { id: "code", header: "指标编码", renderCell: (r) => r.code },
      { id: "score", header: "得分", align: "right", renderCell: (r) => `${r.score} 分` },
    ];

    act(() => {
      root.render(
        <DataTable<MetricRow>
          rows={[
            { code: "A1", score: 95 },
            { code: "B2", score: 88 },
          ]}
          columns={columns}
          getRowKey={(r) => r.code}
          caption="指标得分表"
        />,
      );
    });

    expect(container.querySelectorAll("thead th").length).toBe(2);
    expect(container.querySelectorAll("tbody tr").length).toBe(2);
    expect(container.textContent).toContain("95 分");

    // 空数组切换为空态插槽
    act(() => {
      root.render(
        <DataTable<MetricRow>
          rows={[]}
          columns={columns}
          getRowKey={(r) => r.code}
          emptyContent={<p data-custom-empty="true">暂无指标记录</p>}
        />,
      );
    });
    expect(container.querySelector("table")).toBeNull();
    expect(
      container.querySelector('[data-custom-empty="true"]')?.textContent,
    ).toBe("暂无指标记录");
  });
});

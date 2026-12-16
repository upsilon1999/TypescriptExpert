// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickCheckInForm, type QuickCheckInPayload } from "./check-in-form.js";

function createDeferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
} {
  let resolveFn: () => void = () => undefined;
  let rejectFn: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return { promise, resolve: resolveFn, reject: rejectFn };
}

describe("L18-D01：面向用户行为的 Testing Library 组件测试实验室", () => {
  afterEach(() => {
    cleanup();
  });

  it("空标题直接提交时，应拦住异步请求并呈现无障碍错误提示（role=alert）", async () => {
    const user = userEvent.setup();
    const submitMock = vi.fn<(payload: QuickCheckInPayload) => Promise<void>>();

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "请填写习惯名称（至少 1 个字）",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(submitMock).not.toHaveBeenCalled();
  });

  it("用户输入合法内容并提交后，应在请求途中禁用按钮防重，完成后异步展示成功回执", async () => {
    const user = userEvent.setup();
    const deferred = createDeferred();
    const submitMock = vi
      .fn<(payload: QuickCheckInPayload) => Promise<void>>()
      .mockReturnValue(deferred.promise);

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.type(screen.getByLabelText("习惯名称"), "晨跑 30 分钟");
    const minutesInput = screen.getByLabelText("专注分钟");
    await user.clear(minutesInput);
    await user.type(minutesInput, "30");
    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    // 请求在途：按钮禁用且切换为“提交中...”，防止用户双击重复提交
    const loadingButton = screen.getByRole("button", { name: "提交中..." });
    expect(loadingButton).toBeDisabled();
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock).toHaveBeenCalledWith({
      title: "晨跑 30 分钟",
      minutes: 30,
    });

    // 模拟异步接口返回成功：用 findByRole 等待 UI 更新（零 sleep！）
    deferred.resolve();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "已记录打卡：晨跑 30 分钟（30 分钟）",
    );
    expect(screen.getByLabelText("习惯名称")).toHaveValue("");
    expect(screen.getByRole("button", { name: "提交打卡" })).toBeEnabled();
  });

  it("异步接口模拟 500 故障时应展示错误提示并保留输入内容，重试成功后告警消失", async () => {
    const user = userEvent.setup();
    const submitMock = vi
      .fn<(payload: QuickCheckInPayload) => Promise<void>>()
      .mockRejectedValueOnce(new Error("500 服务端暂时不可用"))
      .mockResolvedValueOnce(undefined);

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.type(screen.getByLabelText("习惯名称"), "精读 TS 文档");
    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "提交失败：500 服务端暂时不可用",
    );
    // 保留用户输入，避免用户白打一遍
    expect(screen.getByLabelText("习惯名称")).toHaveValue("精读 TS 文档");

    // 点击重试后成功，告警被清除
    await user.click(screen.getByRole("button", { name: "提交打卡" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "已记录打卡：精读 TS 文档（25 分钟）",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

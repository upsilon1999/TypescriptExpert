import { useState, type FormEvent } from "react";

export interface QuickCheckInPayload {
  readonly title: string;
  readonly minutes: number;
}

export interface QuickCheckInFormProps {
  readonly onSubmitCheckIn: (payload: QuickCheckInPayload) => Promise<void>;
}

/**
 * 极简习惯打卡表单（剥离路由、样式与复杂状态，专供 Testing Library 用户行为测试演练）：
 * 严格使用 <label htmlFor>、原生 <button>、role="alert" 与 role="status" 表达无障碍语义。
 */
export function QuickCheckInForm({ onSubmitCheckIn }: QuickCheckInFormProps) {
  const [title, setTitle] = useState("");
  const [minutesText, setMinutesText] = useState("25");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const parsedMinutes = Number(minutesText);

    if (trimmedTitle.length === 0) {
      setStatusMessage(null);
      setErrorMessage("请填写习惯名称（至少 1 个字）");
      return;
    }
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 1 || parsedMinutes > 180) {
      setStatusMessage(null);
      setErrorMessage("专注分钟数必须为 1 到 180 的整数");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await onSubmitCheckIn({ title: trimmedTitle, minutes: parsedMinutes });
      setTitle("");
      setStatusMessage(`已记录打卡：${trimmedTitle}（${parsedMinutes} 分钟）`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setErrorMessage(`提交失败：${reason}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form aria-label="快速习惯打卡" noValidate onSubmit={(e) => void handleSubmit(e)}>
      <div>
        <label htmlFor="habit-title-input">习惯名称</label>
        <input
          id="habit-title-input"
          type="text"
          value={title}
          disabled={isSubmitting}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="habit-minutes-input">专注分钟</label>
        <input
          id="habit-minutes-input"
          type="number"
          value={minutesText}
          disabled={isSubmitting}
          onChange={(e) => setMinutesText(e.target.value)}
        />
      </div>

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "提交中..." : "提交打卡"}
      </button>

      {errorMessage !== null && <p role="alert">{errorMessage}</p>}
      {statusMessage !== null && <p role="status">{statusMessage}</p>}
    </form>
  );
}

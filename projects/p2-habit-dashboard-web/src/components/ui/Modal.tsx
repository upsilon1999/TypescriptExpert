import { useId, type ReactElement, type ReactNode } from "react";
import { useKeyboardShortcut } from "../../hooks/use-keyboard-shortcut";

export interface ModalProps {
  readonly isOpen: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

/**
 * 组合式通用无障碍弹窗原语：
 * - 封装遮罩层点击关闭、Escape 快捷键关闭、role="dialog" / aria-modal / aria-labelledby；
 * - 主体内容与底部按钮区完全通过 children 与 footer 插槽由调用方自由组合。
 */
export function Modal({
  isOpen,
  title,
  onClose,
  children,
  footer,
}: ModalProps): ReactElement | null {
  const titleId = useId();

  useKeyboardShortcut({
    key: "Escape",
    enabled: isOpen,
    ignoreWhenTyping: false,
    onTrigger: () => {
      onClose();
    },
  });

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="presentation"
      data-modal-backdrop="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-modal-panel="true"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            data-action="close-modal"
            aria-label="关闭弹窗"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
          >
            关闭 (Esc)
          </button>
        </div>

        <div className="px-6 py-5">{children}</div>

        {footer !== undefined && footer !== null && footer !== false && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

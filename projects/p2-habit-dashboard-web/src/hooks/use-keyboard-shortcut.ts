import { useEffect, useRef } from "react";

export interface KeyboardShortcutOptions {
  /** 要监听的按键名称（对应 KeyboardEvent.key，如 "/" 或 "Escape"） */
  readonly key: string;
  /** 命中快捷键时执行的动作回调 */
  readonly onTrigger: (event: KeyboardEvent) => void;
  /** 是否启用该快捷键，默认 true */
  readonly enabled?: boolean;
  /** 当用户正在输入框/文本框内打字时是否忽略触发，默认 true */
  readonly ignoreWhenTyping?: boolean;
  /** 命中后是否阻止浏览器默认按键行为（如阻止把 "/" 打进输入框），默认 false */
  readonly preventDefault?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * 通用键盘快捷键自定义 Hook：
 * - 用 useRef 保存最新回调，避免父组件每次重渲染传入新箭头函数时反复拆装 window 监听；
 * - 内置中文输入法拼字态（isComposing）、修饰键冲突与输入框防误触守卫；
 * - 严格返回清理函数注销 keydown 监听，组件卸载后零幽灵触发。
 */
export function useKeyboardShortcut({
  key,
  onTrigger,
  enabled = true,
  ignoreWhenTyping = true,
  preventDefault = false,
}: KeyboardShortcutOptions): void {
  const onTriggerRef = useRef(onTrigger);

  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      // 中文/日文输入法正在拼字选词期间绝不误触快捷键
      if (event.isComposing) {
        return;
      }
      // 跳过带系统修饰键的组合，防止劫持浏览器默认快捷键
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key !== key) {
        return;
      }
      if (ignoreWhenTyping && isEditableElement(event.target)) {
        return;
      }
      if (preventDefault) {
        event.preventDefault();
      }
      onTriggerRef.current(event);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [key, enabled, ignoreWhenTyping, preventDefault]);
}

import type { ReactElement, ReactNode } from "react";

export type CardPadding = "none" | "compact" | "comfortable";
export type CardTone = "default" | "dashed" | "warning";

export interface CardProps {
  readonly children: ReactNode;
  readonly as?: "div" | "article" | "section";
  readonly padding?: CardPadding;
  readonly tone?: CardTone;
  readonly className?: string;
  readonly role?: string;
  readonly ariaLabel?: string;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
}

const PADDING_STYLES: Readonly<Record<CardPadding, string>> = {
  none: "",
  compact: "p-3.5",
  comfortable: "p-5",
};

const TONE_STYLES: Readonly<Record<CardTone, string>> = {
  default: "border-slate-200 bg-white shadow-xs",
  dashed: "border-dashed border-slate-300 bg-white",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
};

/**
 * 组合式通用卡片原语：
 * - 只负责统一边框、圆角、内边距与语气底色，不硬编码具体业务字段；
 * - 内部结构完全通过 children 与 CardHeader / CardBody / CardFooter 自由组合。
 */
export function Card({
  children,
  as = "div",
  padding = "comfortable",
  tone = "default",
  className = "",
  role,
  ariaLabel,
  dataAttributes,
}: CardProps): ReactElement {
  const Component = as;
  const classes = [
    "rounded-xl border",
    TONE_STYLES[tone],
    PADDING_STYLES[padding],
    className,
  ]
    .filter((token) => token.length > 0)
    .join(" ");

  return (
    <Component
      role={role}
      aria-label={ariaLabel}
      className={classes}
      {...(dataAttributes ?? {})}
    >
      {children}
    </Component>
  );
}

export interface CardSlotProps {
  readonly children: ReactNode;
  readonly className?: string;
}

export function CardHeader({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`.trim()}>
      {children}
    </div>
  );
}

export function CardBody({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={className.length > 0 ? className : undefined}>
      {children}
    </div>
  );
}

export function CardFooter({
  children,
  className = "",
}: CardSlotProps): ReactElement {
  return (
    <div className={`border-t border-slate-100 pt-3 ${className}`.trim()}>
      {children}
    </div>
  );
}

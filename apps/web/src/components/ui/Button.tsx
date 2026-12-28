import { cx } from "./cx";

// C-03 (시안 components.css `.btn`)
const variants = {
  primary: "border-transparent bg-accent text-accent-fg enabled:not-aria-busy:hover:bg-accent-hover",
  secondary: "bg-surface text-text border-border-strong enabled:not-aria-busy:hover:bg-bg-subtle",
  ghost: "border-transparent text-accent-ink enabled:not-aria-busy:hover:bg-accent-subtle",
  danger: "border-transparent bg-danger text-danger-fg",
  kakao: "border-transparent bg-kakao-bg text-kakao-fg enabled:not-aria-busy:hover:brightness-95",
};

// sm은 배너 안 버튼(시안 `.banner .btn`)
const sizes = {
  sm: "min-h-[44px] rounded-md px-3 text-[13px] leading-[18px]",
  md: "min-h-[44px] rounded-md px-4 text-[15px] leading-[22px]",
  lg: "min-h-[52px] rounded-lg px-4 text-[16px] leading-[22px]",
};

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: "sm" | "md" | "lg";
  block?: boolean;
  /** 눌러도 동작하지 않지만 포커스는 그대로 둔다 */
  loading?: boolean;
  /** 비활성처럼 보이지만 누를 수 있다. 눌렀을 때 이유를 알려 주는 버튼용 */
  inactive?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  block,
  loading,
  inactive,
  disabled,
  type = "button",
  className,
  onClick,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-disabled={loading || inactive || undefined}
      aria-busy={loading || undefined}
      // preventDefault: loading 중인 submit 버튼이 폼을 다시 보내지 않게
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cx(
        "inline-flex items-center justify-center gap-2 border font-semibold whitespace-nowrap",
        "transition-[background-color,border-color,transform] duration-120 ease-out enabled:not-aria-busy:active:scale-[0.98] motion-reduce:transition-none",
        "disabled:bg-bg-subtle disabled:text-text-subtle disabled:border-border disabled:cursor-not-allowed",
        sizes[size],
        block && "w-full",
        loading ? "cursor-progress" : "cursor-pointer",
        inactive ? "bg-bg-subtle text-text-subtle border-border" : variants[variant],
        className,
      )}
    >
      {loading && (
        <span aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none rounded-pill border-2 border-current border-r-transparent" />
      )}
      {children}
    </button>
  );
}

import { cx } from "./cx";

// C-03 (시안 components.css `.btn`)
const variants = {
  primary: "border-transparent bg-accent text-accent-fg enabled:hover:bg-accent-hover",
  secondary: "bg-surface text-text border-border-strong enabled:hover:bg-bg-subtle",
  ghost: "border-transparent text-accent-ink enabled:hover:bg-accent-subtle",
  danger: "border-transparent bg-danger text-danger-fg",
  kakao: "border-transparent bg-kakao-bg text-kakao-fg enabled:hover:brightness-95",
};

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: "md" | "lg";
  block?: boolean;
  /** 눌러도 동작하지 않지만 포커스는 그대로 둔다 */
  loading?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  block,
  loading,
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
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      // preventDefault: loading 중인 submit 버튼이 폼을 다시 보내지 않게
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cx(
        "inline-flex items-center justify-center gap-2 border px-4 font-semibold whitespace-nowrap",
        "transition-[background-color,border-color,transform] duration-120 ease-out enabled:active:scale-[0.98] motion-reduce:transition-none",
        "disabled:bg-bg-subtle disabled:text-text-subtle disabled:border-border disabled:cursor-not-allowed",
        size === "lg" ? "min-h-[52px] rounded-lg text-[16px] leading-[22px]" : "rounded-md min-h-[44px] text-[15px] leading-[22px]",
        block && "w-full",
        loading ? "cursor-progress" : "cursor-pointer",
        variants[variant],
        className,
      )}
    >
      {loading && (
        <span aria-hidden="true" className="size-4 animate-spin rounded-pill border-2 border-current border-r-transparent" />
      )}
      {children}
    </button>
  );
}

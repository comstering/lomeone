import { cx } from "./cx";

// 시안 `.chip`. 14px는 타이포 토큰에 없는 컴포넌트 고정 치수
const base =
  "inline-flex min-h-[36px] max-w-[180px] flex-none items-center rounded-pill border px-[14px] text-[14px] leading-[20px] font-semibold";
const idle = "border-border-strong bg-surface text-text";

/** 읽기 전용 이름표. 긴 글자는 말줄임 */
export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cx(base, idle, className)}>
      <span className="truncate">{children}</span>
    </span>
  );
}

export type ToggleChipProps = React.ComponentProps<"button"> & { pressed: boolean };

export function ToggleChip({ pressed, className, children, ...props }: ToggleChipProps) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={pressed}
      className={cx(
        base,
        "cursor-pointer",
        pressed ? "border-text bg-text text-bg" : cx(idle, "hover:bg-bg-subtle"),
        className,
      )}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}

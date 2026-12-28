import { cx } from "./cx";

// 시안 `.chip`·`.who-chips .chip`. 글자 크기는 타이포 토큰에 없는 컴포넌트 고정 치수
const base = "inline-flex max-w-[180px] flex-none items-center rounded-pill border font-semibold";
/** 누르는 칩은 터치 타깃 44px */
const tappable = "min-h-11 min-w-11 justify-center px-[14px] text-[14px] leading-[20px]";
const idle = "border-border-strong bg-surface text-text";

/** 읽기 전용 이름표(누를 수 없어 작게). 긴 글자는 말줄임 */
export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cx(base, "border-border bg-bg-subtle text-text min-h-[32px] px-3 text-[13px] leading-[18px]", className)}>
      <span className="truncate">{children}</span>
    </span>
  );
}

/** `pressed`를 주지 않으면 토글이 아닌 칩 버튼 */
export type ToggleChipProps = React.ComponentProps<"button"> & { pressed?: boolean };

export function ToggleChip({ pressed, className, children, ...props }: ToggleChipProps) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={pressed}
      className={cx(
        base,
        tappable,
        "cursor-pointer",
        pressed ? "border-text bg-text text-bg" : cx(idle, "hover:bg-bg-subtle"),
        className,
      )}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}

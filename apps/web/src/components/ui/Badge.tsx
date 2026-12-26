import { cx } from "./cx";

// C-22 StatusBadge (시안 `.badge`). 색과 글자를 함께 써서 색만으로 구분하지 않는다
const tones = {
  progress: "bg-accent-subtle text-accent-ink",
  confirmed: "bg-positive-subtle text-positive",
  expired: "bg-bg-subtle text-text-subtle border border-border",
  admin: "bg-text text-bg",
};

export function Badge({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex flex-none items-center gap-1 self-center rounded-pill px-[10px] py-[2px] text-[12px] leading-[20px] font-bold whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

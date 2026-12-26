import { cx } from "./cx";

// C-21 (시안 `.banner`)
const tones = {
  info: "bg-accent-subtle text-accent-ink",
  warning: "bg-warning-subtle text-warning",
  error: "bg-danger-subtle text-danger",
};

export function Banner({
  tone = "info",
  action,
  children,
  ...props
}: React.ComponentProps<"div"> & { tone?: keyof typeof tones; action?: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      {...props}
      className={cx("flex items-start gap-3 rounded-md px-4 py-3 text-[14px] leading-[20px]", tones[tone])}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

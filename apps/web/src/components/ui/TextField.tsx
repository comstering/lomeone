import { useId } from "react";

import { cx } from "./cx";

// C-04 (시안 `.field`)
export type TextFieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: React.ReactNode;
  optional?: boolean;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** 글자 수 표시. 상한은 코드 포인트 기준이라 네이티브 maxLength 대신 화면이 센다 */
  counter?: { count: number; max: number };
};

export function TextField({ label, optional, hint, error, counter, className, ...props }: TextFieldProps) {
  const id = useId();
  const describedBy = cx(Boolean(hint) && `${id}-hint`, Boolean(error) && `${id}-error`);

  return (
    <div className="flex flex-col gap-[6px]">
      <div className="text-label flex justify-between gap-2">
        <label htmlFor={id}>
          {label}
          {optional && <span className="text-text-subtle font-normal"> (선택)</span>}
        </label>
        {counter && (
          <span className="text-caption text-text-subtle">
            {counter.count}/{counter.max}
          </span>
        )}
      </div>
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cx(
          "bg-surface text-text border-border-strong rounded-md min-h-[48px] w-full border px-4 text-[16px]",
          "placeholder:text-text-subtle disabled:bg-bg-subtle disabled:text-text-subtle",
          "focus:border-focus-ring focus:outline-focus-ring focus:outline-2 focus:outline-offset-0",
          "aria-invalid:border-danger aria-invalid:bg-danger-subtle",
          className,
        )}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-caption text-text-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-caption text-danger font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

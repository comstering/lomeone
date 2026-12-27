// C-25 DateOnlyChoice (SCR-06b). 고르지 않은 날은 "안 돼요"로 저장한다
import { cx } from "@/components/ui/cx";

import { longDate } from "./meet-format";

type Choice = "yes" | "maybe" | "no";

const OPTIONS: { value: Choice; label: string; checked: string }[] = [
  { value: "yes", label: "돼요", checked: "has-checked:bg-accent has-checked:border-accent has-checked:text-accent-fg" },
  { value: "maybe", label: "애매", checked: "has-checked:bg-warning-subtle has-checked:border-warning has-checked:text-warning" },
  { value: "no", label: "안 돼요", checked: "has-checked:bg-bg-subtle has-checked:border-text-muted has-checked:line-through" },
];

export function DateChoiceList({
  dates,
  choiceOf,
  onChoose,
}: {
  dates: readonly string[];
  choiceOf: (date: string) => Choice | undefined;
  onChoose: (date: string, choice: Choice) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {dates.map((date) => (
        <fieldset key={date} className="bg-surface border-border rounded-lg border p-4">
          {/* legend는 테두리에 걸려 그려져 제목처럼 보이게 float로 빼고 다음 줄에서 푼다 */}
          <legend className="float-left mb-3 w-full text-[16px] font-bold">{longDate(date)}</legend>
          <div className="clear-both grid grid-cols-3 gap-2">
            {OPTIONS.map(({ value, label, checked }) => (
              <label
                key={value}
                className={cx(
                  "border-border-strong rounded-md relative grid min-h-[48px] cursor-pointer place-items-center border text-[15px] font-semibold",
                  "has-focus-visible:outline-focus-ring has-focus-visible:outline-3",
                  checked,
                )}
              >
                <input
                  type="radio"
                  name={`choice-${date}`}
                  value={value}
                  checked={choiceOf(date) === value}
                  onChange={() => onChoose(date, value)}
                  className="absolute inset-0 m-0 cursor-pointer opacity-0"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

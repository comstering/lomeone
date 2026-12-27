// C-10 BestTimeCard 목록. 참여자 화면에서는 카드가 버튼이고, 누르면 히트맵에서 그 구간을 보여 준다
import { cx } from "@/components/ui/cx";

export interface BestItem {
  key: string;
  rank: number;
  when: string;
  /** "5/5명" 또는 "돼요 5 · 애매 2" */
  count: string;
  allAvailable: boolean;
  /** "민수 빠짐" · "민수 안 돼요" */
  missing?: string;
}

export function BestTimes({
  items,
  selected,
  onSelect,
}: {
  items: readonly BestItem[];
  selected?: string;
  /** 없으면 누를 수 없는 카드 (날짜만 모드) */
  onSelect?: (key: string) => void;
}) {
  return (
    <ol aria-label="추천" className="flex flex-col gap-2">
      {items.map((item) => {
        const first = item.rank === 1;
        const body = (
          <>
            <span
              aria-hidden="true"
              className={cx(
                "rounded-pill grid size-8 place-items-center text-[14px] font-extrabold",
                first ? "bg-accent text-accent-fg" : "bg-bg-subtle text-text-muted",
              )}
            >
              {item.rank}
            </span>
            <span className="min-w-0">
              <span className="sr-only">{item.rank}위 </span>
              <span className={cx("block font-bold", first ? "text-accent-ink text-[20px] leading-[28px]" : "text-[17px] leading-[24px]")}>
                {item.when}
              </span>
              <span className={cx("flex flex-wrap items-center gap-x-[6px] text-[14px]", first ? "text-accent-ink font-semibold" : "text-text-muted")}>
                {item.allAvailable && (
                  <span className="bg-accent text-accent-fg rounded-pill px-2 text-[12px] leading-[20px] font-bold">✓ 전원 가능</span>
                )}
                <span>{item.count}</span>
                {item.missing && <span className="text-warning font-semibold">· {item.missing}</span>}
              </span>
            </span>
          </>
        );
        const shell = cx(
          "rounded-lg grid w-full grid-cols-[32px_1fr] items-center gap-3 text-left",
          first ? "bg-accent-subtle border-accent border-2 p-[15px]" : "bg-surface border-border border p-4",
        );
        return (
          <li key={item.key}>
            {onSelect ? (
              <button
                type="button"
                aria-pressed={selected === item.key}
                className={cx(shell, "aria-pressed:outline-focus-ring cursor-pointer aria-pressed:outline-2 aria-pressed:outline-offset-2")}
                onClick={() => onSelect(item.key)}
              >
                {body}
              </button>
            ) : (
              <div className={shell}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// C-35 DateBarList: 날짜만 모드의 날짜순 가로 막대. 색 + 줄무늬 + 숫자로 구분한다
import type { DateScore } from "@lomeone/core";

import { cx } from "@/components/ui/cx";

import { longDate } from "./meet-format";

const MAYBE = "bg-(--heat-2) bg-[repeating-linear-gradient(135deg,transparent_0_3px,rgba(255,255,255,0.45)_3px_5px)]";

export function DateBars({
  dates,
  scores,
  total,
}: {
  dates: readonly string[];
  scores: readonly DateScore[];
  total: number;
}) {
  const width = (count: number) => ({ width: `${total ? (count / total) * 100 : 0}%` });
  // 최고 점수인 날은 모두 강조한다 (PRD R-04-2). 되는 날이 하나도 없으면 강조하지 않는다
  const best = Math.max(0, ...scores.map((s) => s.score));
  return (
    <div>
      <ul aria-label="날짜별 응답" className="flex flex-col gap-1">
        {scores.map((score) => (
          <li
            key={score.dateIndex}
            data-top={best > 0 && score.score === best ? true : undefined}
            className={cx(
              "border-border grid grid-cols-[96px_1fr] items-center gap-x-[10px] gap-y-[2px] border-b py-2",
              best > 0 && score.score === best && "bg-accent-subtle rounded-sm -mx-2 border-transparent px-2",
            )}
          >
            <span className="row-span-2 text-[14px] font-bold">{longDate(dates[score.dateIndex]!)}</span>
            <span aria-hidden="true" className="bg-(--heat-0) border-border flex h-[18px] overflow-hidden rounded-pill border">
              <i className="bg-accent block h-full" style={width(score.yes)} />
              <i className={cx("block h-full", MAYBE)} style={width(score.maybe)} />
            </span>
            <span className="text-text-muted text-[12px]">
              돼요 {score.yes} · 애매 {score.maybe}
            </span>
          </li>
        ))}
      </ul>
      <p aria-hidden="true" className="text-text-muted mt-3 flex items-center gap-2 text-[12px]">
        <i className="bg-accent border-border h-[14px] w-[22px] rounded-[4px] border" /> 돼요
        <i className={cx("border-border h-[14px] w-[22px] rounded-[4px] border", MAYBE)} /> 애매
      </p>
    </div>
  );
}

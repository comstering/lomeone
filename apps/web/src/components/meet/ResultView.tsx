"use client";

// SCR-07 결과 (PRD R-04): 추천 · 히트맵 · 응답자. 계산은 packages/core
import {
  buildHeatmap,
  parseTime,
  perDay,
  recommendDateOnly,
  recommendWithFallback,
  scoreDates,
  toCell,
} from "@lomeone/core";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { ToggleChip } from "@/components/ui/Chip";
import type { Meet, MeetResponse } from "@/data/api";
import { layoutOf } from "@/data/meet-layout";

import { BestTimes, type BestItem } from "./BestTimes";
import { DateBars } from "./DateBars";
import { gridDays, longDate } from "./meet-format";
import { ResponderChips } from "./ResponderChips";
import { nameList, rangeLabel } from "./result-format";
import { SlotGrid } from "./SlotGrid";

const FILTERS = [
  { slots: 1, label: "30분 이상", text: "30분" },
  { slots: 2, label: "1시간 이상", text: "1시간" },
  { slots: 4, label: "2시간 이상", text: "2시간" },
];

export function ResultView({
  meet,
  responses,
  summary,
  actions,
  footer,
  showCreate,
  onShare,
}: {
  meet: Meet;
  responses: readonly MeetResponse[];
  /** 모임 제목·배너 */
  summary: React.ReactNode;
  /** 총무 공유 버튼 등 응답자 아래 버튼 */
  actions?: React.ReactNode;
  /** 하단 고정 바 */
  footer?: React.ReactNode;
  /** 응답을 낸 사람에게만 새 약속 만들기를 권한다 */
  showCreate: boolean;
  onShare: () => void;
}) {
  const dateOnly = meet.mode === "date_only";
  const layout = useMemo(() => layoutOf(meet), [meet]);
  const slotsPerDay = perDay(layout);
  const days = useMemo(() => gridDays(meet, layout), [meet, layout]);
  const grid = useMemo(() => ({ dayCount: layout.days.length, slotsPerDay }), [layout, slotsPerDay]);
  const total = responses.length;
  const nameOf = useMemo(() => new Map(responses.map((r) => [r.id, r.name])), [responses]);
  const names = (ids: readonly string[]) => ids.map((id) => nameOf.get(id) ?? "");

  const [minSlots, setMinSlots] = useState(2);
  // 큰 모임에서 칩의 눌림이 먼저 그려지게 추천 계산은 미룬다
  const shownSlots = useDeferredValue(minSlots);
  // 고른 카드의 키만 둔다. 칸은 지금 추천에서 다시 구해, 데이터가 바뀌어도 엉뚱한 칸이 남지 않는다
  const [range, setRange] = useState<{ key: string; reveal: { cell: number } }>();
  const [person, setPerson] = useState<string>();

  const heat = useMemo(() => buildHeatmap(grid, responses), [grid, responses]);
  const cells = useMemo(
    () =>
      heat.cells.map((c) => ({
        level: c.level,
        count: c.count,
        all: c.all,
        missing: responses.filter((r) => !c.availableIds.includes(r.id)).map((r) => r.name),
      })),
    [heat, responses],
  );
  const picked = responses.find((r) => r.id === person);
  const dim = useMemo(() => {
    if (!picked) return undefined;
    const mine = new Set(picked.availability.yes);
    return new Set(heat.cells.flatMap((_, i) => (mine.has(i) ? [] : [i])));
  }, [picked, heat]);

  const times = useMemo(
    () => (dateOnly ? undefined : recommendWithFallback(grid, responses, shownSlots)),
    [dateOnly, grid, responses, shownSlots],
  );
  const scores = useMemo(() => (dateOnly ? scoreDates(grid.dayCount, responses) : []), [dateOnly, grid, responses]);
  const bestDates = useMemo(
    () => (dateOnly ? recommendDateOnly(grid.dayCount, responses) : []),
    [dateOnly, grid, responses],
  );

  const items: BestItem[] = dateOnly
    ? bestDates.map((d) => ({
        key: String(d.dateIndex),
        rank: d.rank,
        when: longDate(layout.days[d.dateIndex]!),
        count: `돼요 ${d.yes} · 애매 ${d.maybe}`,
        allAvailable: d.yes === total,
        missing: d.noIds.length === 0 ? undefined : d.noIds.length > 2 ? `안 돼요 ${d.noIds.length}명` : `${nameList(names(d.noIds))} 안 돼요`,
      }))
    : times!.candidates.map((c) => ({
        key: rangeKey(layout, c),
        rank: c.rank,
        when: rangeLabel(days[c.dateIndex]!, startMinutes(layout), c.startSlot, c.endSlot),
        count: `${c.count}/${total}명`,
        allAvailable: c.count === total,
        missing: c.missingIds.length === 0 ? undefined : `${nameList(names(c.missingIds))} 빠짐`,
      }));

  // 처음에는 1위 구간이 보이게 스크롤한다. 뒤에 순위가 바뀌어도 움직이지 않는다
  const [initialSlot] = useState(() => times?.candidates[0]?.startSlot);

  const outline = useMemo(() => {
    const c = times?.candidates.find((item) => rangeKey(layout, item) === range?.key);
    if (!c) return undefined;
    return new Set(
      Array.from({ length: c.endSlot - c.startSlot }, (_, i) => toCell(c.dateIndex, c.startSlot + i, slotsPerDay)),
    );
  }, [times, range, layout, slotsPerDay]);

  const selectRange = (key: string) => {
    setPerson(undefined);
    const c = times?.candidates.find((item) => rangeKey(layout, item) === key);
    if (!c || range?.key === key) {
      setRange(undefined);
      return;
    }
    setRange({ key, reveal: { cell: toCell(c.dateIndex, c.startSlot, slotsPerDay) } });
  };

  const single = total === 1;
  // 최소 길이보다 짧아도 전원이 되는 칸이 있으면 "없어요"라고 하지 않는다
  const everyone = dateOnly ? items.some((item) => item.allAvailable) : heat.cells.some((c) => c.all);
  const fellBack = times?.fellBack ? FILTERS.find((f) => f.slots === shownSlots)?.text : undefined;

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8">
      <div className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-1">
        {summary}
        {total === 0 ? (
          <p className="text-text-muted">아직 아무도 응답하지 않았어요</p>
        ) : single ? (
          <section className="bg-surface border-border rounded-lg flex flex-col items-center gap-3 border px-4 py-8 text-center">
            <p className="text-label">
              아직 1명만 응답했어요.
              <br />
              단톡방에 한 번 더 알려 볼까요?
            </p>
            <Button variant="primary" size="lg" onClick={onShare}>
              공유
            </Button>
          </section>
        ) : (
          <section className="flex flex-col gap-3">
            <h2 className="text-h2">{dateOnly ? "가장 좋은 날" : "가장 좋은 시간"}</h2>
            {items.length > 0 && !everyone && (
              <Banner tone="warning">모두 되는 {dateOnly ? "날" : "시간"}은 없어요. 가장 많이 되는 {dateOnly ? "날" : "시간"}이에요</Banner>
            )}
            {items.length === 0 ? (
              <p className="text-text-muted">{dateOnly ? "되는 날이 아직 없어요" : "겹치는 시간이 아직 없어요"}</p>
            ) : (
              <BestTimes items={items} selected={range?.key} onSelect={dateOnly ? undefined : selectRange} />
            )}
            {!dateOnly && (
              <div role="group" aria-label="최소 길이" className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <ToggleChip
                    key={f.slots}
                    pressed={minSlots === f.slots}
                    onClick={() => {
                      setMinSlots(f.slots);
                      setRange(undefined);
                    }}
                  >
                    {f.label}
                  </ToggleChip>
                ))}
              </div>
            )}
            {fellBack && <p className="text-caption text-text-subtle">{fellBack} 이상 겹치는 시간이 없어 30분 단위로 보여줘요</p>}
          </section>
        )}
        {total > 0 && (
          <ResponderChips
            list={responses}
            selected={person}
            onSelect={
              dateOnly
                ? undefined
                : (id) => {
                    setRange(undefined);
                    setPerson(id);
                  }
            }
          />
        )}
        {actions}
      </div>

      {total > 0 && (
        <section className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <h2 className="text-h2">전체 보기</h2>
          {dateOnly ? (
            <DateBars dates={layout.days} scores={scores} total={total} top={bestDates[0]?.dateIndex} />
          ) : (
            <>
              <Legend total={total} />
              <SlotGrid
                mode="heatmap"
                days={days}
                startMinutes={startMinutes(layout)}
                slotsPerDay={slotsPerDay}
                initialScrollSlot={initialSlot}
                cells={cells}
                total={total}
                dim={dim}
                outline={outline}
                reveal={range?.reveal}
              />
            </>
          )}
        </section>
      )}

      <div className="flex flex-col gap-4 lg:col-start-2">
        {showCreate && (
          <div className="border-border-strong bg-bg-subtle rounded-lg flex flex-col gap-3 border border-dashed p-4">
            <div>
              <b className="text-[16px]">우리 모임도 이걸로 정하기</b>
              <p className="text-text-muted text-[14px]">링크 하나면 10초면 끝나요</p>
            </div>
            <Link
              href="/meet/new?source=respondent"
              className="bg-surface text-text border-border-strong rounded-md hover:bg-bg-subtle inline-flex min-h-[44px] items-center self-start border px-4 text-[15px] font-semibold"
            >
              새 약속 만들기
            </Link>
          </div>
        )}
        {footer}
      </div>
    </div>
  );
}

function startMinutes(layout: ReturnType<typeof layoutOf>): number {
  return layout.time ? parseTime(layout.time.start) : 0;
}

/** 날짜와 시각으로 만든 키. 날짜가 추가되거나 시간 범위가 넓어져 번호가 밀려도 같은 구간을 가리킨다 */
function rangeKey(
  layout: ReturnType<typeof layoutOf>,
  c: { dateIndex: number; startSlot: number; endSlot: number },
): string {
  const start = startMinutes(layout);
  return `${layout.days[c.dateIndex]}/${start + c.startSlot * 30}-${start + c.endSlot * 30}`;
}

function Legend({ total }: { total: number }) {
  return (
    <div className="text-text-muted flex flex-wrap items-center gap-2 text-[12px]">
      <span>0명</span>
      <span aria-hidden="true" className="border-border flex overflow-hidden rounded-[4px] border">
        {[0, 1, 2, 3, 4, 5].map((level) => (
          <i key={level} className="h-[14px] w-[22px]" style={{ background: `var(--heat-${level})` }} />
        ))}
      </span>
      <span>{Math.max(1, total - 1)}명</span>
      <span className="inline-flex items-center gap-[6px]">
        <i aria-hidden="true" className="bg-accent h-[14px] w-4 rounded-[3px] border-2 border-(--heat-all-ring)" />
        전원 가능
      </span>
    </div>
  );
}

"use client";

// SCR-06 칠하기 · SCR-06b 날짜만
import { buildHeatmap, parseTime, perDay, toCells, toKeys } from "@lomeone/core";
import { useMemo, useState } from "react";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import type { ApiError, Meet, MeetResponse } from "@/data/api";
import { layoutOf } from "@/data/meet-layout";

import { BottomBar } from "./BottomBar";
import { DateChoiceList } from "./DateChoiceList";
import { gridDays } from "./meet-format";
import { usePickHistory } from "./pick-history";
import { SlotGrid } from "./SlotGrid";

/** 고른 칸은 절대 키("날짜|요일:칸")로 들고 있는다: 그 사이 총무가 모임을 고쳐도 다른 칸으로 밀리지 않는다 */
export interface Draft {
  name: string;
  yes: ReadonlySet<string>;
  maybe: ReadonlySet<string>;
}

const FAILURE: Partial<Record<ApiError["kind"], string>> = {
  layout_changed: "날짜나 시간이 바뀌었어요. 확인하고 다시 보내 주세요",
  forbidden: "이 기기에서는 이 응답을 고칠 수 없어요",
  validation_failed: "이름이나 고른 시간을 확인해 주세요",
};

export function PickStep({
  meet,
  draft,
  onDraft,
  others,
  editing,
  failure,
  onBack,
  onRename,
  onSubmit,
  coach,
}: {
  meet: Meet;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  others: MeetResponse[];
  /** 이미 낸 응답을 고치는 중 */
  editing: boolean;
  failure?: ApiError;
  onBack: () => void;
  onRename: () => void;
  onSubmit: () => void;
  coach: { coachSeen(): boolean; markCoachSeen(): void };
}) {
  const { goBack, leaving } = usePickHistory(onBack);

  const dateOnly = meet.mode === "date_only";
  const layout = useMemo(() => layoutOf(meet), [meet]);
  const slotsPerDay = perDay(layout);
  const startMinutes = layout.time ? parseTime(layout.time.start) : 0;
  const days = useMemo(() => gridDays(meet, layout), [meet, layout]);
  const yesCells = useMemo(() => toCells(layout, draft.yes), [layout, draft.yes]);
  const value = useMemo(() => new Set(yesCells), [yesCells]);
  // 그 사이 빠진 날짜·시간에 고른 칸은 보내지 않는다
  const dropped = draft.yes.size + draft.maybe.size > yesCells.length + toCells(layout, draft.maybe).length;

  const [showOthers, setShowOthers] = useState(false);
  const heat = useMemo(
    () =>
      showOthers && !dateOnly
        ? buildHeatmap({ dayCount: layout.days.length, slotsPerDay }, others).cells.map((c) => ({
            level: c.level,
            count: c.count,
            all: c.all,
            missing: [],
          }))
        : undefined,
    [showOthers, dateOnly, layout, slotsPerDay, others],
  );
  /** 날짜가 화면보다 많을 때 보이는 범위 (R-03-3) */
  const [range, setRange] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(() => !dateOnly && !coach.coachSeen());

  const total = layout.days.length * slotsPerDay;
  const all = value.size === total;
  const notice = (failure && (FAILURE[failure.kind] ?? "저장하지 못했어요. 다시 보내 주세요")) ?? (dropped ? FAILURE.layout_changed : undefined);
  const setCells = (cells: Iterable<number>) => onDraft({ ...draft, yes: new Set(toKeys(layout, [...cells])) });

  /** "안 돼요"를 직접 누른 날 (저장은 안 고른 것과 같아 화면에만 남긴다) */
  const [nos, setNos] = useState<ReadonlySet<string>>(() => new Set());
  const choose = (date: string, choice: "yes" | "maybe" | "no") => {
    const key = `${date}:0`;
    // 모임에서 빠진 날짜의 키는 여기서 버려야 "바뀌었어요" 안내가 걷힌다
    const yes = new Set(toKeys(layout, toCells(layout, draft.yes)));
    const maybe = new Set(toKeys(layout, toCells(layout, draft.maybe)));
    yes.delete(key);
    maybe.delete(key);
    if (choice === "yes") yes.add(key);
    if (choice === "maybe") maybe.add(key);
    setNos((prev) => (choice === "no" ? new Set(prev).add(date) : new Set([...prev].filter((d) => d !== date))));
    onDraft({ ...draft, yes, maybe });
  };
  const choiceOf = (date: string) =>
    draft.yes.has(`${date}:0`) ? "yes" : draft.maybe.has(`${date}:0`) ? "maybe" : nos.has(date) || editing ? "no" : undefined;

  return (
    <>
      <header className="bg-bg border-border sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-[1100px] items-center gap-2 px-2">
          <button type="button" aria-label="뒤로" onClick={goBack} className="hover:bg-bg-subtle rounded-pill grid size-11 flex-none cursor-pointer place-items-center text-[22px]">
            ←
          </button>
          <p className="min-w-0 flex-1 truncate text-[16px] font-bold">{meet.title}</p>
          <button type="button" onClick={leaving(onRename)} aria-label={`이름 ${draft.name} 수정`} className="hover:bg-bg-subtle rounded-pill min-h-11 max-w-[45%] flex-none cursor-pointer truncate px-3 text-[14px] font-semibold">
            {draft.name.trim()} ✎
          </button>
        </div>
      </header>

      <main
        className={
          dateOnly
            ? "mx-auto flex max-w-[600px] flex-col gap-4 px-(--gutter) pt-4 pb-[calc(var(--bar-h)+32px)] lg:pb-16"
            : "mx-auto grid max-w-[1100px] gap-6 px-(--gutter) pt-3 pb-[calc(var(--bar-h)+16px)] lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-6 lg:pb-16"
        }
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h1 data-focus tabIndex={-1} className="text-h2 outline-none">{dateOnly ? "되는 날을 골라 주세요" : "되는 시간을 칠해 주세요"}</h1>
              <p className="text-caption text-text-subtle flex-none" aria-live="polite">
                {range}
              </p>
            </div>
            {meet.mode === "weekday" && <p className="text-text-muted mt-1">매주 반복되는 요일·시간을 칠해 주세요</p>}
          </div>
          {notice && <Banner tone="error">{notice}</Banner>}

          {dateOnly ? (
            <DateChoiceList dates={layout.days} choiceOf={choiceOf} onChoose={choose} />
          ) : (
            <>
              <div className="relative min-w-0">
                <SlotGrid
                  mode="input"
                  days={days}
                  startMinutes={startMinutes}
                  slotsPerDay={slotsPerDay}
                  // 이른 새벽부터면 9시가 보이게 시작한다
                  initialScrollSlot={startMinutes < 540 && startMinutes + slotsPerDay * 30 > 540 ? (540 - startMinutes) / 30 : undefined}
                  value={value}
                  onChange={setCells}
                  others={heat}
                  onRange={setRange}
                  toolbar={
                    <div className="flex gap-2 max-[359px]:gap-1">
                      <Button className="px-3! max-[359px]:px-[10px]!" onClick={() => setCells(all ? [] : Array.from({ length: total }, (_, i) => i))}>
                        {all ? "전부 지우기" : "전부 가능"}
                      </Button>
                      <Button
                        aria-pressed={showOthers}
                        className="aria-pressed:bg-accent-subtle aria-pressed:border-accent px-3! max-[359px]:px-[10px]!"
                        onClick={() => setShowOthers((on) => !on)}
                      >
                        다른 사람 보기
                      </Button>
                    </div>
                  }
                />
                {coachOpen && (
                  <button
                    type="button"
                    className="bg-bg/70 rounded-md absolute inset-x-0 top-[56px] bottom-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-4 p-6"
                    onClick={() => {
                      coach.markCoachSeen();
                      setCoachOpen(false);
                    }}
                  >
                    <span aria-hidden="true" className="bg-accent rounded-pill size-11 animate-bounce opacity-85 motion-reduce:animate-none" />
                    <span className="bg-text text-bg rounded-md px-4 py-[10px] text-[15px] font-bold">
                      누른 채로 쭉 내리면 한 번에 칠해져요
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {!dateOnly && (
          <aside className="bg-surface border-border rounded-lg hidden self-start border p-4 lg:block">
            <h2 className="text-h2">지금까지 응답</h2>
            <p className="text-text-muted mt-2">{others.length === 0 ? "아직 다른 응답이 없어요" : `${others.length}명이 응답했어요`}</p>
          </aside>
        )}

        <div className={dateOnly ? undefined : "lg:col-start-1"}>
          <BottomBar>
            <div className="flex items-center gap-3">
              <p className="flex-none text-[14px] font-semibold whitespace-nowrap" aria-live="polite">
                {dateOnly ? (
                  <>
                    <b className="text-[18px]">{yesCells.length}</b>일 돼요
                  </>
                ) : (
                  <>
                    선택 <b className="text-[18px]">{yesCells.length / 2}</b>시간
                  </>
                )}
              </p>
              <Button variant="primary" size="lg" className="flex-1" onClick={leaving(onSubmit)}>
                {!dateOnly && yesCells.length === 0 ? "되는 시간 없이 제출" : editing ? "수정 저장" : "응답 제출"}
              </Button>
            </div>
          </BottomBar>
        </div>
      </main>
    </>
  );
}

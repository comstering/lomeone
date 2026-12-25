"use client";

import { buildHeatmap, formatDate, parseDate, weekdayOf, type Respondent } from "@lomeone/core";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { SlotGrid, type SlotDay } from "@/components/meet/SlotGrid";

// ?days=1..31&from=0..23&to=1..24&mode=input|heatmap  (최악 조건: days=31&from=0&to=24 → 1,488칸)
const WEEKDAY_KO = { mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일" } as const;
const NAMES = ["지원", "민수", "서연", "하준", "예린"];

function demoDays(count: number): SlotDay[] {
  const start = parseDate("2026-10-29");
  return Array.from({ length: count }, (_, i) => {
    const date = formatDate(start + i);
    const [, month, day] = date.split("-").map(Number);
    const weekday = WEEKDAY_KO[weekdayOf(date)];
    return { label: `${month}/${day}`, weekday, fullLabel: `${month}월 ${day}일 ${weekday}요일` };
  });
}

function demoRespondents(dayCount: number, slotsPerDay: number): Respondent[] {
  return NAMES.map((name, p) => {
    const yes: number[] = [];
    for (let d = 0; d < dayCount; d++) {
      for (let s = 0; s < slotsPerDay; s++) {
        if ((s + d * 3 + p) % 14 < 8) yes.push(d * slotsPerDay + s);
      }
    }
    return { id: name, name, availability: { yes } };
  });
}

function intParam(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number(value ?? fallback);
  return Number.isInteger(n) ? Math.min(Math.max(n, min), max) : fallback;
}

export function SlotGridDemo() {
  const params = useSearchParams();
  const dayCount = intParam(params.get("days"), 5, 1, 31);
  const from = intParam(params.get("from"), 9, 0, 23);
  const to = intParam(params.get("to"), 23, from + 1, 24);
  const heatmap = params.get("mode") === "heatmap";
  const slotsPerDay = (to - from) * 2;

  const days = useMemo(() => demoDays(dayCount), [dayCount]);
  const [selected, setSelected] = useState<ReadonlySet<number>>(() => new Set());
  const cells = useMemo(() => {
    if (!heatmap) return [];
    const respondents = demoRespondents(dayCount, slotsPerDay);
    return buildHeatmap({ dayCount, slotsPerDay }, respondents).cells.map((c) => ({
      level: c.level,
      count: c.count,
      all: c.all,
      missing: respondents.filter((r) => !c.availableIds.includes(r.id)).map((r) => r.name),
    }));
  }, [heatmap, dayCount, slotsPerDay]);

  const total = dayCount * slotsPerDay;
  const full = selected.size === total;
  const common = { days, startMinutes: from * 60, slotsPerDay };

  return (
    <>
      <p className="text-caption text-text-subtle mb-3">
        {dayCount}일 × {slotsPerDay}칸 = {total}칸
      </p>
      {heatmap ? (
        <SlotGrid {...common} mode="heatmap" cells={cells} total={NAMES.length} />
      ) : (
        <>
          <button
            type="button"
            className="border-border-strong text-label mb-3 min-h-11 rounded-md border px-4"
            onClick={() => setSelected(full ? new Set() : new Set(Array.from({ length: total }, (_, i) => i)))}
          >
            {full ? "전부 지우기" : "전부 가능"}
          </button>
          <SlotGrid {...common} mode="input" value={selected} onChange={setSelected} />
          <p className="text-label mt-3" data-testid="count">
            선택 {selected.size}칸
          </p>
        </>
      )}
    </>
  );
}

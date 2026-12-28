// 모임 페이지의 날짜·시간 문구 (C-23)
import { parseDate, weekdayOf, WEEKDAYS, type Layout, type Weekday } from "@lomeone/core";

import type { Meet } from "@/data/api";

import type { SlotDay } from "./SlotGrid";

const DOW: Record<Weekday, string> = { mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일" };

const parts = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return { month: month!, day: day!, dow: DOW[weekdayOf(date)] };
};

/** "10월 29일 (수)" */
export function longDate(date: string): string {
  const { month, day, dow } = parts(date);
  return `${month}월 ${day}일 (${dow})`;
}

export function gridDays(meet: Meet, layout: Layout): SlotDay[] {
  return layout.days.map((value) => {
    if (meet.mode === "weekday") {
      const dow = DOW[value as Weekday];
      return { weekday: dow, fullLabel: `${dow}요일` };
    }
    const { month, day, dow } = parts(value);
    return { label: `${month}/${day}`, weekday: dow, fullLabel: `${month}월 ${day}일 ${dow}요일` };
  });
}

/** "10월 29일(수) ~ 31일(금)", 요일 모드는 "매주 화·목" */
export function dateSummary(meet: Meet): string {
  if (meet.mode === "weekday") return `매주 ${(meet.weekdays ?? []).map((d) => DOW[d]).join("·")}`;
  const dates = [...(meet.dates ?? [])].sort((a, b) => parseDate(a) - parseDate(b));
  if (dates.length === 0) return "";
  const from = parts(dates[0]!);
  const to = parts(dates.at(-1)!);
  const start = `${from.month}월 ${from.day}일(${from.dow})`;
  if (dates.length === 1) return start;
  const end = `${from.month === to.month ? "" : `${to.month}월 `}${to.day}일(${to.dow})`;
  return `${start} ~ ${end}`;
}

/** 공유 시트의 날짜 요약 (DESIGN-SPEC §3-3): "10/29" · "10/29~10/31" · "10/29~11/8 중 4일" · "매주 화·목" */
export function shareRange(meet: Meet): string {
  if (meet.mode === "weekday") {
    const picked = new Set(meet.weekdays);
    return `매주 ${WEEKDAYS.filter((d) => picked.has(d)).map((d) => DOW[d]).join("·")}`;
  }
  const dates = [...(meet.dates ?? [])].sort((a, b) => parseDate(a) - parseDate(b));
  if (dates.length === 0) return "";
  const md = (date: string) => {
    const { month, day } = parts(date);
    return `${month}/${day}`;
  };
  const first = dates[0]!;
  const last = dates.at(-1)!;
  if (dates.length === 1) return md(first);
  const gaps = parseDate(last) - parseDate(first) + 1 !== dates.length;
  return `${md(first)}~${md(last)}${gaps ? ` 중 ${dates.length}일` : ""}`;
}

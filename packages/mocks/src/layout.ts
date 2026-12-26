// 서버처럼 칸을 절대 키("날짜|요일:자정 기준 30분 칸")로 저장하고, 주고받을 때만 현재 레이아웃의 인덱스로 바꾼다.
// 그래서 모임을 수정해도 기존 응답이 다른 칸으로 밀리지 않는다.
import { parseTime, SLOT_MINUTES, slotsPerDay } from "@lomeone/core";

export interface Layout {
  /** dates[] 또는 weekdays[] (월→일) */
  days: readonly string[];
  /** 날짜만 모드는 null */
  time: { start: string; end: string } | null;
}

export function perDay(layout: Layout): number {
  return layout.time ? slotsPerDay(layout.time.start, layout.time.end) : 1;
}

export function cellCount(layout: Layout): number {
  return layout.days.length * perDay(layout);
}

const firstSlot = (layout: Layout) => (layout.time ? parseTime(layout.time.start) / SLOT_MINUTES : 0);

export function toKeys(layout: Layout, cells: readonly number[]): string[] {
  const n = perDay(layout);
  const offset = firstSlot(layout);
  return cells.map((c) => `${layout.days[Math.floor(c / n)]}:${offset + (c % n)}`);
}

export function toCells(layout: Layout, keys: Iterable<string>): number[] {
  const n = perDay(layout);
  const offset = firstSlot(layout);
  const out: number[] = [];
  for (const key of keys) {
    const [day = "", slot = ""] = key.split(":");
    const d = layout.days.indexOf(day);
    const s = Number(slot) - offset;
    if (d >= 0 && s >= 0 && s < n) out.push(d * n + s);
  }
  return out.sort((a, b) => a - b);
}

export const dayOf = (key: string): string => key.slice(0, key.indexOf(":"));

// 결과 화면 문구 (SCR-07)
import { slotMinutes, clockLabel } from "./slot-time";
import type { SlotDay } from "./SlotGrid";

/** "민수·서연" / "민수·서연 외 2명" */
export function nameList(names: readonly string[]): string {
  return `${names.slice(0, 2).join("·")}${names.length > 2 ? ` 외 ${names.length - 2}명` : ""}`;
}

/** "수 10/29 19:00–21:00", 요일 모드는 "매주 수 19:00–21:00" */
export function rangeLabel(day: SlotDay, startMinutes: number, startSlot: number, endSlot: number): string {
  const name = day.label ? `${day.weekday} ${day.label}` : `매주 ${day.weekday}`;
  const at = (slot: number) => clockLabel(slotMinutes(startMinutes, slot));
  return `${name} ${at(startSlot)}–${at(endSlot)}`;
}

/** 응답 시각 "10월 29일 19:02" (기기 시간대) */
export function answeredAt(iso: string): string {
  const at = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${at.getMonth() + 1}월 ${at.getDate()}일 ${two(at.getHours())}:${two(at.getMinutes())}`;
}

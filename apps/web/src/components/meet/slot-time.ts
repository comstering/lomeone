import { SLOT_MINUTES } from "@lomeone/core";

/** 격자의 `slot`번째 칸이 시작하는 시각(자정 기준 분). */
export function slotMinutes(startMinutes: number, slot: number): number {
  return startMinutes + slot * SLOT_MINUTES;
}

/** "19:30" */
export function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/** 스크린리더용 "오후 7시 30분" */
export function spokenTime(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${hour < 12 ? "오전" : "오후"} ${((hour + 11) % 12) + 1}시${rest ? ` ${rest}분` : ""}`;
}

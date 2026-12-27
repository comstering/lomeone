import { formatDate, parseDate, weekdayIndexOfDays } from "./civil";

export type QuickPick = "this-weekend" | "next-weekdays" | "next-weekend";

/** 빠른 날짜 선택(SCR-03). 주는 월요일에 시작하고 `today`보다 이른 날은 뺀다 */
export function quickDates(today: string, pick: QuickPick): string[] {
  const base = parseDate(today);
  const monday = base - weekdayIndexOfDays(base);
  const [from, to] = pick === "this-weekend" ? [5, 6] : pick === "next-weekdays" ? [7, 11] : [12, 13];
  const days = Array.from({ length: to - from + 1 }, (_, i) => monday + from + i);
  return days.filter((d) => d >= base).map(formatDate);
}

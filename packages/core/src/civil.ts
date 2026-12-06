// 달력 계산 (Date 객체 없이). 날짜는 "YYYY-MM-DD" 문자열, 시각은 분 단위 정수.

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const WEEKDAYS: readonly Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 1970-01-01부터의 일수 (Howard Hinnant의 days_from_civil) */
export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function civilFromDays(z0: number): { y: number; m: number; d: number } {
  const z = z0 + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

export function parseDate(date: string): number {
  const match = DATE_RE.exec(date);
  if (!match) throw new RangeError(`날짜 형식이 YYYY-MM-DD가 아니에요: ${date}`);
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
  const days = daysFromCivil(y, m, d);
  const back = civilFromDays(days);
  if (back.y !== y || back.m !== m || back.d !== d) throw new RangeError(`없는 날짜예요: ${date}`);
  return days;
}

export function formatDate(days: number): string {
  const { y, m, d } = civilFromDays(days);
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 0 = 월 … 6 = 일 */
export function weekdayIndexOfDays(days: number): number {
  // 1970-01-01은 목요일(3)
  return (((days + 3) % 7) + 7) % 7;
}

export function weekdayOf(date: string): Weekday {
  return WEEKDAYS[weekdayIndexOfDays(parseDate(date))] as Weekday;
}

/** `from`(포함) 이후 처음 오는 해당 요일의 날짜. 요일 모드 캘린더의 첫 회차 계산용. */
export function nextWeekdayOnOrAfter(from: string, weekday: Weekday): string {
  const days = parseDate(from);
  const target = WEEKDAYS.indexOf(weekday);
  return formatDate(days + ((target - weekdayIndexOfDays(days) + 7) % 7));
}

import { civilFromDays, parseDate, weekdayIndexOfDays } from "./civil";
import { parseTime } from "./slots";

/**
 * 캘린더 내보내기 (.ics, 구글 캘린더 링크).
 *
 * 시간대는 **고정 UTC 오프셋**으로만 다룬다 (결정: Asia/Seoul = +540분, 서머타임 없음).
 * 모든 시각을 UTC로 변환해 내보내므로 VTIMEZONE이 필요 없고,
 * 요일 반복의 BYDAY는 UTC 기준 요일로 보정한다. 서머타임 지역은 지원하지 않는다 (다국어 단계에서 재검토).
 */

export const KST_OFFSET_MINUTES = 540;

export type IcsWhen =
  /** 날짜만 모드의 "하루 종일" */
  | { kind: "allDay"; date: string }
  /** 날짜+시간 모드 (또는 날짜만 모드에서 시간을 고른 경우). end는 "24:00" 가능 */
  | { kind: "timed"; date: string; start: string; end: string }
  /** 요일 모드: firstDate(첫 회차) 요일로 매주 반복. firstDate는 `nextWeekdayOnOrAfter`로 구한다 */
  | { kind: "weekly"; firstDate: string; start: string; end: string };

export interface CalendarEvent {
  title: string;
  when: IcsWhen;
  /** 입력 날짜·시각(`when`)에 적용되는 UTC 오프셋(분). 한국 = 540 */
  utcOffsetMinutes: number;
  description?: string;
  location?: string;
}

export interface IcsOptions {
  /** 모임 ID 등 안정적인 값. 같은 모임을 다시 내려받으면 같은 UID여야 캘린더가 중복 추가하지 않는다 */
  uid: string;
  /** 생성 시각(UTC). 현재 시각은 호출 측이 넘긴다 — "2026-12-06T05:00:00Z" */
  dtstamp: string;
}

interface Resolved {
  startUtc: string; // 20261209T100000Z 또는 allDay면 20261209
  endUtc: string;
  allDay: boolean;
  byday?: string; // MO..SU (UTC 기준)
}

const ICS_DAY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

function pad(n: number, w = 2): string {
  return String(n).padStart(w, "0");
}

/** 로컬 날짜 + 자정 기준 분 → UTC 문자열 + UTC 요일 */
function toUtc(days: number, minutes: number, offset: number): { text: string; weekday: number } {
  const total = days * 1440 + minutes - offset;
  const utcDays = Math.floor(total / 1440);
  const rest = total - utcDays * 1440;
  const { y, m, d } = civilFromDays(utcDays);
  return {
    text: `${pad(y, 4)}${pad(m)}${pad(d)}T${pad(Math.floor(rest / 60))}${pad(rest % 60)}00Z`,
    weekday: weekdayIndexOfDays(utcDays),
  };
}

function dateOnlyText(days: number): string {
  const { y, m, d } = civilFromDays(days);
  return `${pad(y, 4)}${pad(m)}${pad(d)}`;
}

function resolve(event: CalendarEvent): Resolved {
  if (!Number.isInteger(event.utcOffsetMinutes) || Math.abs(event.utcOffsetMinutes) > 14 * 60) {
    throw new RangeError(`UTC 오프셋이 잘못됐어요: ${event.utcOffsetMinutes}`);
  }
  const { when, utcOffsetMinutes: offset } = event;
  if (when.kind === "allDay") {
    const days = parseDate(when.date);
    return { startUtc: dateOnlyText(days), endUtc: dateOnlyText(days + 1), allDay: true };
  }
  const days = parseDate(when.kind === "weekly" ? when.firstDate : when.date);
  const start = parseTime(when.start);
  const end = parseTime(when.end);
  if (end <= start) throw new RangeError(`끝나는 시간은 시작보다 늦어야 해요: ${when.start}~${when.end}`);
  const s = toUtc(days, start, offset);
  const e = toUtc(days, end, offset);
  return {
    startUtc: s.text,
    endUtc: e.text,
    allDay: false,
    ...(when.kind === "weekly" ? { byday: ICS_DAY[s.weekday] } : {}),
  };
}

function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

/** RFC 5545: 한 줄은 75옥텟 이하. 넘으면 CRLF + 공백으로 접는다. 문자 중간(UTF-8)에서 끊지 않는다. */
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const cp = ch.codePointAt(0) ?? 0;
    const size = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
      limit = 74; // 이어지는 줄은 앞의 공백 1옥텟을 쓴다
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function parseStamp(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(iso);
  if (!match) throw new RangeError(`dtstamp는 "YYYY-MM-DDTHH:mm:ssZ" 형식의 UTC여야 해요: ${iso}`);
  return `${match[1]}${match[2]}${match[3]}T${match[4]}${match[5]}${match[6]}Z`;
}

export function buildIcs(event: CalendarEvent, options: IcsOptions): string {
  if (!options.uid.trim()) throw new RangeError("uid가 비어 있어요");
  const r = resolve(event);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//lomeone//meet//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeText(options.uid)}@lomeone`,
    `DTSTAMP:${parseStamp(options.dtstamp)}`,
    r.allDay ? `DTSTART;VALUE=DATE:${r.startUtc}` : `DTSTART:${r.startUtc}`,
    r.allDay ? `DTEND;VALUE=DATE:${r.endUtc}` : `DTEND:${r.endUtc}`,
    ...(r.byday ? [`RRULE:FREQ=WEEKLY;BYDAY=${r.byday}`] : []),
    `SUMMARY:${escapeText(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** 구글 캘린더 "일정 추가" 링크. 요일 모드는 매주 반복 규칙을 함께 보낸다. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const r = resolve(event);
  const params = [
    ["action", "TEMPLATE"],
    ["text", event.title],
    ["dates", `${r.startUtc}/${r.endUtc}`],
    ...(event.description ? [["details", event.description]] : []),
    ...(event.location ? [["location", event.location]] : []),
    ...(r.byday ? [["recur", `RRULE:FREQ=WEEKLY;BYDAY=${r.byday}`]] : []),
  ] as const;
  const query = params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return `https://calendar.google.com/calendar/render?${query}`;
}

import { describe, expect, it } from "vitest";
import { civilFromDays, daysFromCivil, formatDate, nextWeekdayOnOrAfter, parseDate, weekdayOf } from "./civil";
import { buildIcs, googleCalendarUrl, KST_OFFSET_MINUTES, type CalendarEvent } from "./ics";

const opts = { uid: "abc123XYZ0", dtstamp: "2026-12-06T05:00:00Z" };
const kst = (when: CalendarEvent["when"], extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
  title: "팀플 회의",
  when,
  utcOffsetMinutes: KST_OFFSET_MINUTES,
  ...extra,
});
/** core에는 DOM 타입(URL)이 없으므로 쿼리를 직접 파싱한다 */
function parseUrl(href: string) {
  const [base = "", query = ""] = href.split("?");
  const params = new Map(
    query.split("&").map((kv) => {
      const [k = "", v = ""] = kv.split("=");
      return [decodeURIComponent(k), decodeURIComponent(v)] as const;
    }),
  );
  return { base, get: (k: string) => params.get(k) ?? null, has: (k: string) => params.has(k) };
}
const lines = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");

describe("civil", () => {
  it("알려진 날짜의 요일", () => {
    expect(weekdayOf("1970-01-01")).toBe("thu");
    expect(weekdayOf("2026-12-09")).toBe("wed");
    expect(weekdayOf("2024-02-29")).toBe("thu"); // 윤일
  });

  it("days ↔ civil 왕복 (윤년·세기 경계)", () => {
    for (const date of ["1999-12-31", "2000-02-29", "2100-03-01", "2026-12-06"]) {
      expect(formatDate(parseDate(date))).toBe(date);
    }
    expect(civilFromDays(daysFromCivil(2026, 1, 1))).toEqual({ y: 2026, m: 1, d: 1 });
  });

  it("잘못된 날짜는 거부", () => {
    expect(() => parseDate("2026-02-30")).toThrow(RangeError);
    expect(() => parseDate("2026-2-3")).toThrow(RangeError);
  });

  it("nextWeekdayOnOrAfter: 당일 포함, 다음 주로 넘어감", () => {
    expect(nextWeekdayOnOrAfter("2026-12-09", "wed")).toBe("2026-12-09");
    expect(nextWeekdayOnOrAfter("2026-12-09", "tue")).toBe("2026-12-15");
    expect(nextWeekdayOnOrAfter("2026-12-30", "fri")).toBe("2027-01-01");
  });
});

describe("buildIcs", () => {
  it("한국 시간 19:00~21:00 → UTC 10:00~12:00", () => {
    const ics = buildIcs(kst({ kind: "timed", date: "2026-12-09", start: "19:00", end: "21:00" }), opts);
    const l = lines(ics);
    expect(l).toContain("DTSTART:20261209T100000Z");
    expect(l).toContain("DTEND:20261209T120000Z");
    expect(l).toContain("SUMMARY:팀플 회의");
    expect(l).toContain("UID:abc123XYZ0@lomeone");
    expect(l).toContain("DTSTAMP:20261206T050000Z");
    expect(l.some((x) => x.startsWith("RRULE"))).toBe(false);
  });

  it("CRLF 줄바꿈, 끝에도 CRLF, VCALENDAR로 감싼다", () => {
    const ics = buildIcs(kst({ kind: "timed", date: "2026-12-09", start: "19:00", end: "21:00" }), opts);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("자정을 넘기는 변환: KST 00:30 → 전날 UTC 15:30", () => {
    const l = lines(buildIcs(kst({ kind: "timed", date: "2026-12-09", start: "00:30", end: "01:30" }), opts));
    expect(l).toContain("DTSTART:20261208T153000Z");
    expect(l).toContain("DTEND:20261208T163000Z");
  });

  it("24:00 종료 허용 (KST 23:00~24:00 → UTC 14:00~15:00)", () => {
    const l = lines(buildIcs(kst({ kind: "timed", date: "2026-12-09", start: "23:00", end: "24:00" }), opts));
    expect(l).toContain("DTSTART:20261209T140000Z");
    expect(l).toContain("DTEND:20261209T150000Z");
  });

  it("하루 종일: VALUE=DATE, 끝은 다음 날(미포함), 월말 넘김", () => {
    const l = lines(buildIcs(kst({ kind: "allDay", date: "2026-12-31" }), opts));
    expect(l).toContain("DTSTART;VALUE=DATE:20261231");
    expect(l).toContain("DTEND;VALUE=DATE:20270101");
  });

  it("요일 모드: 매주 반복, 수요일 19:00 KST → BYDAY=WE", () => {
    const l = lines(buildIcs(kst({ kind: "weekly", firstDate: "2026-12-09", start: "19:00", end: "21:00" }), opts));
    expect(l).toContain("RRULE:FREQ=WEEKLY;BYDAY=WE");
    expect(l).toContain("DTSTART:20261209T100000Z");
  });

  it("요일 모드: UTC로 변환하면 요일이 바뀌는 경우 BYDAY를 보정 (수 00:30 KST → 화 UTC)", () => {
    const l = lines(buildIcs(kst({ kind: "weekly", firstDate: "2026-12-09", start: "00:30", end: "02:00" }), opts));
    expect(l).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU");
    expect(l).toContain("DTSTART:20261208T153000Z");
  });

  it("다른 오프셋(-05:00)도 같은 방식으로 변환", () => {
    const l = lines(
      buildIcs({ title: "x", utcOffsetMinutes: -300, when: { kind: "timed", date: "2026-12-09", start: "22:00", end: "23:00" } }, opts),
    );
    expect(l).toContain("DTSTART:20261210T030000Z");
  });

  it("텍스트 이스케이프: 쉼표·세미콜론·역슬래시·줄바꿈", () => {
    const l = lines(
      buildIcs(kst({ kind: "allDay", date: "2026-12-09" }, { title: "a,b;c\\d", description: "줄1\n줄2" }), opts),
    );
    expect(l).toContain("SUMMARY:a\\,b\\;c\\\\d");
    expect(l).toContain("DESCRIPTION:줄1\\n줄2");
  });

  it("긴 한글 제목은 75옥텟에서 접히고, 문자 중간에서 끊기지 않으며, 펼치면 원문과 같다", () => {
    const title = "가".repeat(80); // 이어지는 줄이 한도(74옥텟)에 닿을 만큼 길게
    const ics = buildIcs(kst({ kind: "allDay", date: "2026-12-09" }, { title }), opts);
    const raw = ics.split("\r\n");
    const enc = (s: string) => [...s].reduce((n, ch) => n + (ch.codePointAt(0)! < 0x80 ? 1 : ch.codePointAt(0)! < 0x800 ? 2 : 3), 0);
    expect(raw.every((x) => enc(x) <= 75)).toBe(true);
    expect(raw.some((x) => x.startsWith(" "))).toBe(true);
    expect(lines(ics)).toContain(`SUMMARY:${title}`);
  });

  it("같은 입력이면 같은 출력 (순수성)", () => {
    const e = kst({ kind: "timed", date: "2026-12-09", start: "19:00", end: "21:00" });
    expect(buildIcs(e, opts)).toBe(buildIcs(e, opts));
  });

  it("잘못된 입력은 RangeError", () => {
    const t = (start: string, end: string) => kst({ kind: "timed", date: "2026-12-09", start, end });
    expect(() => buildIcs(t("21:00", "19:00"), opts)).toThrow(RangeError);
    expect(() => buildIcs(t("19:00", "19:00"), opts)).toThrow(RangeError);
    expect(() => buildIcs(t("19:00", "21:00"), { ...opts, dtstamp: "2026-12-06" })).toThrow(RangeError);
    expect(() => buildIcs(t("19:00", "21:00"), { ...opts, uid: " " })).toThrow(RangeError);
    expect(() => buildIcs({ ...t("19:00", "21:00"), utcOffsetMinutes: 9999 }, opts)).toThrow(RangeError);
  });
});

describe("googleCalendarUrl", () => {
  it("단발 일정: 제목·UTC 시각이 인코딩되어 들어간다", () => {
    const url = parseUrl(googleCalendarUrl(kst({ kind: "timed", date: "2026-12-09", start: "19:00", end: "21:00" })));
    expect(url.base).toBe("https://calendar.google.com/calendar/render");
    expect(url.get("action")).toBe("TEMPLATE");
    expect(url.get("text")).toBe("팀플 회의");
    expect(url.get("dates")).toBe("20261209T100000Z/20261209T120000Z");
    expect(url.has("recur")).toBe(false);
  });

  it("요일 모드는 recur를 보낸다", () => {
    const url = parseUrl(googleCalendarUrl(kst({ kind: "weekly", firstDate: "2026-12-09", start: "19:00", end: "21:00" })));
    expect(url.get("recur")).toBe("RRULE:FREQ=WEEKLY;BYDAY=WE");
  });

  it("하루 종일은 날짜만", () => {
    const url = parseUrl(googleCalendarUrl(kst({ kind: "allDay", date: "2026-12-09" }, { location: "강남역" })));
    expect(url.get("dates")).toBe("20261209/20261210");
    expect(url.get("location")).toBe("강남역");
  });
});

// 인메모리 상태를 가진 백엔드 흉내. 규칙의 근거는 packages/api/openapi.yaml v0.2.
import type { Schemas } from "@lomeone/api";
import { cellCount, dayOf, perDay, toCells, toKeys, type Layout } from "@lomeone/core";

import { MockProblem, invalid, type EditReason } from "./errors";
import * as input from "./input";
import type { Body, Mode, Weekday } from "./input";

type Meet = Schemas["Meet"];
type Response = Schemas["Response"];
type Confirmation = Schemas["Confirmation"];

const DAY_MS = 86_400_000;
export const MAX_RESPONSES = 100;
const RETENTION_DAYS = 90;

interface Settings {
  title: string;
  mode: Mode;
  dates: string[];
  weekdays: Weekday[];
  timeStart: string;
  timeEnd: string;
  deadline: string | null;
}

interface StoredConfirmation {
  keys: string[];
  startTime: string | null;
  endTime: string | null;
  previousKeys: string[] | null;
  confirmedAt: string;
}

interface StoredResponse {
  id: string;
  token: string;
  name: string;
  nameKey: string;
  yes: string[];
  maybe: string[];
  createdAt: string;
  updatedAt: string;
}

interface Record_ extends Settings {
  id: string;
  adminKey: string;
  timezone: string;
  confirmation: StoredConfirmation | null;
  responses: Map<string, StoredResponse>;
  layoutRev: number;
  meetRev: number;
  responseRev: number;
  createdAt: string;
  updatedAt: string;
  layoutChangedAt: string;
  /** 요일 모드 만료 기준. 응답을 지워도 앞당겨지지 않게 따로 둔다 */
  lastActivityAt: string;
}

export interface Credentials {
  adminKey?: string | null;
  responderToken?: string | null;
}

export interface MockStoreOptions {
  now?: () => Date;
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const TOKEN = /^[0-9A-Za-z]{22}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function random62(length: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => BASE62[b % 62]).join("");
}

function dateIn(timezone: string, at: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 그 시간대의 벽시계 시각(YYYY-MM-DD, HH:mm)을 epoch ms로 */
function zonedTime(date: string, time: string, timezone: string): number {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    dateStyle: "short",
    timeStyle: "medium",
  });
  const offset = (at: number) => Date.parse(`${format.format(at).replace(" ", "T")}Z`) - at;
  // 서머타임 경계를 위해 구한 시각의 오프셋으로 한 번 더 맞춘다
  return wall - offset(wall - offset(wall));
}

function lastDeadline(lastDate: string, timezone: string): number {
  return zonedTime(lastDate, "23:30", timezone);
}

const layoutOf = (s: Settings): Layout => ({
  days: s.mode === "weekday" ? s.weekdays : s.dates,
  time: s.mode === "date_only" ? null : { start: s.timeStart, end: s.timeEnd },
});

export class MockStore {
  private meets = new Map<string, Record_>();
  private tombstones = new Map<string, "expired" | "deleted">();
  readonly now: () => Date;

  constructor(options: MockStoreOptions = {}) {
    this.now = options.now ?? (() => new Date());
  }

  reset(): void {
    this.meets.clear();
    this.tombstones.clear();
  }

  /** 픽스처용: 정해진 ID로 지난 모임의 흔적을 남긴다 */
  bury(id: string, reason: "expired" | "deleted"): void {
    this.meets.delete(id);
    this.tombstones.set(id, reason);
  }

  // ---------- 모임 ----------

  create(body: Body, fixed: { id?: string; adminKey?: string } = {}): Schemas["CreateMeetResponse"] {
    const mode = input.mode(body);
    if (!mode) throw invalid("mode", "필수예요");
    const timezone = input.optionalString(body, "timezone");
    if (!timezone) throw invalid("timezone", "필수예요");
    try {
      dateIn(timezone, this.now());
    } catch {
      throw invalid("timezone", "알 수 없는 시간대예요");
    }

    const settings: Settings = {
      title: input.title(body) ?? "우리 모임",
      mode,
      dates: mode === "weekday" ? [] : (input.dates(body) ?? []),
      weekdays: mode === "weekday" ? (input.weekdays(body) ?? []) : [],
      timeStart: input.time(body, "timeStart") ?? "09:00",
      timeEnd: input.time(body, "timeEnd") ?? "22:00",
      deadline: input.deadline(body) ?? null,
    };
    this.checkSettings(settings, timezone, settings.dates);
    if (settings.deadline && !this.deadlineInRange(settings, timezone)) {
      throw invalid("deadline", "지금부터 1시간 뒤와 마지막 후보 날짜 사이여야 해요");
    }

    const at = this.now().toISOString();
    const meet: Record_ = {
      ...settings,
      id: fixed.id ?? random62(10),
      adminKey: fixed.adminKey ?? random62(22),
      timezone,
      confirmation: null,
      responses: new Map(),
      layoutRev: 1,
      meetRev: 1,
      responseRev: 0,
      createdAt: at,
      updatedAt: at,
      layoutChangedAt: at,
      lastActivityAt: at,
    };
    this.meets.set(meet.id, meet);
    return { meet: this.view(meet, "admin"), adminKey: meet.adminKey };
  }

  get(id: string, adminKey?: string | null): { meet: Meet; etag: string } {
    const record = this.find(id);
    const viewer = adminKey === record.adminKey ? "admin" : "participant";
    return {
      meet: this.view(record, viewer),
      etag: `W/"m${record.meetRev}-r${record.responseRev}-${this.status(record)}-${viewer}"`,
    };
  }

  update(id: string, credentials: Credentials, readBody: () => Body): Meet {
    const record = this.asAdmin(id, credentials);
    const body = readBody();
    const mode = input.mode(body) ?? record.mode;
    const patch: Settings = {
      title: input.title(body) ?? record.title,
      mode,
      dates: mode === "weekday" ? [] : (input.dates(body) ?? record.dates),
      weekdays: mode === "weekday" ? (input.weekdays(body) ?? record.weekdays) : [],
      timeStart: input.time(body, "timeStart") ?? record.timeStart,
      timeEnd: input.time(body, "timeEnd") ?? record.timeEnd,
      deadline: input.deadline(body) === undefined ? record.deadline : input.deadline(body)!,
    };
    if (Object.keys(body).length === 0) throw invalid("", "바꿀 값이 없어요");

    const before = layoutOf(record);
    const after = layoutOf(patch);
    const layoutChanged =
      patch.mode !== record.mode || JSON.stringify(before) !== JSON.stringify(after);
    const deadlineChanged = patch.deadline !== record.deadline;

    const deny = (reason: EditReason) =>
      new MockProblem("edit_not_allowed", { reason, meet: this.view(record, "admin") });
    if (after.days.length > 31) throw deny("date_limit_exceeded");
    if (record.confirmation && layoutChanged) throw deny("confirmed_locked");
    if (record.responses.size > 0 && layoutChanged) {
      if (patch.mode !== record.mode) throw deny("mode_locked");
      const locked = this.lockedDays(record);
      if ([...locked].some((d) => !after.days.includes(d))) throw deny("date_has_responses");
      if (before.time && after.time && (after.time.start > before.time.start || after.time.end < before.time.end)) {
        throw deny("time_range_shrink");
      }
    }
    // 지난 날짜는 새로 추가할 때만 거절한다
    this.checkSettings(patch, record.timezone, patch.dates.filter((d) => !record.dates.includes(d)));
    if (deadlineChanged && patch.deadline && !this.deadlineInRange(patch, record.timezone)) {
      throw deny("deadline_out_of_range");
    }
    // 날짜를 빼서 그대로 둔 마감이 마지막 날짜를 넘는 경우
    const lastDate = patch.dates.at(-1);
    const datesChanged = patch.dates.join() !== record.dates.join();
    if (!deadlineChanged && datesChanged && patch.deadline && lastDate) {
      if (Date.parse(patch.deadline) > lastDeadline(lastDate, record.timezone)) throw deny("deadline_out_of_range");
    }

    if (layoutChanged || deadlineChanged || patch.title !== record.title) {
      const at = this.now().toISOString();
      Object.assign(record, patch);
      this.touch(record, at);
      if (layoutChanged) Object.assign(record, { layoutRev: record.layoutRev + 1, layoutChangedAt: at });
    }
    return this.view(record, "admin");
  }

  remove(id: string, credentials: Credentials): void {
    this.asAdmin(id, credentials);
    this.bury(id, "deleted");
  }

  confirm(id: string, credentials: Credentials, readBody: () => Body): Meet {
    const record = this.asAdmin(id, credentials);
    const body = readBody();
    this.checkLayoutRev(record, input.layoutRev(body), "admin");

    const layout = layoutOf(record);
    const cells = input.cells(body, "cells");
    if (!cells || cells.length === 0) throw invalid("cells", "필수예요");
    input.checkCells(cells, cellCount(layout), "cells");
    const startTime = input.nullableString(body, "startTime") ?? null;
    const endTime = input.nullableString(body, "endTime") ?? null;

    if (record.mode === "date_only") {
      if (cells.length !== 1) throw invalid("cells", "날짜 하나만 확정할 수 있어요");
      const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (startTime !== null && !hhmm.test(startTime)) throw invalid("startTime", "HH:mm이어야 해요");
      if (endTime !== null && (!hhmm.test(endTime) || startTime === null || endTime <= startTime)) {
        throw invalid("endTime", "startTime보다 늦은 HH:mm이어야 해요");
      }
    } else {
      if (startTime !== null || endTime !== null) throw invalid("startTime", "날짜만 모드에서만 보내요");
      const n = perDay(layout);
      const first = cells[0]!;
      const oneRun = cells.every((c, i) => c === first + i && Math.floor(c / n) === Math.floor(first / n));
      if (!oneRun) throw invalid("cells", "하루 안의 연속된 구간이어야 해요");
    }

    const keys = toKeys(layout, cells);
    const current = record.confirmation;
    const same =
      current &&
      current.keys.join() === keys.join() &&
      current.startTime === startTime &&
      current.endTime === endTime;
    if (!same) {
      const at = this.now().toISOString();
      record.confirmation = {
        keys,
        startTime,
        endTime,
        previousKeys: current?.keys ?? null,
        confirmedAt: at,
      };
      this.touch(record, at);
    }
    return this.view(record, "admin");
  }

  cancelConfirmation(id: string, credentials: Credentials): Meet {
    const record = this.asAdmin(id, credentials);
    if (record.confirmation) {
      record.confirmation = null;
      this.touch(record, this.now().toISOString());
    }
    return this.view(record, "admin");
  }

  summary(id: string): Schemas["MeetSummary"] {
    const record = this.find(id);
    const meet = this.view(record, "participant");
    const content = {
      title: meet.title,
      status: meet.status,
      responseCount: record.responses.size,
      confirmation: meet.confirmation ?? null,
    };
    // FNV-1a. 내용이 바뀌면 값이 바뀌는 불투명 문자열이면 된다
    let hash = 0x811c9dc5;
    for (const ch of JSON.stringify(content)) hash = Math.imul(hash ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
    return {
      id: meet.id,
      mode: meet.mode,
      dates: meet.dates,
      weekdays: meet.weekdays,
      timeStart: meet.timeStart,
      timeEnd: meet.timeEnd,
      timezone: meet.timezone,
      ...content,
      version: hash.toString(36),
    };
  }

  // ---------- 응답 ----------

  list(id: string): { list: Schemas["ResponseList"]; etag: string } {
    const record = this.find(id);
    const layout = layoutOf(record);
    const stored = [...record.responses.values()].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    return {
      list: {
        layoutRev: record.layoutRev,
        responses: stored.map((r) => this.response(layout, r)),
        updatedAt: stored.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), record.createdAt),
      },
      etag: `W/"l${record.layoutRev}-r${record.responseRev}"`,
    };
  }

  putResponse(
    id: string,
    responderId: string,
    credentials: Credentials,
    readBody: () => Body,
  ): { response: Response; created: boolean } {
    const record = this.find(id);
    const token = credentials.responderToken;
    const existing = record.responses.get(responderId);
    if (!token || !TOKEN.test(token) || (existing && existing.token !== token)) {
      throw new MockProblem("forbidden");
    }
    this.checkWritable(record);
    const body = readBody();
    this.checkLayoutRev(record, input.layoutRev(body), "participant");
    if (!UUID.test(responderId)) throw invalid("responderId", "UUID여야 해요");

    const { name, key: nameKey } = input.name(body);
    const availability = input.asObject(body.availability === undefined ? {} : body.availability);
    const yes = input.cells(availability, "yes");
    const maybe = input.cells(availability, "maybe") ?? [];
    if (!yes) throw invalid("availability.yes", "필수예요");
    const layout = layoutOf(record);
    input.checkCells(yes, cellCount(layout), "availability.yes");
    input.checkCells(maybe, cellCount(layout), "availability.maybe");
    if (maybe.length > 0 && record.mode !== "date_only") {
      throw invalid("availability.maybe", "날짜만 모드에서만 써요");
    }
    if (maybe.some((c) => yes.includes(c))) throw invalid("availability.maybe", "yes와 겹칠 수 없어요");

    if ([...record.responses.values()].some((r) => r.id !== responderId && r.nameKey === nameKey)) {
      throw new MockProblem("name_taken");
    }
    if (!existing && record.responses.size >= MAX_RESPONSES) throw new MockProblem("meet_full");

    const next = { name, nameKey, yes: toKeys(layout, yes), maybe: toKeys(layout, maybe) };
    const unchanged =
      existing &&
      existing.name === name &&
      existing.yes.join() === next.yes.join() &&
      existing.maybe.join() === next.maybe.join();
    if (unchanged) return { response: this.response(layout, existing), created: false };

    const at = this.now().toISOString();
    const stored: StoredResponse = {
      id: responderId,
      token,
      ...next,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
    };
    record.responses.set(responderId, stored);
    record.responseRev += 1;
    record.lastActivityAt = at;
    return { response: this.response(layout, stored), created: !existing };
  }

  deleteResponse(id: string, responderId: string, credentials: Credentials): void {
    const record = this.find(id);
    const isAdmin = credentials.adminKey === record.adminKey;
    const existing = record.responses.get(responderId);
    if (!isAdmin) {
      const token = credentials.responderToken;
      if (!token || !TOKEN.test(token) || (existing && existing.token !== token)) {
        throw new MockProblem("forbidden");
      }
      if (existing) this.checkWritable(record);
    }
    if (record.responses.delete(responderId)) {
      record.responseRev += 1;
      record.lastActivityAt = this.now().toISOString();
    }
  }

  // ---------- 내부 ----------

  private find(id: string): Record_ {
    const gone = this.tombstones.get(id);
    if (gone) throw new MockProblem(gone);
    const record = this.meets.get(id);
    if (!record) throw new MockProblem("not_found");
    // 만료는 읽는 시점에 판정한다
    if (this.expiresAt(record) <= this.now().getTime()) {
      this.bury(id, "expired");
      throw new MockProblem("expired");
    }
    return record;
  }

  private asAdmin(id: string, { adminKey }: Credentials): Record_ {
    const record = this.find(id);
    if (adminKey !== record.adminKey) throw new MockProblem("forbidden");
    return record;
  }

  private touch(record: Record_, at: string): void {
    record.updatedAt = at;
    record.lastActivityAt = at;
    record.meetRev += 1;
  }

  private status(record: Record_): Meet["status"] {
    if (record.confirmation) return "confirmed";
    return record.deadline && Date.parse(record.deadline) <= this.now().getTime() ? "closed" : "open";
  }

  private checkWritable(record: Record_): void {
    const status = this.status(record);
    if (status === "confirmed") throw new MockProblem("meet_confirmed");
    if (status === "closed") throw new MockProblem("meet_closed");
  }

  private checkLayoutRev(record: Record_, rev: number, viewer: Meet["viewer"]): void {
    if (rev !== record.layoutRev) {
      throw new MockProblem("layout_changed", { meet: this.view(record, viewer) });
    }
  }

  private checkSettings(s: Settings, timezone: string, addedDates: readonly string[]): void {
    const days = layoutOf(s).days;
    if (days.length < 1) throw invalid(s.mode === "weekday" ? "weekdays" : "dates", "1개 이상 골라 주세요");
    if (days.length > 31) throw invalid("dates", "31일까지예요");
    const today = dateIn(timezone, this.now());
    if (addedDates.some((d) => d < today)) throw invalid("dates", "지난 날짜는 고를 수 없어요");
    if (s.mode !== "date_only" && s.timeEnd <= s.timeStart) throw invalid("timeEnd", "시작보다 늦어야 해요");
  }

  /** R-01-8: 지금+1시간 ~ 모임 시간대의 마지막 후보 날짜 23:30 (요일 모드는 4주) */
  private deadlineInRange(s: Settings, timezone: string): boolean {
    const at = Date.parse(s.deadline!);
    const min = this.now().getTime() + 3_600_000;
    if (at < min) return false;
    if (s.mode === "weekday") return at <= this.now().getTime() + 28 * DAY_MS;
    return at <= lastDeadline(s.dates[s.dates.length - 1]!, timezone);
  }

  /** F-20: 날짜 모드는 모임 시간대의 마지막 날짜 다음 날 00:00 + 90일, 요일 모드는 마지막 활동 + 90일 */
  private expiresAt(record: Record_): number {
    if (record.mode !== "weekday") {
      const last = record.dates[record.dates.length - 1]!;
      return zonedTime(addDays(last, RETENTION_DAYS + 1), "00:00", record.timezone);
    }
    return Date.parse(record.lastActivityAt) + RETENTION_DAYS * DAY_MS;
  }

  private lockedDays(record: Record_): Set<string> {
    return new Set([...record.responses.values()].flatMap((r) => [...r.yes, ...r.maybe].map(dayOf)));
  }

  private view(record: Record_, viewer: Meet["viewer"]): Meet {
    const layout = layoutOf(record);
    const locked = this.lockedDays(record);
    const c = record.confirmation;
    const confirmation: Confirmation | null = c && {
      cells: toCells(layout, c.keys),
      startTime: c.startTime,
      endTime: c.endTime,
      previous: c.previousKeys && { cells: toCells(layout, c.previousKeys) },
      confirmedAt: c.confirmedAt,
    };
    return {
      id: record.id,
      title: record.title,
      mode: record.mode,
      ...(record.mode === "weekday" ? { weekdays: record.weekdays } : { dates: record.dates }),
      ...(record.mode !== "date_only" && { timeStart: record.timeStart, timeEnd: record.timeEnd }),
      slotMinutes: 30,
      timezone: record.timezone,
      deadline: record.deadline,
      status: this.status(record),
      confirmation,
      viewer,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      expiresAt: new Date(this.expiresAt(record)).toISOString(),
      layoutRev: record.layoutRev,
      layoutChangedAt: record.layoutChangedAt,
      lockedDates: record.mode === "weekday" ? [] : record.dates.filter((d) => locked.has(d)),
      lockedWeekdays: record.mode === "weekday" ? record.weekdays.filter((d) => locked.has(d)) : [],
    };
  }

  private response(layout: Layout, r: StoredResponse): Response {
    const maybe = toCells(layout, r.maybe);
    return {
      id: r.id,
      name: r.name,
      availability: { yes: toCells(layout, r.yes), ...(maybe.length > 0 && { maybe }) },
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}

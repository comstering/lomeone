// 요청 본문 검사. 타입이 다르면 400, 값 규칙 위반은 422 (openapi.yaml).
import type { Schemas } from "@lomeone/api";

import { badRequest, invalid } from "./errors";

export type Mode = Schemas["Mode"];
export type Weekday = Schemas["Weekday"];

export const WEEKDAYS: readonly Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const MODES: readonly Mode[] = ["datetime", "date_only", "weekday"];

export type Body = Record<string, unknown>;

export function asObject(value: unknown): Body {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw badRequest("", "객체가 아니에요");
  return value as Body;
}

export function optionalString(body: Body, field: string): string | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (typeof v !== "string") throw badRequest(field, "문자열이 아니에요");
  return v;
}

export function nullableString(body: Body, field: string): string | null | undefined {
  return body[field] === null ? null : optionalString(body, field);
}

function optionalArray<T>(body: Body, field: string, itemType: "string" | "number"): T[] | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.some((x) => typeof x !== itemType)) throw badRequest(field, "배열 형식이 달라요");
  return v as T[];
}

export function title(body: Body): string | undefined {
  const raw = optionalString(body, "title");
  if (raw === undefined) return undefined;
  const value = raw.trim() || "우리 모임";
  if ([...value].length > 40) throw invalid("title", "40자까지예요");
  return value;
}

export function mode(body: Body): Mode | undefined {
  const v = optionalString(body, "mode");
  if (v !== undefined && !MODES.includes(v as Mode)) throw invalid("mode", "알 수 없는 모드예요");
  return v as Mode | undefined;
}

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(value);
}

export function dates(body: Body): string[] | undefined {
  const v = optionalArray<string>(body, "dates", "string");
  if (v === undefined) return undefined;
  if (!v.every(isDate)) throw invalid("dates", "날짜 형식이 아니에요");
  if (v.some((d, i) => i > 0 && d <= v[i - 1]!)) throw invalid("dates", "오름차순·중복 없음이어야 해요");
  return v;
}

/** 월→일 순으로 정렬해 돌려준다 */
export function weekdays(body: Body): Weekday[] | undefined {
  const v = optionalArray<Weekday>(body, "weekdays", "string");
  if (v === undefined) return undefined;
  if (v.length < 1 || v.some((d) => !WEEKDAYS.includes(d)) || new Set(v).size !== v.length) {
    throw invalid("weekdays", "요일을 1개 이상 겹치지 않게 골라 주세요");
  }
  return WEEKDAYS.filter((d) => v.includes(d));
}

export function time(body: Body, field: "timeStart" | "timeEnd"): string | undefined {
  const v = optionalString(body, field);
  if (v === undefined) return undefined;
  const ok = /^([01]\d|2[0-3]):(00|30)$/.test(v) || (field === "timeEnd" && v === "24:00");
  if (!ok) throw invalid(field, "30분 단위 HH:mm이어야 해요");
  return v;
}

const RFC3339 = /^\d{4}-\d{2}-\d{2}[Tt]([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?([Zz]|[+-]([01]\d|2[0-3]):[0-5]\d)$/;

/** 오프셋 있는 RFC 3339만 받고 UTC로 정규화한다 (같은 시각의 다른 표기는 같은 값) */
export function deadline(body: Body): string | null | undefined {
  const v = nullableString(body, "deadline");
  if (typeof v !== "string") return v;
  if (!RFC3339.test(v) || !isDate(v.slice(0, 10))) throw invalid("deadline", "시각 형식이 아니에요");
  return new Date(v).toISOString();
}

export function layoutRev(body: Body): number {
  const v = body.layoutRev;
  if (v === undefined) throw invalid("layoutRev", "필수예요");
  if (typeof v !== "number") throw badRequest("layoutRev", "숫자가 아니에요");
  return v;
}

export function cells(body: Body, field: string): number[] | undefined {
  return optionalArray<number>(body, field, "number");
}

/** 0 <= cell < total, 오름차순·중복 없음 */
export function checkCells(value: readonly number[], total: number, field: string): void {
  const bad = value.some(
    (c, i) => !Number.isInteger(c) || c < 0 || c >= total || (i > 0 && c <= value[i - 1]!),
  );
  if (bad) throw invalid(field, "격자 범위 안의 정렬된 고유 인덱스여야 해요");
}

// 제어·제로폭·양방향 제어 문자. ZWJ(U+200D)는 이모지 조합에 쓰여 허용한다.
const FORBIDDEN_IN_NAME = /[\p{Cc}\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/u;

/** 표시 이름과 중복 비교 키 */
export function name(body: Body): { name: string; key: string } {
  const raw = optionalString(body, "name");
  if (raw === undefined) throw invalid("name", "필수예요");
  if (FORBIDDEN_IN_NAME.test(raw)) throw invalid("name", "쓸 수 없는 문자가 있어요");
  const clean = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ");
  const value = clean(raw);
  const length = [...value].length;
  // ZWJ만 다른 이름은 눈에 같아 보여서 비교 키에서는 뺀다
  // 공백 정리보다 먼저 빼야 ZWJ 옆 공백이 키에 남지 않는다
  const key = clean(raw.replaceAll("\u200d", "")).toLowerCase();
  if (key.length < 1 || length > 20) throw invalid("name", "1~20자로 써 주세요");
  return { name: value, key };
}

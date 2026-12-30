"use client";

import type { Schemas } from "@lomeone/api";
import { quickDates, WEEKDAYS, type QuickPick, type Weekday } from "@lomeone/core";
import { useState } from "react";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/data/api";

import { Calendar, DOW_KO, MAX_DATES, WeekdayToggles } from "./DatePicker";

// C-29 (SCR-03). 랜딩(SCR-02)에서도 같은 폼을 쓴다
export type CreateMeetBody = Schemas["CreateMeetRequest"];

const DEFAULT_TITLE = "우리 모임";
const TITLE_MAX = 40;
const time = (half: number) => `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;
/** 00:00 … 24:00 */
const TIMES = Array.from({ length: 49 }, (_, i) => time(i));

const QUICK: [QuickPick, string][] = [
  ["this-weekend", "이번 주말"],
  ["next-weekdays", "다음 주 평일"],
  ["next-weekend", "다음 주말"],
];

function Segmented<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="bg-bg-subtle border-border rounded-md grid auto-cols-fr grid-flow-col gap-[2px] border p-[2px]">
      {options.map((option) => (
        <label key={option.value} className={cx("cursor-pointer", option.disabled && "cursor-not-allowed opacity-50")}>
          <input
            type="radio"
            className="peer sr-only"
            name={name}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span className="text-text-muted peer-checked:bg-surface peer-checked:text-text peer-checked:shadow-card peer-checked:inset-ring peer-checked:inset-ring-seg-on-ring peer-focus-visible:outline-focus-ring grid min-h-11 place-items-center rounded-[9px] text-[15px] font-semibold peer-focus-visible:outline-2">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}

function errorText(error: ApiError): string {
  if (error.kind === "network") return "연결이 불안정해요. 입력한 내용은 그대로 있어요.";
  if (error.kind === "rate_limited") return "요청이 너무 많아요. 잠시 뒤에 다시 보내 주세요.";
  return "링크를 만들지 못했어요. 입력한 내용은 그대로 있어요.";
}

export function MeetCreateForm({
  today,
  timezone,
  source,
  create,
}: {
  today: string;
  timezone: string;
  source: CreateMeetBody["source"];
  create: (body: CreateMeetBody) => Promise<void>;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [mode, setMode] = useState<"datetime" | "date_only">("datetime");
  const [by, setBy] = useState<"date" | "weekday">("date");
  const [dates, setDates] = useState<ReadonlySet<string>>(new Set());
  const [weekdays, setWeekdays] = useState<ReadonlySet<Weekday>>(new Set());
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("22:00");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ApiError>();

  const dow = by === "weekday";
  const allDay = !dow && mode === "date_only";
  const titleLength = [...title].length;

  const missing = (dow ? weekdays.size : dates.size) === 0;
  const pickOne = dow ? "요일을 하나 이상 골라 주세요" : "날짜를 하나 이상 골라 주세요";
  const reason = missing
    ? pickOne
    : !allDay && to <= from
      ? "끝나는 시간은 시작 시간보다 늦어야 해요"
      : titleLength > TITLE_MAX
        ? `모임 이름은 ${TITLE_MAX}자까지예요`
        : null;

  const toggleDate = (date: string, on: boolean) => {
    if (on && !dates.has(date) && dates.size >= MAX_DATES) {
      toast(`날짜는 최대 ${MAX_DATES}일까지 고를 수 있어요`);
      return false;
    }
    setDates((prev) => {
      // 렌더 전에 여러 칸이 한꺼번에 들어오면 위의 검사는 옛 개수를 본다
      if (on && !prev.has(date) && prev.size >= MAX_DATES) return prev;
      const next = new Set(prev);
      if (on) next.add(date);
      else next.delete(date);
      return next;
    });
  };

  const pickQuick = (pick: QuickPick) => {
    const next = new Set([...dates, ...quickDates(today, pick)]);
    if (next.size > MAX_DATES) toast(`날짜는 최대 ${MAX_DATES}일까지 고를 수 있어요`);
    else setDates(next);
  };

  const toggleWeekday = (day: Weekday, on: boolean) =>
    setWeekdays((prev) => {
      const next = new Set(prev);
      if (on) next.add(day);
      else next.delete(day);
      return next;
    });

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (sending) return;
    if (reason) {
      toast(reason);
      return;
    }
    // 생성 타입은 기본값이 있는 timeStart·timeEnd를 필수로 보지만 날짜만 모드에는 보내지 않는다 (openapi)
    const body = {
      title: title.trim() || DEFAULT_TITLE,
      mode: dow ? "weekday" : mode,
      timezone,
      source,
      ...(dow ? { weekdays: WEEKDAYS.filter((d) => weekdays.has(d)) } : { dates: [...dates].sort() }),
      ...(!allDay && { timeStart: from, timeEnd: to }),
    } as CreateMeetBody;
    setSending(true);
    setError(undefined);
    try {
      await create(body);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("server"));
      setSending(false);
    }
  };

  // 고른 것이 없을 때의 안내도 같은 자리에 둔다 (DESIGN-SPEC §3-1)
  const summary = missing
    ? pickOne
    : dow
      ? `매주 ${WEEKDAYS.flatMap((d, i) => (weekdays.has(d) ? [DOW_KO[i]] : [])).join("·")}`
      : `${dates.size}일 선택됨`;

  const select = (label: string, value: string, options: string[], onChange: (v: string) => void) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="bg-surface text-text border-border-strong rounded-md focus:border-focus-ring focus:outline-focus-ring min-h-[48px] w-full border px-4 text-[16px] focus:outline-2 focus:outline-offset-0"
    >
      {options.map((t) => (
        <option key={t}>{t}</option>
      ))}
    </select>
  );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3 lg:gap-6">
      <TextField
        label="모임 이름"
        name="title"
        value={title}
        placeholder={DEFAULT_TITLE}
        autoComplete="off"
        spellCheck={false}
        counter={titleLength >= 30 ? { count: titleLength, max: TITLE_MAX } : undefined}
        error={titleLength > TITLE_MAX ? `모임 이름은 ${TITLE_MAX}자까지예요` : undefined}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Segmented
        name="mode"
        label="모드"
        value={mode}
        onChange={setMode}
        options={[
          { value: "datetime", label: "날짜+시간" },
          // 1단계의 요일 모드는 날짜만을 함께 고를 수 없다 (PRD D-37)
          { value: "date_only", label: "날짜만", disabled: dow },
        ]}
      />

      <section className="flex flex-col gap-2 lg:gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-label">언제 중에 고를까요?</h2>
          <div className="w-[168px] flex-none">
            <Segmented
              name="by"
              label="날짜 방식"
              value={by}
              onChange={(value) => {
                setBy(value);
                if (value === "weekday") setMode("datetime");
              }}
              options={[
                { value: "date", label: "날짜로" },
                { value: "weekday", label: "요일로" },
              ]}
            />
          </div>
        </div>
        {dow ? (
          <>
            <WeekdayToggles selected={weekdays} onChange={toggleWeekday} />
            <p aria-live="polite" className="text-text-muted text-[14px] leading-[20px] font-semibold">
              {summary}
            </p>
          </>
        ) : (
          <>
            <Calendar today={today} selected={dates} onChange={toggleDate} summary={summary} />
            <div role="group" aria-label="빠른 날짜 선택" className="flex flex-wrap gap-2">
              {QUICK.map(([pick, label]) => (
                <button
                  key={pick}
                  type="button"
                  className="border-border-strong bg-surface rounded-pill hover:bg-bg-subtle min-h-11 cursor-pointer border px-[14px] text-[14px] leading-[20px] font-semibold whitespace-nowrap"
                  onClick={() => pickQuick(pick)}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {!allDay && (
        <section className="flex flex-col gap-2">
          <h2 className="text-label">몇 시 사이에?</h2>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {select("시작 시간", from, TIMES.slice(0, -1), setFrom)}
            <span aria-hidden="true">~</span>
            {select("종료 시간", to, TIMES.slice(1), setTo)}
          </div>
          {to <= from && (
            <p role="alert" className="text-caption text-danger font-medium">
              끝나는 시간은 시작 시간보다 늦어야 해요
            </p>
          )}
          <p className="text-caption text-text-subtle">끝나는 시간은 24:00까지 고를 수 있어요</p>
        </section>
      )}

      {error && (
        <Banner
          tone="error"
          action={
            <Button size="sm" onClick={() => void submit()}>
              다시 보내기
            </Button>
          }
        >
          {errorText(error)}
        </Banner>
      )}

      {/* C-31: 모바일은 하단 고정, ≥1024px는 흐름 안 */}
      <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-[10px] pb-[calc(10px+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <div className="mx-auto max-w-[560px]">
          <Button type="submit" variant="primary" size="lg" block loading={sending} inactive={Boolean(reason)}>
            {sending ? "만드는 중" : "링크 만들기"}
          </Button>
        </div>
      </div>
    </form>
  );
}

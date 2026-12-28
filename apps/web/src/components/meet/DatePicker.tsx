"use client";

import { formatDate, parseDate, weekdayIndexOfDays, WEEKDAYS, type Weekday } from "@lomeone/core";
import { useRef, useState, useSyncExternalStore } from "react";

import { cx } from "@/components/ui/cx";

// C-05. 탭으로 고르고, 누른 채 끌면 지나간 날을 같은 상태로 맞춘다
export const DOW_KO = ["월", "화", "수", "목", "금", "토", "일"];
export const MAX_DATES = 31;

const WIDE = "(min-width: 1024px)";
function subscribeWide(change: () => void) {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
}
const isWide = () => window.matchMedia?.(WIDE).matches ?? false;

const dayAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]")?.dataset.day;

/** 누르거나 끄는 동안의 칸 처리. `set`은 상태를 on으로 맞추고, 받아들이지 않으면 false를 준다 */
function useDragToggle(isOn: (key: string) => boolean, set: (key: string, on: boolean) => boolean | void) {
  const drag = useRef<boolean | null>(null);
  const pressed = useRef<string | null>(null);

  // 거절되면 이번 끌기는 끝낸다. 안 그러면 움직일 때마다 같은 안내가 다시 뜬다
  const apply = (key: string, on: boolean) => {
    if (set(key, on) === false) drag.current = null;
  };

  // 달력 밖에서 손을 떼는 것도 알아야 해서 window에서 듣는다
  const listen = () => {
    const end = (e: PointerEvent) => {
      drag.current = null;
      // 누른 칸이 아닌 곳에서 끝나면 click이 오지 않는다. 남겨 두면 다음 click 하나를 삼킨다
      if (e.type === "pointercancel" || dayAt(e.clientX, e.clientY) !== pressed.current) pressed.current = null;
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  return {
    container: {
      onPointerMove(e: React.PointerEvent) {
        if (drag.current === null) return;
        // 터치는 누른 칸에 포인터가 붙어 있어 좌표로 찾는다
        const key = dayAt(e.clientX, e.clientY);
        if (key && isOn(key) !== drag.current) apply(key, drag.current);
      },
    },
    day: (key: string, disabled?: boolean) => ({
      "data-day": disabled ? undefined : key,
      "aria-disabled": disabled || undefined,
      "aria-pressed": isOn(key),
      onPointerDown(e: React.PointerEvent) {
        if (disabled || e.button !== 0) return;
        pressed.current = key;
        drag.current = !isOn(key);
        listen();
        apply(key, drag.current);
      },
      // 키보드·스크린리더는 click만 온다. 포인터로 누른 뒤의 click은 이미 처리했다
      onClick() {
        const handled = pressed.current === key;
        pressed.current = null;
        if (!handled && !disabled) set(key, !isOn(key));
      },
      onKeyDown() {
        pressed.current = null;
      },
    }),
  };
}

const dayClass =
  "relative grid min-w-0 cursor-pointer touch-none place-items-center text-[15px] font-medium select-none aria-pressed:text-accent-fg aria-pressed:font-bold aria-disabled:pointer-events-none aria-disabled:text-text-subtle aria-disabled:opacity-45";
// 탭 영역은 칸 전체, 보이는 동그라미(40px)는 ::before
const circle =
  "isolate before:absolute before:inset-y-[2px] before:left-1/2 before:-z-10 before:w-10 before:max-w-full before:-translate-x-1/2 before:rounded-pill aria-pressed:before:bg-accent not-aria-pressed:hover:before:bg-bg-subtle";

export function Calendar({
  today,
  selected,
  onChange,
  summary,
}: {
  today: string;
  selected: ReadonlySet<string>;
  onChange: (date: string, on: boolean) => boolean | void;
  /** 달력 머리 둘째 줄: 고른 수 또는 안내 */
  summary: string;
}) {
  const [page, setPage] = useState(0);
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);
  const toggle = useDragToggle((d) => selected.has(d), onChange);

  const now = parseDate(today);
  const span = wide ? 35 : 14;
  const first = now + page * 14;
  const label = (days: number) => {
    const [, m, d] = formatDate(days).split("-").map(Number);
    return `${m}월 ${d}일`;
  };

  const nav = "grid size-11 cursor-pointer place-items-center rounded-pill text-[22px] hover:bg-bg-subtle disabled:cursor-default disabled:opacity-30";

  return (
    <div className="lg:bg-surface lg:border-border lg:rounded-lg lg:border lg:p-3">
      <div className="flex items-center justify-between">
        <button type="button" className={nav} aria-label="이전 2주" disabled={page === 0} onClick={() => setPage(page - 1)}>
          ‹
        </button>
        <div className="flex min-w-0 flex-col items-center text-center">
          <strong className="text-[15px] leading-[22px]">
            {label(first)} ~ {label(first + span - 1)}
          </strong>
          <span aria-live="polite" className="text-text-muted text-[14px] leading-[20px] font-semibold">
            {summary}
          </span>
        </div>
        <button type="button" className={nav} aria-label="다음 2주" onClick={() => setPage(page + 1)}>
          ›
        </button>
      </div>
      <div aria-hidden="true" className="text-text-subtle grid grid-cols-7 text-center text-[12px] leading-[16px] font-semibold">
        {DOW_KO.map((d) => (
          <span key={d} className="py-[2px]">
            {d}
          </span>
        ))}
      </div>
      <div role="group" aria-label="후보 날짜" className="grid grid-cols-7 lg:gap-y-1" {...toggle.container}>
        {Array.from({ length: weekdayIndexOfDays(first) }, (_, i) => (
          <span key={`pad${i}`} />
        ))}
        {Array.from({ length: span }, (_, i) => {
          const days = first + i;
          const date = formatDate(days);
          return (
            <button
              key={date}
              type="button"
              className={cx(dayClass, circle, "rounded-pill h-11")}
              aria-label={`${label(days)} ${DOW_KO[weekdayIndexOfDays(days)]}요일`}
              aria-current={days === now ? "date" : undefined}
              {...toggle.day(date, days < now)}
            >
              {Number(date.slice(8))}
              {days === now && <span aria-hidden="true" className="rounded-pill absolute bottom-[5px] size-1 bg-current" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WeekdayToggles({
  selected,
  onChange,
}: {
  selected: ReadonlySet<Weekday>;
  onChange: (day: Weekday, on: boolean) => void;
}) {
  const toggle = useDragToggle((d) => selected.has(d as Weekday), (d, on) => onChange(d as Weekday, on));
  return (
    <div role="group" aria-label="요일" className="grid grid-cols-7 gap-[3px]" {...toggle.container}>
      {WEEKDAYS.map((day, i) => (
        <button
          key={day}
          type="button"
          className={cx(dayClass, "border-border-strong rounded-md h-12 border aria-pressed:border-accent aria-pressed:bg-accent")}
          aria-label={`${DOW_KO[i]}요일`}
          {...toggle.day(day)}
        >
          {DOW_KO[i]}
        </button>
      ))}
    </div>
  );
}

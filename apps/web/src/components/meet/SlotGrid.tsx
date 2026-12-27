"use client";

// C-08 SlotGrid (DESIGN-SPEC §4, PRD SCR-06·SCR-07).
// 성능 구조: 드래그 중에는 React 상태를 바꾸지 않고 오버레이·말풍선 DOM만 고친다. 선택은 손을 뗄 때 한 번 반영하고,
// 행(memo)은 그 행의 값이 바뀐 때만 다시 그린다.
import { applyCells, dayCells, rectBetween, rectCells, toCell, type GridPoint, type GridRect } from "@lomeone/core";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clockLabel, slotMinutes, spokenTime } from "./slot-time";
import "./slot-grid.css";

export interface SlotDay {
  /** 헤더 윗줄. 예: "10/29" (요일 모드에서는 비운다) */
  label?: string;
  /** 헤더 아랫줄·말풍선. 예: "수" */
  weekday: string;
  /** 스크린리더용. 예: "10월 29일 수요일" */
  fullLabel: string;
}

export interface SlotHeatCell {
  level: number;
  count: number;
  all: boolean;
  /** 빠지는 사람 이름 (말풍선) */
  missing: readonly string[];
}

interface CommonProps {
  /** 렌더마다 새 배열을 만들지 말고 참조를 유지한다 (행 memo가 깨진다) */
  days: readonly SlotDay[];
  /** 첫 칸의 시작 시각(자정 기준 분) */
  startMinutes: number;
  slotsPerDay: number;
  /** 처음에 이 칸이 보이도록 스크롤 */
  initialScrollSlot?: number;
}

export type SlotGridProps = CommonProps &
  (
    | {
        mode: "input";
        value: ReadonlySet<number>;
        onChange: (next: Set<number>) => void;
        /** "다른 사람 보기": 내 칸 아래에 깔리는 다른 사람 응답 */
        others?: readonly SlotHeatCell[];
        /** 그리드 위 도구 줄. 넘김 버튼이 같은 줄에 붙는다 (줄을 따로 쓰면 낮은 화면에서 8행이 안 보인다) */
        toolbar?: React.ReactNode;
        /** 보이는 날짜 범위("1–5 / 8일")를 밖에서 보여 줄 때. 주지 않으면 넘김 버튼 사이에 쓴다 */
        onRange?: (range: string | null) => void;
      }
    | {
        mode: "heatmap";
        cells: readonly SlotHeatCell[];
        total: number;
        /** 흐리게 할 칸 (응답자 한 명만 보기) */
        dim?: ReadonlySet<number>;
        /** 테두리로 강조할 칸 (추천 구간) */
        outline?: ReadonlySet<number>;
        /** 이 칸이 보이도록 스크롤. 값이 바뀔 때마다 */
        reveal?: { cell: number };
      }
  );

const ROW_HEIGHT = 32;
const EDGE = 48; // 자동 스크롤 가장자리
const SCROLL_STEP = 8; // px/프레임
const SCROLL_SLOP = 8; // 이만큼 움직이기 전에는 탭으로 본다 (가장자리 칸 탭이 자동 스크롤로 번지지 않게)

/** 말풍선이 화면 옆으로 잘리지 않게 가운데 좌표를 안쪽으로 당긴다 */
const inViewport = (x: number, half: number) => Math.min(Math.max(x, half), Math.max(half, window.innerWidth - half));

interface Drag {
  pointerId: number;
  anchor: GridPoint;
  current: GridPoint;
  paint: boolean;
  x: number;
  y: number;
  startY: number;
}

interface KeyRange {
  anchor: GridPoint;
  paint: boolean;
}

interface RowProps {
  slot: number;
  days: readonly SlotDay[];
  startMinutes: number;
  slotsPerDay: number;
  input: boolean;
  /** 이 행의 칸 상태. 바뀐 행만 다시 그리기 위한 문자열 */
  state: string;
  total: number;
  focusDay: number; // 이 행에 roving tabindex가 있으면 날짜 번호, 없으면 -1
}

const Row = memo(function Row({ slot, days, startMinutes, slotsPerDay, input, state, total, focusDay }: RowProps) {
  const minutes = slotMinutes(startMinutes, slot);
  const onHour = minutes % 60 === 0;
  const values = state.split(",");
  return (
    <div className="sg-row" role="row">
      <div className="sg-axis" role="rowheader" aria-label={spokenTime(minutes)}>
        {onHour ? `${minutes / 60}시` : ""}
      </div>
      {days.map((day, d) => {
        const value = values[d] ?? "";
        // input: "칠함|다른 사람 단계|인원", heatmap: "단계/인원"
        const [on, other, others] = value.split("|");
        const [level, count, mark] = value.split("/");
        return (
          <div
            key={d}
            className="sg-cell"
            role="gridcell"
            tabIndex={focusDay === d ? 0 : -1}
            data-cell={toCell(d, slot, slotsPerDay)}
            data-hour={onHour || undefined}
            data-heat={input ? undefined : level}
            data-dim={mark === "d" || undefined}
            data-hl={mark === "o" || undefined}
            data-other={input ? other : undefined}
            aria-selected={input ? on === "1" : undefined}
            aria-label={`${day.fullLabel} ${spokenTime(minutes)}${
              input ? (others ? `, 다른 사람 ${others}명 가능` : "") : `, ${count}/${total}명 가능`
            }`}
          />
        );
      })}
    </div>
  );
});

export function SlotGrid(props: SlotGridProps) {
  const { days, startMinutes, slotsPerDay, initialScrollSlot } = props;
  const input = props.mode === "input";
  const grid = { dayCount: days.length, slotsPerDay };

  const scrollRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const rangeRef = useRef<KeyRange | null>(null);
  const frameRef = useRef(0);
  const scrollFrameRef = useRef(0);

  const [focus, setFocus] = useState<GridPoint>({ day: 0, slot: 0 });
  const [announce, setAnnounce] = useState("");
  const [tip, setTip] = useState<{ cell: number; x: number; y: number } | null>(null);
  /** 날짜가 화면보다 많을 때 보이는 범위. 다 보이면 null */
  const [page, setPage] = useState<{ first: number; size: number } | null>(null);
  // 날짜·시간이 바뀌어도 포커스 칸이 격자 안에 있게
  const focusDay = Math.min(focus.day, days.length - 1);
  const focusSlot = Math.min(focus.slot, slotsPerDay - 1);

  const cellElement = useCallback(
    (point: GridPoint) =>
      bodyRef.current?.querySelector<HTMLElement>(`[data-cell="${toCell(point.day, point.slot, slotsPerDay)}"]`) ?? null,
    [slotsPerDay],
  );

  const rangeParts = (rect: GridRect) => {
    const from = days[rect.dayFrom]?.weekday ?? "";
    const to = rect.dayTo > rect.dayFrom ? `–${days[rect.dayTo]?.weekday ?? ""}` : "";
    return {
      day: `${from}${to}`,
      start: clockLabel(slotMinutes(startMinutes, rect.slotFrom)),
      end: clockLabel(slotMinutes(startMinutes, rect.slotTo + 1)),
    };
  };

  const cellCountOf = (rect: GridRect) => (rect.dayTo - rect.dayFrom + 1) * (rect.slotTo - rect.slotFrom + 1);

  const showPreview = (rect: GridRect, paint: boolean) => {
    const preview = previewRef.current;
    const first = cellElement({ day: rect.dayFrom, slot: rect.slotFrom });
    const last = cellElement({ day: rect.dayTo, slot: rect.slotTo });
    if (!preview || !first || !last) return;
    // 읽기를 먼저 모두 하고 쓴다 (강제 리플로 방지)
    const left = first.offsetLeft;
    const top = rect.slotFrom * ROW_HEIGHT;
    const width = last.offsetLeft + last.offsetWidth - left;
    preview.dataset.erase = String(!paint);
    preview.style.display = "block";
    preview.style.transform = `translate(${left}px, ${top}px)`;
    preview.style.width = `${width}px`;
    preview.style.height = `${(rect.slotTo - rect.slotFrom + 1) * ROW_HEIGHT}px`;
  };

  const hideOverlays = () => {
    if (previewRef.current) previewRef.current.style.display = "none";
    bodyRef.current?.removeAttribute("data-range");
    if (bubbleRef.current) bubbleRef.current.style.display = "none";
  };

  /** 고정 날짜 헤더의 아래쪽 y. 그 위의 칸은 가려져 있다. */
  const headerBottomOf = (view: DOMRect) =>
    view.top + (bodyRef.current?.previousElementSibling?.getBoundingClientRect().height ?? 0);

  /**
   * 화면 좌표 → 칸. 안 보이는 칸은 고르지 않고 보이는 가장자리 칸으로 고정한다.
   * 가로로는 절반 이상 보이는 날짜까지만 고른다. 시작 칸의 날짜(anchorDay)는 조금만 보여도 고를 수 있다.
   */
  const pointAt = (x: number, y: number, anchorDay: number): GridPoint | null => {
    const scroller = scrollRef.current;
    const body = bodyRef.current;
    const first = cellElement({ day: 0, slot: 0 });
    if (!scroller || !body || !first) return null;
    const bodyRect = body.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    // offsetWidth는 정수로 반올림돼 열이 많을수록 경계가 어긋난다
    const colWidth = first.getBoundingClientRect().width;
    const columnsLeft = bodyRect.left + first.offsetLeft;
    const viewLeft = view.left + first.offsetLeft; // 왼쪽에 고정된 시간축 너머부터 보인다
    const visibleX = Math.min(Math.max(x, viewLeft), view.right);
    const visibleY = Math.min(Math.max(y, headerBottomOf(view) + 1), view.bottom - 2);
    const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
    const lastDay = days.length - 1;
    const minDay = clamp(Math.ceil((viewLeft - columnsLeft) / colWidth - 0.5), 0, lastDay);
    const maxDay = clamp(Math.floor((view.right - columnsLeft) / colWidth - 0.5), minDay, lastDay);
    const day = clamp(Math.floor((visibleX - columnsLeft) / colWidth), 0, lastDay);
    return {
      day: day === anchorDay ? day : clamp(day, minDay, maxDay),
      slot: clamp(Math.floor((visibleY - bodyRect.top) / ROW_HEIGHT), 0, slotsPerDay - 1),
    };
  };

  const paintDrag = () => {
    frameRef.current = 0;
    const drag = dragRef.current;
    if (!drag) return;
    drag.current = pointAt(drag.x, drag.y, drag.anchor.day) ?? drag.current;
    const rect = rectBetween(drag.anchor, drag.current);
    showPreview(rect, drag.paint);
    const bubble = bubbleRef.current;
    if (bubble) {
      const { day, start, end } = rangeParts(rect);
      bubble.textContent = `${day} ${start}–${end}`;
      bubble.style.display = "block";
      bubble.style.left = `${inViewport(drag.x, bubble.offsetWidth / 2)}px`;
      bubble.style.top = `${drag.y}px`;
    }
  };

  const autoScroll = () => {
    scrollFrameRef.current = 0;
    const drag = dragRef.current;
    const scroller = scrollRef.current;
    if (!drag || !scroller) return;
    const view = scroller.getBoundingClientRect();
    // 가장자리 쪽으로 세로로 끌었을 때만 스크롤한다 (가장자리 줄에서 옆으로 끌거나 탭이 흔들려도 번지지 않게)
    const up = drag.y < headerBottomOf(view) + EDGE && drag.startY - drag.y > SCROLL_SLOP;
    const down = drag.y > view.bottom - EDGE && drag.y - drag.startY > SCROLL_SLOP;
    const step = up ? -SCROLL_STEP : down ? SCROLL_STEP : 0;
    if (!step) return;
    const before = scroller.scrollTop;
    scroller.scrollTop += step;
    if (scroller.scrollTop === before) return;
    paintDrag();
    scrollFrameRef.current = requestAnimationFrame(autoScroll);
  };

  const stopDrag = () => {
    dragRef.current = null;
    cancelAnimationFrame(frameRef.current);
    cancelAnimationFrame(scrollFrameRef.current);
    frameRef.current = 0;
    scrollFrameRef.current = 0;
    hideOverlays();
  };

  const commit = (rect: GridRect, paint: boolean) => {
    if (props.mode !== "input") return;
    props.onChange(applyCells(props.value, rectCells(grid, rect), paint));
  };

  const cancelRange = () => {
    if (!rangeRef.current) return;
    rangeRef.current = null;
    hideOverlays();
    setAnnounce("범위 선택 취소");
  };

  const pointFromTarget = (target: EventTarget): GridPoint | null => {
    const cell = (target as HTMLElement).closest<HTMLElement>("[data-cell]");
    if (!cell) return null;
    const index = Number(cell.dataset.cell);
    return { day: Math.floor(index / slotsPerDay), slot: index % slotsPerDay };
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (props.mode !== "input" || event.button !== 0 || dragRef.current) return;
    const point = pointFromTarget(event.target);
    if (!point) return;
    event.preventDefault();
    cancelRange();
    bodyRef.current?.setPointerCapture?.(event.pointerId);
    const paint = !props.value.has(toCell(point.day, point.slot, slotsPerDay));
    dragRef.current = {
      pointerId: event.pointerId,
      anchor: point,
      current: point,
      paint,
      x: event.clientX,
      y: event.clientY,
      startY: event.clientY,
    };
    // 누르자마자 반응 (D-8: 칠하기 0ms). 좌표 계산 없이 시작 칸을 그린다
    showPreview(rectBetween(point, point), paint);
    setFocus(point);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!frameRef.current) frameRef.current = requestAnimationFrame(paintDrag);
    if (!scrollFrameRef.current) scrollFrameRef.current = requestAnimationFrame(autoScroll);
  };

  const onPointerUp = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // 마지막 pointermove가 아직 안 그려졌을 수 있다
    const moved = event.clientX !== drag.x || event.clientY !== drag.y || frameRef.current !== 0;
    const current = moved ? (pointAt(event.clientX, event.clientY, drag.anchor.day) ?? drag.current) : drag.current;
    stopDrag();
    commit(rectBetween(drag.anchor, current), drag.paint);
  };

  // 시스템 제스처 등으로 끊기면 아무것도 바꾸지 않는다
  const onPointerCancel = (event: React.PointerEvent) => {
    if (dragRef.current?.pointerId === event.pointerId) stopDrag();
  };

  const moveFocus = (point: GridPoint) => {
    setFocus(point);
    cellElement(point)?.focus();
  };

  const showTip = (point: GridPoint) => {
    const element = cellElement(point);
    if (!element) return;
    const box = element.getBoundingClientRect();
    const x = inViewport(box.left + box.width / 2, 124);
    setTip({ cell: toCell(point.day, point.slot, slotsPerDay), x, y: box.top });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const point = pointFromTarget(event.target);
    // 수정키 조합(뒤로 가기 등)은 브라우저에 맡긴다
    if (!point || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") {
      cancelRange();
      setTip(null);
      return;
    }
    const delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key] as [number, number] | undefined;

    if (delta) {
      event.preventDefault();
      setTip(null);
      const next = {
        day: Math.min(Math.max(point.day + delta[0], 0), days.length - 1),
        slot: Math.min(Math.max(point.slot + delta[1], 0), slotsPerDay - 1),
      };
      if (!event.shiftKey || props.mode !== "input") {
        // 비워 두지 않으면 다음 칸의 같은 문구("1칸 칠함")가 다시 읽히지 않는다
        if (rangeRef.current) cancelRange();
        else setAnnounce("");
        moveFocus(next);
        return;
      }
      rangeRef.current ??= {
        anchor: point,
        paint: !props.value.has(toCell(point.day, point.slot, slotsPerDay)),
      };
      moveFocus(next);
      const rect = rectBetween(rangeRef.current.anchor, next);
      showPreview(rect, rangeRef.current.paint);
      bodyRef.current?.setAttribute("data-range", "");
      const { day, start, end } = rangeParts(rect);
      setAnnounce(`${day} ${start}부터 ${end}까지 ${cellCountOf(rect)}칸 선택`);
      return;
    }

    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return; // 누르고 있어도 한 번만
      if (props.mode !== "input") {
        showTip(point);
        return;
      }
      const range = rangeRef.current;
      const rect = rectBetween(range?.anchor ?? point, point);
      const paint = range ? range.paint : !props.value.has(toCell(point.day, point.slot, slotsPerDay));
      rangeRef.current = null;
      hideOverlays();
      commit(rect, paint);
      setAnnounce(`${cellCountOf(rect)}칸 ${paint ? "칠함" : "지움"}`);
    }
  };

  const toggleDay = (day: number) => {
    if (props.mode !== "input") return;
    cancelRange();
    const cells = dayCells(grid, day);
    const on = !cells.every((cell) => props.value.has(cell));
    props.onChange(applyCells(props.value, cells, on));
    setAnnounce(`${days[day]?.fullLabel ?? ""} 전부 ${on ? "칠함" : "지움"}`);
  };

  useLayoutEffect(() => {
    if (initialScrollSlot === undefined || !scrollRef.current) return;
    scrollRef.current.scrollTop = Math.max(0, initialScrollSlot * ROW_HEIGHT - 40);
  }, [initialScrollSlot]);

  // 객체가 바뀔 때만 움직인다 (폴링으로 다시 그려져도 가만히 있는다)
  const reveal = props.mode === "heatmap" ? props.reveal : undefined;
  useEffect(() => {
    if (!reveal) return;
    const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    bodyRef.current
      ?.querySelector(`[data-cell="${reveal.cell}"]`)
      ?.scrollIntoView?.({ block: "center", inline: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, [reveal]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      cancelAnimationFrame(scrollFrameRef.current);
    },
    [],
  );

  // 히트맵 말풍선은 2.5초 뒤 닫는다
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(null), 2500);
    return () => clearTimeout(timer);
  }, [tip]);

  const range = page && `${page.first + 1}–${page.first + page.size} / ${days.length}일`;
  const onRange = props.mode === "input" ? props.onRange : undefined;
  useEffect(() => onRange?.(range), [range, onRange]);

  const columnWidth = () => cellElement({ day: 0, slot: 0 })?.getBoundingClientRect().width ?? 0;

  const measurePage = useCallback(() => {
    const scroller = scrollRef.current;
    const first = bodyRef.current?.querySelector<HTMLElement>('[data-cell="0"]');
    const width = first?.getBoundingClientRect().width ?? 0;
    if (!scroller || !first || !width || !scroller.clientWidth) return;
    const size = Math.max(1, Math.round((scroller.clientWidth - first.offsetLeft) / width));
    const next = size < days.length ? { first: Math.min(Math.round(scroller.scrollLeft / width), days.length - size), size } : null;
    setPage((prev) => (prev?.first === next?.first && prev?.size === next?.size ? prev : next));
  }, [days.length]);

  useEffect(() => {
    measurePage();
    window.addEventListener("resize", measurePage);
    return () => window.removeEventListener("resize", measurePage);
  }, [measurePage]);

  const turnPage = (direction: 1 | -1) => {
    if (!page) return;
    scrollRef.current?.scrollBy({ left: direction * page.size * columnWidth(), behavior: "smooth" });
  };

  const rowState = (slot: number) =>
    days
      .map((_, day) => {
        const cell = toCell(day, slot, slotsPerDay);
        if (props.mode === "input") {
          const on = props.value.has(cell) ? "1" : "0";
          const other = props.others?.[cell];
          return other ? `${on}|${other.all ? "all" : other.level}|${other.count}` : on;
        }
        const heat = props.cells[cell];
        const mark = props.outline?.has(cell) ? "o" : props.dim?.has(cell) ? "d" : "";
        return heat ? `${heat.all ? "all" : heat.level}/${heat.count}/${mark}` : `0/0/${mark}`;
      })
      .join(",");

  const tipText = () => {
    if (!tip || props.mode !== "heatmap") return "";
    const heat = props.cells[tip.cell];
    if (!heat) return "";
    const day = days[Math.floor(tip.cell / slotsPerDay)]?.weekday ?? "";
    const time = clockLabel(slotMinutes(startMinutes, tip.cell % slotsPerDay));
    const who = heat.count === 0 ? "" : heat.missing.length ? ` · ${heat.missing.join("·")} 빠짐` : " · 전원 가능";
    return `${day} ${time} · ${heat.count}/${props.total}명${who}`;
  };

  return (
    <div className="sg" data-mode={props.mode}>
      {(page || (props.mode === "input" && props.toolbar)) && (
        <div className="sg-bar">
          {props.mode === "input" && props.toolbar}
          {page && (
            <div className="sg-pager">
              <button type="button" aria-label="이전 날짜" disabled={page.first <= 0} onClick={() => turnPage(-1)}>
                ‹
              </button>
              {!onRange && <span aria-live="polite">{range}</span>}
              <button type="button" aria-label="다음 날짜" disabled={page.first + page.size >= days.length} onClick={() => turnPage(1)}>
                ›
              </button>
            </div>
          )}
        </div>
      )}
      <div
        ref={scrollRef}
        className="sg-scroll"
        onScroll={() => {
          if (tip) setTip(null);
          measurePage();
        }}
      >
        <div
          className="sg-table"
          role="grid"
          aria-label={input ? "가능한 시간 칠하기" : "응답 히트맵"}
          aria-multiselectable={input || undefined}
          style={{ "--days": days.length } as React.CSSProperties}
        >
          <div className="sg-row sg-head" role="row">
            <div className="sg-corner" role="columnheader" aria-label="시간" />
            {days.map((day, d) => (
              <div key={d} role="columnheader" aria-label={input ? undefined : day.fullLabel}>
                {input ? (
                  <button type="button" aria-label={`${day.fullLabel} 전부 토글`} onClick={() => toggleDay(d)}>
                    {day.label && <span data-part="label">{day.label}</span>}
                    <span data-part="sub">{day.weekday}</span>
                  </button>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center leading-4">
                    {day.label && <span data-part="label">{day.label}</span>}
                    <span data-part="sub">{day.weekday}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div
            ref={bodyRef}
            className="sg-body"
            role="rowgroup"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            // 캡처를 잃으면 pointerup이 오지 않는다. 자식(터치의 암묵적 캡처)에서 올라온 것은 무시
            onLostPointerCapture={(event) => {
              if (event.target === event.currentTarget) onPointerCancel(event);
            }}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) cancelRange();
            }}
            onClick={(event) => {
              if (input) return;
              const point = pointFromTarget(event.target);
              if (!point) return;
              setFocus(point);
              showTip(point);
            }}
          >
            {Array.from({ length: slotsPerDay }, (_, slot) => (
              <Row
                key={slot}
                slot={slot}
                days={days}
                startMinutes={startMinutes}
                slotsPerDay={slotsPerDay}
                input={input}
                state={rowState(slot)}
                total={props.mode === "heatmap" ? props.total : 0}
                focusDay={slot === focusSlot ? focusDay : -1}
              />
            ))}
            <div ref={previewRef} className="sg-preview" aria-hidden="true" />
          </div>
        </div>
      </div>
      <div ref={bubbleRef} className="sg-bubble" aria-hidden="true" />
      {tip && (
        <div className="sg-tip" style={{ left: tip.x, top: tip.y }}>
          {tipText()}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {props.mode === "heatmap" ? tipText() : announce}
      </p>
    </div>
  );
}

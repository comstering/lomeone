import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SlotGrid, type SlotHeatCell } from "./SlotGrid";

// 3일 × 4칸(19:00~21:00). jsdom은 레이아웃이 없어 시간축 44px, 열 56px, 행 32px, 헤더 44px로 가정해 둔다.
// 가로 넘김·열 폭 테스트는 layout 값을 바꾼다.
const days = [
  { label: "10/29", weekday: "수", fullLabel: "10월 29일 수요일" },
  { label: "10/30", weekday: "목", fullLabel: "10월 30일 목요일" },
  { label: "10/31", weekday: "금", fullLabel: "10월 31일 금요일" },
];
const onChange = vi.fn<(next: Set<number>) => void>();
const layout = { viewWidth: 212, colWidth: 56, scrollLeft: 0 };
const week = Array.from({ length: 8 }, (_, i) => ({ weekday: String(i), fullLabel: `${i}일차` }));

function Harness({ initial = [], columns = days }: { initial?: number[]; columns?: typeof week }) {
  const [value, setValue] = useState<ReadonlySet<number>>(new Set(initial));
  return (
    <SlotGrid
      mode="input"
      days={columns}
      startMinutes={19 * 60}
      slotsPerDay={4}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;

beforeEach(() => {
  Object.assign(layout, { viewWidth: 212, colWidth: 56, scrollLeft: 0 });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("sg-body")) return rect(-layout.scrollLeft, 44, layout.viewWidth, 128);
    if (this.classList.contains("sg-head")) return rect(0, 0, layout.viewWidth, 44);
    if (this.classList.contains("sg-cell")) return rect(0, 0, layout.colWidth, 32);
    return rect(0, 0, layout.viewWidth, 600);
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => Math.round(layout.colWidth));
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(44);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});

afterEach(() => {
  cleanup();
  onChange.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const cell = (day: number, slot: number) => document.querySelector<HTMLElement>(`[data-cell="${day * 4 + slot}"]`)!;
/** 칸 가운데 좌표 */
const at = (day: number, slot: number) => ({ clientX: 44 + day * 56 + 28, clientY: 44 + slot * 32 + 16 });
const selected = () => [...(onChange.mock.lastCall?.[0] ?? [])].sort((a, b) => a - b);

// jsdom에는 PointerEvent가 없어 button·pointerId를 직접 넣는다
function pointer(
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel" | "lostpointercapture",
  target: Element,
  init: object,
) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
  Object.defineProperty(event, "pointerId", { value: 1 });
  act(() => {
    fireEvent(target, event);
  });
}

describe("SlotGrid 칠하기", () => {
  it("탭하면 토글한다", () => {
    render(<Harness />);
    pointer("pointerdown", cell(1, 2), at(1, 2));
    pointer("pointerup", cell(1, 2), at(1, 2));
    expect(selected()).toEqual([6]);
    expect(cell(1, 2).getAttribute("aria-selected")).toBe("true");

    pointer("pointerdown", cell(1, 2), at(1, 2));
    pointer("pointerup", cell(1, 2), at(1, 2));
    expect(selected()).toEqual([]);
  });

  it("빈 칸에서 끌면 사각형을 칠하고, 손을 뗄 때 한 번만 반영한다", () => {
    render(<Harness />);
    pointer("pointerdown", cell(0, 1), at(0, 1));
    pointer("pointermove", cell(0, 1), at(1, 2));
    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector(".sg-bubble")?.textContent).toBe("수–목 19:30–20:30");
    pointer("pointerup", cell(0, 1), at(1, 2));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(selected()).toEqual([1, 2, 5, 6]);
  });

  it("칠한 칸에서 끌면 지운다", () => {
    render(<Harness initial={[0, 1, 2, 3]} />);
    pointer("pointerdown", cell(0, 1), at(0, 1));
    pointer("pointermove", cell(0, 1), at(0, 2));
    expect(document.querySelector<HTMLElement>(".sg-preview")?.dataset.erase).toBe("true");
    pointer("pointerup", cell(0, 1), at(0, 2));
    expect(selected()).toEqual([0, 3]);
  });

  it("그리드 밖으로 끌면 가장자리 칸에서 멈춘다", () => {
    render(<Harness />);
    pointer("pointerdown", cell(2, 3), at(2, 3));
    pointer("pointerup", cell(2, 3), { clientX: -100, clientY: -100 });
    expect(selected()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("끊기면(pointercancel) 바꾸지 않는다", () => {
    render(<Harness />);
    pointer("pointerdown", cell(0, 0), at(0, 0));
    pointer("pointercancel", cell(0, 0), at(0, 0));
    pointer("pointerup", cell(0, 0), at(0, 0));
    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLElement>(".sg-preview")?.style.display).toBe("none");
  });

  it("가장자리 칸을 탭하며 손이 조금 흔들려도 자동 스크롤하지 않고, 끌면 스크롤한다", () => {
    render(<Harness />);
    const scroller = document.querySelector<HTMLElement>(".sg-scroll")!;
    let top = 0;
    let writes = 0;
    Object.defineProperty(scroller, "scrollTop", {
      get: () => top,
      set: (next: number) => {
        writes++;
        top = Math.min(Math.max(next, 0), 16);
      },
    });
    const near = { clientX: 72, clientY: 580 }; // 아래 가장자리 48px 안
    pointer("pointerdown", cell(0, 3), near);
    pointer("pointermove", cell(0, 3), { ...near, clientY: 583 });
    expect(writes).toBe(0);
    pointer("pointermove", cell(0, 3), { ...near, clientY: 595 });
    expect(top).toBe(16);
    pointer("pointerup", cell(0, 3), near);
  });

  it("가장자리 줄에서 옆으로만 끌면 자동 스크롤하지 않는다", () => {
    render(<Harness />);
    const scroller = document.querySelector<HTMLElement>(".sg-scroll")!;
    const write = vi.fn();
    Object.defineProperty(scroller, "scrollTop", { get: () => 0, set: write });
    pointer("pointerdown", cell(0, 3), { clientX: 72, clientY: 580 });
    pointer("pointermove", cell(0, 3), { clientX: 172, clientY: 585 });
    pointer("pointerup", cell(0, 3), { clientX: 172, clientY: 585 });
    expect(write).not.toHaveBeenCalled();
  });

  it("위쪽 자동 스크롤은 고정 헤더 아래 48px부터 동작한다", () => {
    render(<Harness />);
    const scroller = document.querySelector<HTMLElement>(".sg-scroll")!;
    let top = 100;
    Object.defineProperty(scroller, "scrollTop", { get: () => top, set: (next: number) => (top = Math.max(next, 92)) });
    pointer("pointerdown", cell(0, 3), { clientX: 72, clientY: 150 });
    pointer("pointermove", cell(0, 3), { clientX: 72, clientY: 80 }); // 헤더(44) 아래 36px
    expect(top).toBe(92);
    pointer("pointerup", cell(0, 3), { clientX: 72, clientY: 80 });
  });

  // 360px 폭, 8일: 날짜 열이 44 + 56 × n에서 시작한다
  const drag = (from: number, x: number) => {
    const start = { clientX: 44 + from * 56 + 28 - layout.scrollLeft, clientY: 60 };
    pointer("pointerdown", cell(from, 0), start);
    pointer("pointermove", cell(from, 0), { clientX: x, clientY: 60 });
    pointer("pointerup", cell(from, 0), { clientX: x, clientY: 60 });
    return selected().map((index) => index / 4);
  };

  it("오른쪽 밖으로 끌어도 거의 안 보이는 날짜는 칠하지 않는다", () => {
    layout.viewWidth = 327; // 6번째 날(324~380)이 3px만 보인다
    render(<Harness columns={week} />);
    expect(drag(4, 355)).toEqual([4]);
  });

  it("왼쪽 시간축 위로 끌어도 가려진 날짜는 칠하지 않는다", () => {
    Object.assign(layout, { viewWidth: 327, scrollLeft: 112 }); // 3번째 날부터 보인다
    render(<Harness columns={week} />);
    expect(drag(3, 4)).toEqual([2, 3]);
  });

  it("절반 넘게 보이는 끝 날짜는 고를 수 있다", () => {
    layout.viewWidth = 360; // 6번째 날이 36px 보인다
    render(<Harness columns={week} />);
    expect(drag(4, 400)).toEqual([4, 5]);
  });

  it("조금만 보이는 날짜에서 시작하면 옆 날짜로 번지지 않는다", () => {
    layout.viewWidth = 340; // 6번째 날이 16px 보인다
    render(<Harness columns={week} />);
    pointer("pointerdown", cell(5, 0), { clientX: 330, clientY: 60 });
    pointer("pointerup", cell(5, 0), { clientX: 334, clientY: 60 });
    expect(selected()).toEqual([20]);
  });

  it("열 폭이 소수여도 경계가 어긋나지 않는다", () => {
    Object.assign(layout, { viewWidth: 640, colWidth: 74.56 }); // 6번째 열은 416.8부터
    render(<Harness columns={week} />);
    pointer("pointerdown", cell(5, 0), { clientX: 422, clientY: 60 });
    pointer("pointerup", cell(5, 0), { clientX: 418, clientY: 60 });
    expect(selected()).toEqual([20]);
  });

  it("포인터 캡처를 잃으면 취소하고, 자식에서 올라온 것은 무시한다", () => {
    render(<Harness />);
    const body = document.querySelector(".sg-body")!;
    pointer("pointerdown", cell(0, 0), at(0, 0));
    pointer("lostpointercapture", cell(0, 0), {});
    pointer("pointerup", cell(0, 0), at(0, 0));
    expect(onChange).toHaveBeenCalledTimes(1);

    pointer("pointerdown", cell(0, 1), at(0, 1));
    pointer("lostpointercapture", body, {});
    pointer("pointerup", cell(1, 2), at(1, 2));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("날짜 헤더는 그 날 전부를 토글한다", () => {
    render(<Harness initial={[4]} />);
    const header = screen.getByRole("button", { name: "10월 30일 목요일 전부 토글" });
    fireEvent.click(header);
    expect(selected()).toEqual([4, 5, 6, 7]);
    fireEvent.click(header);
    expect(selected()).toEqual([]);
  });
});

describe("SlotGrid 키보드", () => {
  const press = (key: string, shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key, shiftKey });
  const focusFirst = () => act(() => cell(0, 0).focus());

  it("방향키로 옮기고(roving tabindex) Space·Enter로 토글한다", () => {
    render(<Harness />);
    focusFirst();
    press("ArrowDown");
    press("ArrowRight");
    expect(document.activeElement).toBe(cell(1, 1));
    expect(cell(1, 1).tabIndex).toBe(0);
    expect(document.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1);
    press(" ");
    expect(selected()).toEqual([5]);
    press("Enter");
    expect(selected()).toEqual([]);
  });

  it("Shift+방향키는 범위를 잡고 Space로 적용한다. Shift를 떼는 것만으로는 적용하지 않는다", () => {
    render(<Harness />);
    focusFirst();
    press("ArrowDown", true);
    press("ArrowRight", true);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("수–목 19:00부터 20:00까지 4칸 선택")).toBeTruthy();
    press(" ");
    expect(selected()).toEqual([0, 1, 4, 5]);
    expect(screen.getByText("4칸 칠함")).toBeTruthy();
  });

  it("수정키 조합은 막지 않는다", () => {
    render(<Harness />);
    focusFirst();
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      // fireEvent는 preventDefault가 불리면 false
      expect(fireEvent.keyDown(document.activeElement!, { key: "ArrowRight", [modifier]: true })).toBe(true);
    }
    expect(document.activeElement).toBe(cell(0, 0));
  });

  it("칸을 옮기면 라이브 리전을 비워 같은 문구도 다시 읽히게 한다", () => {
    render(<Harness />);
    focusFirst();
    const live = document.querySelector("[aria-live]")!;
    press(" ");
    expect(live.textContent).toBe("1칸 칠함");
    press("ArrowDown");
    expect(live.textContent).toBe("");
    press(" ");
    expect(live.textContent).toBe("1칸 칠함");
  });

  it("Space를 누르고 있어도 한 번만 토글한다", () => {
    render(<Harness />);
    focusFirst();
    press(" ");
    expect(fireEvent.keyDown(document.activeElement!, { key: " ", repeat: true })).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("Esc나 Shift 없는 방향키는 범위를 취소한다", () => {
    render(<Harness />);
    focusFirst();
    press("ArrowDown", true);
    press("Escape");
    press("ArrowDown", true);
    press("ArrowRight");
    press(" ");
    expect(selected()).toEqual([6]);
  });
});

describe("SlotGrid 히트맵", () => {
  const heat: SlotHeatCell[] = Array.from({ length: 12 }, (_, i) =>
    i === 1
      ? { level: 4, count: 4, all: false, missing: ["민수"] }
      : i === 2
        ? { level: 5, count: 5, all: true, missing: [] }
        : { level: 0, count: 0, all: false, missing: [] },
  );

  it("단계·전원 표시와 라벨, 칸 말풍선", () => {
    render(<SlotGrid mode="heatmap" days={days} startMinutes={19 * 60} slotsPerDay={4} cells={heat} total={5} />);
    expect(cell(0, 1).dataset.heat).toBe("4");
    expect(cell(0, 2).dataset.heat).toBe("all");
    expect(cell(0, 1).getAttribute("aria-label")).toBe("10월 29일 수요일 오후 7시 30분, 4/5명 가능");
    fireEvent.click(cell(0, 1));
    expect(document.querySelector(".sg-tip")?.textContent).toBe("수 19:30 · 4/5명 · 민수 빠짐");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

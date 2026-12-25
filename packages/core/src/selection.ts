// 그리드 칠하기의 선택 계산 (DESIGN-SPEC §4, PRD SCR-06). 드래그·키보드 범위·날짜 헤더가 같이 쓴다.
import { toCell } from "./slots";
import type { Grid } from "./types";

export interface GridPoint {
  day: number;
  slot: number;
}

/** 날짜 × 시간 사각형. 양 끝 포함. */
export interface GridRect {
  dayFrom: number;
  dayTo: number;
  slotFrom: number;
  slotTo: number;
}

/** 두 칸을 대각선 꼭짓점으로 하는 사각형. 순서는 상관없다. */
export function rectBetween(a: GridPoint, b: GridPoint): GridRect {
  return {
    dayFrom: Math.min(a.day, b.day),
    dayTo: Math.max(a.day, b.day),
    slotFrom: Math.min(a.slot, b.slot),
    slotTo: Math.max(a.slot, b.slot),
  };
}

export function rectCells(grid: Grid, rect: GridRect): number[] {
  const cells: number[] = [];
  for (let day = rect.dayFrom; day <= rect.dayTo; day++) {
    for (let slot = rect.slotFrom; slot <= rect.slotTo; slot++) cells.push(toCell(day, slot, grid.slotsPerDay));
  }
  return cells;
}

export function dayCells(grid: Grid, day: number): number[] {
  return rectCells(grid, { dayFrom: day, dayTo: day, slotFrom: 0, slotTo: grid.slotsPerDay - 1 });
}

/** `cells`를 모두 칠하거나(on) 지운 새 선택. */
export function applyCells(selected: ReadonlySet<number>, cells: Iterable<number>, on: boolean): Set<number> {
  const next = new Set(selected);
  for (const cell of cells) {
    if (on) next.add(cell);
    else next.delete(cell);
  }
  return next;
}

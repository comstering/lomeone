import { toCell } from "./slots";
import type { Grid, Respondent } from "./types";

/** [날짜, 시작슬롯(포함), 끝슬롯(미포함)] */
export type Range = readonly [day: number, from: number, to: number];

export function cellsOf(grid: Grid, ranges: readonly Range[]): number[] {
  return ranges.flatMap(([day, from, to]) =>
    Array.from({ length: to - from }, (_, i) => toCell(day, from + i, grid.slotsPerDay)),
  );
}

export function person(id: string, grid: Grid, ranges: readonly Range[], maybe: readonly Range[] = []): Respondent {
  return { id, name: id, availability: { yes: cellsOf(grid, ranges), maybe: cellsOf(grid, maybe) } };
}

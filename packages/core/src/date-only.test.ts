import { describe, expect, it } from "vitest";
import { recommendDateOnly, scoreDates } from "./date-only";
import { person } from "./test-helpers";
import type { Grid } from "./types";

const grid: Grid = { dayCount: 4, slotsPerDay: 1 };
const yes = (id: string, days: number[], maybe: number[] = []) =>
  person(id, grid, days.map((d) => [d, 0, 1] as const), maybe.map((d) => [d, 0, 1] as const));

describe("date-only", () => {
  it("점수 = 돼요 1 + 애매 0.5, 나머지는 안 돼요", () => {
    const [d0] = scoreDates(4, [yes("A", [0]), yes("B", [], [0]), yes("C", [1])]);
    expect(d0).toMatchObject({ yes: 1, maybe: 1, score: 1.5, yesIds: ["A"], maybeIds: ["B"], noIds: ["C"] });
  });

  it("점수 → 돼요 수 → 이른 날짜 순으로 정렬", () => {
    const people = [
      yes("A", [0, 1, 2], []),
      yes("B", [0, 1], [2]),
      yes("C", [], [0, 1, 3]),
    ];
    // 날짜0: 2+0.5=2.5(yes2) · 날짜1: 2.5(yes2) · 날짜2: 1.5 · 날짜3: 0.5
    const result = recommendDateOnly(4, people);
    expect(result.map((d) => d.dateIndex)).toEqual([0, 1, 2]);
    expect(result.map((d) => d.rank)).toEqual([1, 1, 3]);
  });

  it("점수가 같으면 돼요가 많은 날이 먼저", () => {
    // 날짜0: 돼요1+애매2=2 · 날짜1: 돼요2=2
    const people = [yes("A", [0, 1]), yes("B", [1]), yes("C", [], [0]), yes("D", [], [0])];
    const result = recommendDateOnly(4, people);
    expect(result.map((d) => d.dateIndex)).toEqual([1, 0]);
    expect(result.map((d) => d.rank)).toEqual([1, 1]);
  });

  it("아무도 안 되는 날은 추천하지 않는다", () => {
    expect(recommendDateOnly(4, [yes("A", [2])]).map((d) => d.dateIndex)).toEqual([2]);
    expect(recommendDateOnly(4, [])).toEqual([]);
  });

  it("최대 3개", () => {
    expect(recommendDateOnly(4, [yes("A", [0, 1, 2, 3])])).toHaveLength(3);
  });
});

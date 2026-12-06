import { describe, expect, it } from "vitest";
import { buildHeatmap } from "./heatmap";
import { person } from "./test-helpers";
import type { Grid, Respondent } from "./types";

const grid: Grid = { dayCount: 1, slotsPerDay: 4 };

describe("buildHeatmap", () => {
  it("응답자가 없으면 모든 칸이 0단계·전원 아님", () => {
    const { total, cells } = buildHeatmap(grid, []);
    expect(total).toBe(0);
    expect(cells).toHaveLength(4);
    expect(cells.every((c) => c.level === 0 && !c.all && c.count === 0)).toBe(true);
  });

  it("5명이면 단계 = 인원 수, 5명이 전원", () => {
    const people = Array.from({ length: 5 }, (_, i) => person(`P${i}`, grid, [[0, 0, i + 1]]));
    const { cells } = buildHeatmap(grid, people);
    expect(cells.map((c) => c.count)).toEqual([5, 4, 3, 2]);
    expect(cells.map((c) => c.level)).toEqual([5, 4, 3, 2]);
    expect(cells.map((c) => c.all)).toEqual([true, false, false, false]);
  });

  it("10명 중 1명은 1단계, 9명은 5단계(전원 아님), 10명은 5단계+전원", () => {
    const people: Respondent[] = Array.from({ length: 10 }, (_, i) =>
      person(`P${i}`, grid, i < 1 ? [[0, 0, 3]] : i < 9 ? [[0, 1, 3]] : [[0, 1, 3], [0, 3, 4]]),
    );
    // 칸0: 1명, 칸1: 10명(전원), 칸2: 10명, 칸3: 1명
    const { cells } = buildHeatmap(grid, people);
    expect(cells[0]).toMatchObject({ count: 1, level: 1, all: false });
    expect(cells[1]).toMatchObject({ count: 10, level: 5, all: true });
    const nine = buildHeatmap(grid, people.slice(0, 9).concat(person("Z", grid, [])));
    expect(nine.cells[1]).toMatchObject({ count: 9, level: 5, all: false });
  });

  it("빈 응답자는 전체 인원(분모)에 들어간다", () => {
    const { cells } = buildHeatmap(grid, [person("A", grid, [[0, 0, 1]]), person("B", grid, [])]);
    expect(cells[0]).toMatchObject({ count: 1, level: 3, all: false, availableIds: ["A"] });
  });

  it("중복·범위 밖 칸은 무시한다", () => {
    const r: Respondent = { id: "A", name: "A", availability: { yes: [0, 0, 99, -2] } };
    expect(buildHeatmap(grid, [r]).cells.map((c) => c.count)).toEqual([1, 0, 0, 0]);
  });
});

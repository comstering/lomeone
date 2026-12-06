import { describe, expect, it } from "vitest";
import { recommend, recommendWithFallback } from "./recommend";
import { person } from "./test-helpers";
import type { Grid } from "./types";

const grid: Grid = { dayCount: 2, slotsPerDay: 8 };
const span = (c: { dateIndex: number; startSlot: number; endSlot: number }) => [c.dateIndex, c.startSlot, c.endSlot];

describe("recommend (AC-04-1)", () => {
  it("1. 응답자가 없으면 빈 배열", () => {
    expect(recommend(grid, [], 1)).toEqual([]);
  });

  it("2. 응답자 1명이면 그 사람의 연속 구간이 1순위", () => {
    const [c, ...rest] = recommend(grid, [person("A", grid, [[0, 2, 5]])], 1);
    expect(rest).toEqual([]);
    expect(c).toMatchObject({ dateIndex: 0, startSlot: 2, endSlot: 5, slotCount: 3, count: 1, rank: 1, missingIds: [] });
  });

  it("3. 전원이 같은 구간이면 전원 1건, 빠지는 사람 없음", () => {
    const people = ["A", "B", "C"].map((id) => person(id, grid, [[0, 3, 6]]));
    const result = recommend(grid, people, 1);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ count: 3, availableIds: ["A", "B", "C"], missingIds: [] });
  });

  it("4. 같은 날 겹치는 후보는 순위 높은 쪽만 남는다", () => {
    // A 0~3, B 2~5 → 후보: {A,B}[2,4) · A[0,4) · B[2,6). 뒤 둘은 1순위와 칸을 공유해 제외
    const result = recommend(grid, [person("A", grid, [[0, 0, 4]]), person("B", grid, [[0, 2, 6]])], 1);
    expect(result.map(span)).toEqual([[0, 2, 4]]);
    expect(result[0]?.count).toBe(2);
  });

  it("5. 맞닿은 구간은 겹침이 아니다", () => {
    const people = [
      person("A", grid, [[0, 0, 2]]),
      person("B", grid, [[0, 0, 4]]),
      person("C", grid, [[0, 2, 4]]),
    ];
    const result = recommend(grid, people, 1);
    expect(result.map(span)).toEqual([
      [0, 0, 2],
      [0, 2, 4],
    ]);
    expect(result.map((c) => c.count)).toEqual([2, 2]);
  });

  it("6. 공동 순위는 1·1·3", () => {
    const people = [
      person("A", grid, [[0, 0, 2], [0, 4, 6]]),
      person("B", grid, [[0, 0, 2], [0, 4, 6]]),
      person("C", grid, [[1, 0, 8]]),
    ];
    const result = recommend(grid, people, 1);
    expect(result.map((c) => c.rank)).toEqual([1, 1, 3]);
    expect(result.map(span)).toEqual([
      [0, 0, 2],
      [0, 4, 6],
      [1, 0, 8],
    ]);
  });

  it("7. 인원이 같으면 긴 구간 → 이른 날짜 → 이른 시작 순", () => {
    const people = [
      person("A", grid, [[1, 0, 2], [0, 5, 7], [0, 0, 3]]),
    ];
    expect(recommend(grid, people, 1).map(span)).toEqual([
      [0, 0, 3], // 길이 3
      [0, 5, 7], // 길이 2, 이른 날짜
      [1, 0, 2], // 길이 2, 늦은 날짜
    ]);
  });

  it("8. 최대 3개까지만", () => {
    const people = [person("A", grid, [[0, 0, 1], [0, 2, 3], [0, 4, 5], [0, 6, 7]])];
    expect(recommend(grid, people, 1)).toHaveLength(3);
  });

  it("9. 서로 다른 날의 같은 시간대는 겹침이 아니다", () => {
    const people = [person("A", grid, [[0, 2, 4], [1, 2, 4]]), person("B", grid, [[0, 2, 4], [1, 2, 4]])];
    expect(recommend(grid, people, 1).map(span)).toEqual([
      [0, 2, 4],
      [1, 2, 4],
    ]);
  });

  it("10. 최소 길이 필터는 짧은 후보를 뺀다", () => {
    // A 0~3, B 2~6 → 겹침은 1칸뿐. 2칸 이상이면 각자 혼자인 구간만 남는다
    const people = [person("A", grid, [[0, 0, 3]]), person("B", grid, [[0, 2, 6]])];
    const result = recommend(grid, people, 2);
    expect(result.every((c) => c.slotCount >= 2)).toBe(true);
    expect(result.every((c) => c.count === 1)).toBe(true);
  });

  it("11. 빈 응답(0칸)도 인원에 포함되어 '빠짐'으로 나온다", () => {
    const people = [person("A", grid, [[0, 0, 2]]), person("E", grid, [])];
    const [c] = recommend(grid, people, 1);
    expect(c).toMatchObject({ count: 1, availableIds: ["A"], missingIds: ["E"] });
  });

  it("12. 격자 밖 칸 인덱스는 무시한다", () => {
    const stray = { id: "X", name: "X", availability: { yes: [-1, 999, 1.5, 3] } };
    expect(recommend(grid, [stray], 1).map(span)).toEqual([[0, 3, 4]]);
  });

  it("13. 모든 응답이 0칸이면 후보가 없다", () => {
    expect(recommend(grid, [person("A", grid, []), person("B", grid, [])], 1)).toEqual([]);
  });

  it("14. minSlots가 1 미만·비정수면 에러", () => {
    expect(() => recommend(grid, [], 0)).toThrow(RangeError);
    expect(() => recommend(grid, [], 1.5)).toThrow(RangeError);
  });

  it("15. 같은 입력이면 항상 같은 결과 (순수성)", () => {
    const people = [person("A", grid, [[0, 0, 4]]), person("B", grid, [[0, 2, 6]])];
    expect(recommend(grid, people, 1)).toEqual(recommend(grid, people, 1));
  });
});

describe("recommendWithFallback", () => {
  const a = person("A", grid, [[0, 0, 3]]);
  const b = person("B", grid, [[0, 2, 6]]); // A와 겹침은 칸 2 하나뿐

  it("2시간(4칸) 이상 필터에서 2명 겹침이 없으면 30분으로 낮춘다", () => {
    const result = recommendWithFallback(grid, [a, b], 4);
    expect(result.fellBack).toBe(true);
    expect(result.candidates[0]).toMatchObject({ count: 2, slotCount: 1 });
  });

  it("2명 이상 겹치면 낮추지 않는다", () => {
    const c = person("C", grid, [[0, 0, 3]]);
    const result = recommendWithFallback(grid, [a, c], 2);
    expect(result.fellBack).toBe(false);
    expect(result.candidates[0]?.count).toBe(2);
  });

  it("응답자 1명이면 낮추지 않는다", () => {
    expect(recommendWithFallback(grid, [a], 2).fellBack).toBe(false);
  });

  it("이미 30분 필터면 낮추지 않는다", () => {
    expect(recommendWithFallback(grid, [person("A", grid, [[0, 0, 1]]), person("B", grid, [[0, 5, 6]])], 1).fellBack).toBe(false);
  });
});

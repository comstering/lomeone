import { describe, expect, it } from "vitest";
import { encodeCells, fromCell, parseTime, slotsPerDay, toCell } from "./slots";

describe("slots", () => {
  it("기본 09:00~22:00은 26칸", () => {
    expect(slotsPerDay("09:00", "22:00")).toBe(26);
  });

  it("24:00 종료를 허용한다", () => {
    expect(parseTime("24:00")).toBe(1440);
    expect(slotsPerDay("00:00", "24:00")).toBe(48);
  });

  it("종료 ≤ 시작이거나 30분 단위가 아니면 거부", () => {
    expect(() => slotsPerDay("10:00", "10:00")).toThrow(RangeError);
    expect(() => slotsPerDay("10:00", "09:30")).toThrow(RangeError);
    expect(() => slotsPerDay("10:00", "10:45")).toThrow(RangeError);
  });

  it("toCell/fromCell은 서로 역함수", () => {
    const perDay = 26;
    for (const [d, s] of [[0, 0], [0, 25], [3, 7], [30, 25]] as const) {
      expect(fromCell(toCell(d, s, perDay), perDay)).toEqual({ dateIndex: d, slotIndex: s });
    }
  });

  it("encodeCells는 정렬·중복 제거", () => {
    expect(encodeCells([5, 1, 5, 3])).toEqual([1, 3, 5]);
    expect(encodeCells([])).toEqual([]);
  });
});

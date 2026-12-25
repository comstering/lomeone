import { describe, expect, it } from "vitest";
import { applyCells, dayCells, rectBetween, rectCells } from "./selection";

const grid = { dayCount: 3, slotsPerDay: 4 };

describe("selection", () => {
  it("드래그 방향과 상관없이 같은 사각형", () => {
    const rect = { dayFrom: 0, dayTo: 2, slotFrom: 1, slotTo: 3 };
    expect(rectBetween({ day: 0, slot: 1 }, { day: 2, slot: 3 })).toEqual(rect);
    expect(rectBetween({ day: 2, slot: 3 }, { day: 0, slot: 1 })).toEqual(rect);
    expect(rectBetween({ day: 2, slot: 1 }, { day: 0, slot: 3 })).toEqual(rect);
  });

  it("사각형 안 칸 = dayIndex * slotsPerDay + slotIndex", () => {
    expect(rectCells(grid, { dayFrom: 1, dayTo: 2, slotFrom: 1, slotTo: 2 })).toEqual([5, 6, 9, 10]);
    expect(dayCells(grid, 2)).toEqual([8, 9, 10, 11]);
  });

  it("applyCells는 원본을 바꾸지 않고 칠하거나 지운다", () => {
    const selected = new Set([0, 1]);
    expect([...applyCells(selected, [1, 2], true)]).toEqual([0, 1, 2]);
    expect([...applyCells(selected, [1, 2], false)]).toEqual([0]);
    expect([...selected]).toEqual([0, 1]);
  });
});

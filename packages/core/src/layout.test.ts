import { describe, expect, it } from "vitest";

import { perDay, remapCells, toCells, toKeys } from "./layout";
// lomeone-server `domain/src/test/resources/meet/slot-grid-vectors.json`의 복사본 (백엔드와 같은 벡터로 맞춰 본다)
import vectors from "./slot-grid-vectors.json";

describe("전송 인덱스 ↔ 절대 키 (백엔드 공유 벡터)", () => {
  it.each(vectors.grids)("$name", ({ days, timeStart, timeEnd, slotsPerDay, cells }) => {
    const layout = { days, time: timeStart && timeEnd ? { start: timeStart, end: timeEnd } : null };
    const indices = cells.map((c) => c.cell);
    const keys = cells.map((c) => `${c.day}:${c.slotOfDay}`);
    expect(perDay(layout)).toBe(slotsPerDay);
    expect(toKeys(layout, indices)).toEqual(keys);
    expect(toCells(layout, keys)).toEqual(indices);
  });
});

describe("remapCells", () => {
  const before = { days: ["2027-01-05", "2027-01-07"], time: { start: "18:00", end: "20:00" } };
  it("날짜 추가·시간 넓히기 뒤에도 같은 시각을 가리킨다", () => {
    const after = { days: ["2027-01-05", "2027-01-06", "2027-01-07"], time: { start: "17:00", end: "20:00" } };
    expect(remapCells(before, after, [0, 4])).toEqual({ cells: [2, 14], dropped: 0 });
  });
  it("없어진 날짜의 칸과 모드가 바뀐 칸은 버린 수로 알린다", () => {
    expect(remapCells(before, { ...before, days: ["2027-01-05"] }, [0, 4])).toEqual({ cells: [0], dropped: 1 });
    expect(remapCells(before, { days: before.days, time: null }, [0])).toEqual({ cells: [], dropped: 1 });
  });
});

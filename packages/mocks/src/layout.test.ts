import { describe, expect, it } from "vitest";

import { perDay, toCells, toKeys } from "./layout";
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

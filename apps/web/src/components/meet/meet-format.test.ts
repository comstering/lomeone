import { describe, expect, it } from "vitest";

import type { Meet } from "@/data/api";

import { shareRange } from "./meet-format";

const meet = (value: Partial<Meet>) => ({ mode: "datetime", ...value }) as Meet;

describe("shareRange (DESIGN-SPEC §3-3)", () => {
  it.each([
    [["2026-10-29"], "10/29"],
    [["2026-10-31", "2026-10-29", "2026-10-30"], "10/29~10/31"],
    [["2026-10-31", "2026-11-01", "2026-11-02"], "10/31~11/2"],
    [["2026-10-29", "2026-10-31", "2026-11-04", "2026-11-08"], "10/29~11/8 중 4일"],
    [["2026-12-31", "2027-01-01", "2027-01-02"], "12/31~1/2"],
  ])("%j → %s", (dates, expected) => {
    expect(shareRange(meet({ dates }))).toBe(expected);
  });

  it("요일 모드는 월→일 순으로 쓴다", () => {
    expect(shareRange(meet({ mode: "weekday", weekdays: ["thu", "tue"] }))).toBe("매주 화·목");
  });
});

import { describe, expect, it } from "vitest";

import { quickDates } from "./quick-dates";

describe("quickDates", () => {
  // 2026-10-28은 수요일
  it("이번 주말·다음 주 평일·다음 주말", () => {
    expect(quickDates("2026-10-28", "this-weekend")).toEqual(["2026-10-31", "2026-11-01"]);
    expect(quickDates("2026-10-28", "next-weekdays")).toEqual([
      "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06",
    ]);
    expect(quickDates("2026-10-28", "next-weekend")).toEqual(["2026-11-07", "2026-11-08"]);
  });

  it("일요일의 이번 주말은 지난 토요일을 뺀다", () => {
    expect(quickDates("2026-11-01", "this-weekend")).toEqual(["2026-11-01"]);
  });
});

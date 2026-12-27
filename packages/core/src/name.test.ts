import { describe, expect, it } from "vitest";

import { nameKey } from "./name";

describe("nameKey", () => {
  it("공백·대소문자·ZWJ·조합형 차이는 같은 이름이다", () => {
    expect(nameKey("  Kim   Min ")).toBe("kim min");
    expect(nameKey("철\u200d수")).toBe(nameKey("철수"));
    expect(nameKey("철수".normalize("NFD"))).toBe(nameKey("철수"));
  });
});

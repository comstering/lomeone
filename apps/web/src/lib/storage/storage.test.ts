import { afterEach, describe, expect, it } from "vitest";

import { createAppStorage, newToken, newUuid } from "./app-storage";
import { createSafeStorage } from "./safe-storage";

afterEach(() => window.localStorage.clear());

const blocked = () => {
  throw new DOMException("blocked", "SecurityError");
};

describe("safeStorage", () => {
  it("localStorage에 접근할 수 없으면 메모리에 두고 persistent=false", () => {
    const storage = createSafeStorage(blocked);
    expect(storage.get("k")).toBeNull();
    storage.set("k", { a: 1 });
    expect(storage.get("k")).toEqual({ a: 1 });
    expect(storage.persistent).toBe(false);
  });

  it("쓰기만 막히면 예전 값이 아니라 새로 쓴 값을 읽는다", () => {
    window.localStorage.setItem("k", '"old"');
    const readOnly = { getItem: (k: string) => window.localStorage.getItem(k), setItem: blocked } as unknown as Storage;
    const storage = createSafeStorage(() => readOnly);
    storage.set("k", "new");
    expect(storage.get("k")).toBe("new");
  });

  it("깨진 값은 없는 것으로 본다", () => {
    window.localStorage.setItem("k", "{oops");
    expect(createSafeStorage().get("k")).toBeNull();
  });
});

describe("appStorage", () => {
  it("응답자 신원은 모임마다 한 번만 만든다", () => {
    const storage = createAppStorage(createSafeStorage());
    const first = storage.ensureIdentity("m1");
    expect(storage.ensureIdentity("m1")).toEqual(first);
    expect(storage.ensureIdentity("m2")).not.toEqual(first);
  });

  it("총무가 자기 모임에 응답해도 내 모임에서 총무로 남는다", () => {
    const storage = createAppStorage(createSafeStorage());
    storage.rememberMeet({ id: "m1", title: "a", role: "admin", savedAt: "1" });
    storage.rememberMeet({ id: "m1", title: "b", role: "participant", savedAt: "2" });
    expect(storage.myMeets()).toEqual([{ id: "m1", title: "b", role: "admin", savedAt: "2" }]);
  });

  it("토큰·UUID가 계약 형식에 맞는다", () => {
    expect(newToken()).toMatch(/^[0-9A-Za-z]{22}$/);
    expect(newUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

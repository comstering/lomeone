// 데이터 계층 테스트 공용: 상태 있는 목(@lomeone/mocks)을 msw node 서버로 띄운다
import type { Schemas } from "@lomeone/api";
import { createHandlers, MockStore } from "@lomeone/mocks";
import { setupServer } from "msw/node";

import { createAppStorage } from "@/lib/storage/app-storage";
import { createSafeStorage } from "@/lib/storage/safe-storage";

import { createDataLayer } from "./data-layer";

export const BASE = "http://api.test/v1";
export const store = new MockStore({ now: () => new Date("2026-12-26T03:00:00Z") });
export const server = setupServer(...createHandlers(store));

export function newLayer() {
  return createDataLayer({ baseUrl: BASE, storage: createAppStorage(createSafeStorage()) });
}

export async function createMeet(layer = newLayer(), body: Partial<Schemas["CreateMeetRequest"]> = {}) {
  return layer.createMeet({
    title: "저녁 약속",
    mode: "datetime",
    timezone: "Asia/Seoul",
    dates: ["2027-01-05", "2027-01-07"],
    timeStart: "18:00",
    timeEnd: "20:00",
    ...body,
  } as Schemas["CreateMeetRequest"]);
}

import { setupWorker } from "msw/browser";

import { seedDemo } from "./fixtures";
import { createHandlers } from "./handlers";
import { MockStore } from "./store";

let started: Promise<unknown> | undefined;

/** 서비스 워커를 켜고 고정 모임을 넣는다. 상태는 메모리에만 있어 새로고침하면 처음으로 돌아간다. */
export function startMocking(): Promise<unknown> {
  started ??= (() => {
    const store = new MockStore();
    seedDemo(store);
    return setupWorker(...createHandlers(store)).start({ onUnhandledFrame: "bypass" });
  })();
  return started;
}

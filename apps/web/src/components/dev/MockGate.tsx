"use client";

import { useEffect, useState } from "react";

// NEXT_PUBLIC_API_MOCKING=1일 때만 MSW 서비스 워커를 켠다. 빌드 시점에 값이 박히므로 꺼진 빌드에는 목 코드가 없다.
const enabled = process.env.NEXT_PUBLIC_API_MOCKING === "1";

/** 워커가 뜨기 전에 나간 요청은 가로채지 못해서, 켠 경우에는 준비될 때까지 화면을 늦게 그린다 */
export function MockGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    let active = true;
    // 조건을 import 바로 바깥에 둔다: 끈 빌드와 서버 번들(msw/browser는 Node에서 못 읽는다)에서 통째로 빠진다
    if (process.env.NEXT_PUBLIC_API_MOCKING === "1" && typeof window !== "undefined") {
      import("@lomeone/mocks/browser")
        .then(({ startMocking }) => startMocking())
        .catch((error: unknown) => console.error("MSW 목을 켜지 못했어요", error))
        .finally(() => {
          if (active) setReady(true);
        });
    }
    return () => {
      active = false;
    };
  }, []);

  return ready ? children : null;
}

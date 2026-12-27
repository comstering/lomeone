"use client";

// 칠하기 화면은 방문 기록에 한 칸(lmPick)을 만든다: 브라우저·안드로이드 뒤로 가기가 이전 단계로 간다
import { useEffect, useRef } from "react";

/** 우리가 만든 칸을 되돌리는 중. history.back()은 늦게 끝나 그 사이 칠하기 화면이 다시 열릴 수 있다 */
let popping = false;
let ownPop: Event | undefined;
/** ← 를 눌러 popstate를 기다리는 중: 연달아 눌러도 한 칸만 되돌린다 */
let goingBack = false;

function pressBack(fallback: () => void) {
  if (goingBack || popping) return;
  if (!window.history.state?.lmPick) return fallback();
  goingBack = true;
  // 사용자가 누른 뒤로 가기라 ownPop으로 치지 않는다
  window.addEventListener("popstate", () => void (goingBack = false), { once: true });
  window.history.back();
}

/** 화면 버튼으로 칠하기를 나갈 때 만든 칸을 되돌린다 */
function popPick() {
  if (popping || !window.history.state?.lmPick) return;
  popping = true;
  window.addEventListener(
    "popstate",
    (event) => {
      popping = false;
      ownPop = event;
    },
    { once: true },
  );
  window.history.back();
}

const push = () => {
  if (!window.history.state?.lmPick) window.history.pushState({ ...window.history.state, lmPick: true }, "");
};

export function usePickHistory(onBack: () => void) {
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  useEffect(() => {
    if (!popping) push();
    // 우리가 되돌린 것이면 칸을 다시 만들고, 사용자가 누른 뒤로 가기면 화면을 나간다
    const onPop = (event: Event) => (event === ownPop ? push() : back.current());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return {
    goBack: () => pressBack(() => back.current()),
    leaving: (action: () => void) => () => {
      action();
      popPick();
    },
  };
}

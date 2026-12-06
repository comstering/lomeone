// /m/[id] 한 주소의 화면 결정 (PRD-01 §5.3). 순수 표 조회.

export type Viewer = "participant" | "admin";
export type MeetState = "open" | "confirmed" | "closed" | "gone";

/**
 * - `join`      SCR-05 → SCR-06: 처음 온 참여자 (이름 입력 → 칠하기)
 * - `result`    SCR-07: 응답한 참여자(이 기기), 또는 마감 후 참여자
 * - `admin`     SCR-08: 총무 결과 화면
 * - `confirmed` SCR-09: 확정 카드 (총무는 관리 메뉴 포함)
 * - `gone`      SCR-11: 만료·삭제
 */
export type ViewId = "join" | "result" | "admin" | "confirmed" | "gone";

export interface ResolvedView {
  view: ViewId;
  /** 확정 카드 위에 총무 관리 메뉴(시간 바꾸기·확정 취소)를 보인다 */
  adminMenu: boolean;
}

export function resolveView(input: {
  viewer: Viewer;
  state: MeetState;
  /** 이 기기에 응답자 토큰이 있고 서버에도 응답이 있다 */
  hasMyResponse: boolean;
}): ResolvedView {
  const { viewer, state, hasMyResponse } = input;
  if (state === "gone") return { view: "gone", adminMenu: false };
  if (state === "confirmed") return { view: "confirmed", adminMenu: viewer === "admin" };
  if (viewer === "admin") return { view: "admin", adminMenu: false };
  // closed(P1 마감)은 PRD §5.3에 행이 없다: 응답 불가이므로 참여자는 결과만 본다.
  if (state === "closed") return { view: "result", adminMenu: false };
  return { view: hasMyResponse ? "result" : "join", adminMenu: false };
}

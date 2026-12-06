import { describe, expect, it } from "vitest";
import { resolveView, type MeetState, type Viewer } from "./view";

const v = (viewer: Viewer, state: MeetState, hasMyResponse = false) => resolveView({ viewer, state, hasMyResponse });

describe("resolveView (PRD-01 §5.3)", () => {
  it("처음 온 참여자: 응답 중 → 이름 입력/칠하기", () => {
    expect(v("participant", "open")).toEqual({ view: "join", adminMenu: false });
  });

  it("응답한 참여자: 응답 중 → 결과(+내 응답 수정)", () => {
    expect(v("participant", "open", true)).toEqual({ view: "result", adminMenu: false });
  });

  it("총무: 응답 중 → 총무 결과. 응답 여부와 무관", () => {
    expect(v("admin", "open")).toEqual({ view: "admin", adminMenu: false });
    expect(v("admin", "open", true)).toEqual({ view: "admin", adminMenu: false });
  });

  it("확정됨: 참여자는 확정 카드, 총무는 관리 메뉴 포함", () => {
    expect(v("participant", "confirmed")).toEqual({ view: "confirmed", adminMenu: false });
    expect(v("participant", "confirmed", true)).toEqual({ view: "confirmed", adminMenu: false });
    expect(v("admin", "confirmed")).toEqual({ view: "confirmed", adminMenu: true });
  });

  it("만료·삭제는 누구에게나 gone", () => {
    for (const viewer of ["participant", "admin"] as const) {
      expect(v(viewer, "gone", true).view).toBe("gone");
    }
  });

  it("마감(P1): 참여자는 응답 여부와 관계없이 결과만, 총무는 총무 화면", () => {
    expect(v("participant", "closed").view).toBe("result");
    expect(v("participant", "closed", true).view).toBe("result");
    expect(v("admin", "closed").view).toBe("admin");
  });
});

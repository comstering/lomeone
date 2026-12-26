// 새로고침해도 같은 주소로 열 수 있는 고정 모임들. 날짜는 지금을 기준으로 만든다(만료 방지).
import type { MockStore } from "./store";

/** 목 전용 값. 실제 키가 아니다 */
export const DEMO_ADMIN_KEY = "demoAdminKey0000000000";
export const DEMO_RESPONDER_TOKEN = "demoResponderToken0000";

export const DEMO_MEETS = {
  /** 날짜+시간, 응답 3명 */
  open: "demoOpen01",
  /** 확정된 모임 */
  confirmed: "demoDone01",
  /** 날짜만 */
  dateOnly: "demoDay001",
  /** 요일, 응답 0명 */
  weekday: "demoWeek01",
  /** 만료(410) */
  expired: "demoGone01",
} as const;

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

export function seedDemo(store: MockStore): void {
  const today = store.now().getTime();
  const day = (offset: number) => new Date(today + offset * 86_400_000).toISOString().slice(0, 10);
  const timezone = "Asia/Seoul";
  const respond = (meetId: string, n: number, name: string, yes: number[], maybe: number[] = []) =>
    store.putResponse(
      meetId,
      `00000000-0000-4000-8000-00000000000${n}`,
      { responderToken: DEMO_RESPONDER_TOKEN },
      () => ({ name, layoutRev: 1, availability: { yes, maybe } }),
    );
  const create = (id: string, body: Record<string, unknown>) =>
    store.create({ timezone, ...body }, { id, adminKey: DEMO_ADMIN_KEY });

  // 18:00~22:00 = 하루 8칸
  const evening = { mode: "datetime", timeStart: "18:00", timeEnd: "22:00" };
  create(DEMO_MEETS.open, { ...evening, title: "저녁 모임", dates: [day(7), day(8), day(9)] });
  respond(DEMO_MEETS.open, 1, "민수", [...range(0, 4), ...range(10, 14)]);
  respond(DEMO_MEETS.open, 2, "지영", range(2, 14));
  respond(DEMO_MEETS.open, 3, "현우", range(10, 20));

  create(DEMO_MEETS.confirmed, { ...evening, title: "회식", dates: [day(5), day(6)] });
  respond(DEMO_MEETS.confirmed, 1, "민수", range(2, 8));
  store.confirm(DEMO_MEETS.confirmed, { adminKey: DEMO_ADMIN_KEY }, () => ({ layoutRev: 1, cells: range(2, 6) }));

  create(DEMO_MEETS.dateOnly, { mode: "date_only", title: "MT 날짜", dates: [day(14), day(15), day(21)] });
  respond(DEMO_MEETS.dateOnly, 1, "민수", [0, 1], [2]);
  respond(DEMO_MEETS.dateOnly, 2, "지영", [1]);

  create(DEMO_MEETS.weekday, { ...evening, mode: "weekday", title: "주간 스터디", weekdays: ["tue", "thu"] });

  store.bury(DEMO_MEETS.expired, "expired");
}

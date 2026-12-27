import type { Schemas } from "@lomeone/api";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { DEMO_ADMIN_KEY, DEMO_MEETS, seedDemo } from "./fixtures";
import { createHandlers } from "./handlers";
import { MockStore } from "./store";

const BASE = "http://api.test/v1";
let now = new Date("2026-12-26T03:00:00Z");
const store = new MockStore({ now: () => now });
const server = setupServer(...createHandlers(store));

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  now = new Date("2026-12-26T03:00:00Z");
  store.reset();
});

const TOKEN_A = "a".repeat(22);
const TOKEN_B = "b".repeat(22);
const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

interface Options {
  admin?: string;
  token?: string;
  body?: unknown;
  etag?: string;
}

async function call(method: string, path: string, options: Options = {}) {
  const headers: Record<string, string> = {};
  if (options.admin) headers["X-Admin-Key"] = options.admin;
  if (options.token) headers["X-Responder-Token"] = options.token;
  if (options.etag) headers["If-None-Match"] = options.etag;
  const raw = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  const res = await fetch(BASE + path, { method, headers, body: options.body === undefined ? undefined : raw });
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 테스트에서 여러 모양의 본문을 읽는다
  return { status: res.status, etag: res.headers.get("ETag"), headers: res.headers, data: (text ? JSON.parse(text) : null) as any };
}

async function createMeet(body: Record<string, unknown> = {}) {
  const res = await call("POST", "/meets", {
    body: {
      mode: "datetime",
      timezone: "Asia/Seoul",
      dates: ["2027-01-05", "2027-01-07"],
      timeStart: "18:00",
      timeEnd: "20:00",
      ...body,
    },
  });
  expect(res.status).toBe(201);
  const { meet, adminKey } = res.data as Schemas["CreateMeetResponse"];
  return { id: meet.id, admin: adminKey, meet };
}

function respond(meetId: string, options: { id?: string; token?: string; name?: string; yes?: number[]; maybe?: number[]; layoutRev?: number } = {}) {
  const { id = ID_A, token = TOKEN_A, name = "민수", yes = [0, 1], maybe, layoutRev = 1 } = options;
  return call("PUT", `/meets/${meetId}/responses/${id}`, {
    token,
    body: { name, layoutRev, availability: { yes, maybe } },
  });
}

describe("생성 → 응답 → 확정 → 삭제", () => {
  it("상태가 이어지고 마지막엔 410 deleted", async () => {
    const { id, admin, meet } = await createMeet();
    expect(meet).toMatchObject({ status: "open", viewer: "admin", layoutRev: 1, title: "우리 모임", lockedDates: [] });
    expect((await call("GET", `/meets/${id}`)).data.viewer).toBe("participant");

    expect((await respond(id)).status).toBe(201);
    expect((await respond(id)).status).toBe(200);
    expect((await call("GET", `/meets/${id}`)).data.lockedDates).toEqual(["2027-01-05"]);
    expect((await call("GET", `/meets/${id}/responses`)).data.responses).toHaveLength(1);

    const confirmed = await call("PUT", `/meets/${id}/confirmation`, { admin, body: { layoutRev: 1, cells: [0, 1] } });
    expect(confirmed.data).toMatchObject({ status: "confirmed", confirmation: { cells: [0, 1], previous: null } });

    const locked = await respond(id, { yes: [2] });
    expect([locked.status, locked.data.code]).toEqual([423, "meet_confirmed"]);
    expect((await call("DELETE", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_A })).status).toBe(423);
    expect((await call("DELETE", `/meets/${id}/responses/${ID_A}`, { admin })).status).toBe(204);

    expect((await call("DELETE", `/meets/${id}`, { admin })).status).toBe(204);
    for (const path of [`/meets/${id}`, `/meets/${id}/responses`, `/public/meets/${id}/summary`]) {
      const gone = await call("GET", path);
      expect([gone.status, gone.data.code]).toEqual([410, "deleted"]);
      expect(gone.headers.get("Content-Type")).toBe("application/problem+json");
    }
  });

  it("같은 값 재확정은 previous를 덮지 않고, 취소는 멱등", async () => {
    const { id, admin } = await createMeet();
    const put = (cells: number[]) => call("PUT", `/meets/${id}/confirmation`, { admin, body: { layoutRev: 1, cells } });
    await put([0]);
    const changed = await put([4, 5]);
    expect(changed.data.confirmation.previous.cells).toEqual([0]);
    const again = await put([4, 5]);
    expect(again.data.confirmation).toEqual(changed.data.confirmation);
    const cancelled = await call("DELETE", `/meets/${id}/confirmation`, { admin });
    expect(cancelled.data).toMatchObject({ status: "open", confirmation: null });
    expect((await call("DELETE", `/meets/${id}/confirmation`, { admin })).status).toBe(200);
  });
});

describe("권한·입력", () => {
  it("총무 키가 없거나 다르면 403", async () => {
    const { id } = await createMeet();
    for (const admin of [undefined, "x".repeat(22)]) {
      expect((await call("DELETE", `/meets/${id}`, { admin })).status).toBe(403);
      expect((await call("PATCH", `/meets/${id}`, { admin, body: { title: "x" } })).status).toBe(403);
    }
  });

  it("남의 응답은 다른 토큰으로 바꾸거나 지울 수 없다", async () => {
    const { id } = await createMeet();
    await respond(id);
    expect((await respond(id, { token: TOKEN_B })).status).toBe(403);
    expect((await call("DELETE", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_B })).status).toBe(403);
    expect((await call("DELETE", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_A })).status).toBe(204);
    expect((await call("DELETE", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_A })).status).toBe(204);
  });

  it("이름은 공백·대소문자를 정리해 겹치면 409, 본인 개명은 허용", async () => {
    const { id } = await createMeet();
    await respond(id, { name: "Kim  Min" });
    const taken = await respond(id, { id: ID_B, token: TOKEN_B, name: " kim min " });
    expect([taken.status, taken.data.code]).toEqual([409, "name_taken"]);
    expect((await respond(id, { name: "민수" })).data.name).toBe("민수");
    expect((await respond(id, { id: ID_B, token: TOKEN_B, name: "Kim Min" })).status).toBe(201);
  });

  it("조합 이모지(ZWJ)는 되고 제로폭 공백은 422", async () => {
    const { id } = await createMeet();
    expect((await respond(id, { name: "\u{1F468}\u200D\u{1F469}" })).status).toBe(201);
    expect((await respond(id, { id: ID_B, token: TOKEN_B, name: "a\u200Bb" })).status).toBe(422);
    expect((await respond(id, { id: ID_B, token: TOKEN_B, name: "\u200D" })).status).toBe(422);
    expect((await respond(id, { id: ID_B, token: TOKEN_B, name: "철수" })).status).toBe(201);
    const lookalike = await respond(id, { id: "33333333-3333-4333-8333-333333333333", name: "철\u200D수" });
    expect([lookalike.status, lookalike.data.code]).toEqual([409, "name_taken"]);
    const other = { id: "33333333-3333-4333-8333-333333333333" };
    expect((await respond(id, { ...other, name: "\u200D 철수" })).status).toBe(409);
    expect((await respond(id, { ...other, name: "\u200D \u200D" })).status).toBe(422);
    expect((await call("PUT", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_A, body: { name: "x", layoutRev: 1, availability: null } })).status).toBe(400);
  });

  it("101번째 응답은 409 meet_full, 기존 응답 수정은 된다", async () => {
    const { id } = await createMeet();
    const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
    for (let i = 0; i < 100; i += 1) await respond(id, { id: uuid(i), name: `p${i}` });
    const full = await respond(id);
    expect([full.status, full.data.code]).toEqual([409, "meet_full"]);
    expect((await respond(id, { id: uuid(0), name: "p0", yes: [3] })).status).toBe(200);
  });

  it("잘못된 JSON·타입은 400, 값 규칙 위반은 422, 모르는 ID는 404", async () => {
    const { id, admin } = await createMeet();
    expect((await call("POST", "/meets", { body: "{" })).status).toBe(400);
    expect((await call("PUT", `/meets/${id}/responses/${ID_A}`, { token: TOKEN_A, body: { name: 1, layoutRev: 1 } })).status).toBe(400);
    for (const yes of [[1, 0], [0, 0], [8], [-1]]) expect((await respond(id, { yes })).status).toBe(422);
    expect((await respond(id, { maybe: [2] })).status).toBe(422);
    expect((await call("PUT", `/meets/${id}/confirmation`, { admin, body: { layoutRev: 1, cells: [3, 4] } })).status).toBe(422);
    const past = await call("POST", "/meets", { body: { mode: "date_only", timezone: "Asia/Seoul", dates: ["2026-12-25"] } });
    expect(past.status).toBe(422);
    expect((await call("GET", "/meets/nope000000")).status).toBe(404);
  });
});

describe("ETag / 304", () => {
  it("바뀌지 않으면 304, 응답이 들어오면 두 ETag가 모두 바뀐다", async () => {
    const { id, admin } = await createMeet();
    const meet = await call("GET", `/meets/${id}`);
    const list = await call("GET", `/meets/${id}/responses`);
    expect(meet.headers.get("Vary")).toBe("X-Admin-Key");
    expect((await call("GET", `/meets/${id}`, { etag: meet.etag! })).status).toBe(304);
    expect((await call("GET", `/meets/${id}/responses`, { etag: list.etag! })).status).toBe(304);
    // 총무 화면은 참여자 ETag로 304를 받지 않는다
    expect((await call("GET", `/meets/${id}`, { admin, etag: meet.etag! })).status).toBe(200);

    await respond(id);
    expect((await call("GET", `/meets/${id}`, { etag: meet.etag! })).status).toBe(200);
    expect((await call("GET", `/meets/${id}/responses`, { etag: list.etag! })).status).toBe(200);
    const after = await call("GET", `/meets/${id}/responses`);
    await call("DELETE", `/meets/${id}/responses/${ID_A}`, { admin });
    expect((await call("GET", `/meets/${id}/responses`, { etag: after.etag! })).status).toBe(200);
  });
});

describe("모임 수정과 layoutRev", () => {
  it("날짜 추가·시간 넓히기 뒤에도 기존 응답은 같은 시각을 가리킨다", async () => {
    const { id, admin } = await createMeet();
    await respond(id, { yes: [0, 4] }); // 1/5 18:00, 1/7 18:00
    const patched = await call("PATCH", `/meets/${id}`, {
      admin,
      body: { dates: ["2027-01-05", "2027-01-06", "2027-01-07"], timeStart: "17:00" },
    });
    expect(patched.data).toMatchObject({ layoutRev: 2, lockedDates: ["2027-01-05", "2027-01-07"] });
    const list = (await call("GET", `/meets/${id}/responses`)).data;
    expect(list.layoutRev).toBe(2);
    expect(list.responses[0].availability.yes).toEqual([2, 14]);

    const stale = await respond(id, { yes: [0] });
    expect([stale.status, stale.data.code, stale.data.meet.layoutRev]).toEqual([409, "layout_changed", 2]);
    const staleConfirm = await call("PUT", `/meets/${id}/confirmation`, { admin, body: { layoutRev: 1, cells: [0] } });
    expect(staleConfirm.status).toBe(409);
  });

  it("규칙 위반은 422 edit_not_allowed + reason", async () => {
    const { id, admin } = await createMeet();
    await respond(id, { yes: [0] });
    const patch = (body: unknown) => call("PATCH", `/meets/${id}`, { admin, body });
    const reason = async (body: unknown) => {
      const res = await patch(body);
      expect([res.status, res.data.code]).toEqual([422, "edit_not_allowed"]);
      expect(res.data.meet.id).toBe(id);
      return res.data.reason;
    };
    expect(await reason({ dates: ["2027-01-07"] })).toBe("date_has_responses");
    expect(await reason({ timeEnd: "19:30" })).toBe("time_range_shrink");
    expect(await reason({ mode: "date_only" })).toBe("mode_locked");
    expect(await reason({ deadline: "2027-02-01T00:00:00Z" })).toBe("deadline_out_of_range");
    // 응답 없는 날짜는 뺄 수 있다. 같은 값은 변경이 아니다
    expect((await patch({ dates: ["2027-01-05"] })).data.layoutRev).toBe(2);
    expect((await patch({ dates: ["2027-01-05"], title: "새 이름" })).data).toMatchObject({ layoutRev: 2, title: "새 이름" });

    await call("PUT", `/meets/${id}/confirmation`, { admin, body: { layoutRev: 2, cells: [0] } });
    expect(await reason({ timeEnd: "21:00" })).toBe("confirmed_locked");
    expect((await patch({ title: "확정 뒤 이름" })).status).toBe(200);
  });

  it("날짜를 빼서 마감이 범위를 벗어나면 거절한다", async () => {
    const { id, admin } = await createMeet({ deadline: "2027-01-06T00:00:00Z" });
    const res = await call("PATCH", `/meets/${id}`, { admin, body: { dates: ["2027-01-05"] } });
    expect([res.status, res.data.reason]).toEqual([422, "deadline_out_of_range"]);
    expect((await call("PATCH", `/meets/${id}`, { admin, body: { dates: ["2027-01-05"], deadline: null } })).status).toBe(200);
  });

  it("마감이 지나면 423 meet_closed, 해제하면 다시 open", async () => {
    const { id, admin } = await createMeet({ deadline: "2026-12-26T05:00:00Z" });
    now = new Date("2026-12-26T06:00:00Z");
    const closed = await respond(id);
    expect([closed.status, closed.data.code]).toEqual([423, "meet_closed"]);
    expect((await call("PATCH", `/meets/${id}`, { admin, body: { deadline: null } })).data.status).toBe("open");
    expect((await respond(id)).status).toBe(201);
  });
});

describe("마감 형식·범위와 만료 시각", () => {
  const create = async (body: Record<string, unknown>) =>
    call("POST", "/meets", {
      body: { mode: "datetime", dates: ["2027-01-05", "2027-01-07"], timezone: "Asia/Seoul", ...body },
    });

  it("마감 상한은 모임 시간대의 마지막 날짜 23:30", async () => {
    expect((await create({ deadline: "2027-01-07T23:30:00+09:00" })).status).toBe(201);
    expect((await create({ deadline: "2027-01-07T14:30:00Z" })).status).toBe(201);
    expect((await create({ deadline: "2027-01-07T23:31:00+09:00" })).status).toBe(422);
  });

  it("날짜를 빼서 그대로 둔 마감이 새 마지막 날짜 23:30을 넘으면 거절한다", async () => {
    const { data } = await create({ deadline: "2027-01-05T23:45:00+09:00" });
    const res = await call("PATCH", `/meets/${data.meet.id}`, {
      admin: data.adminKey,
      body: { dates: ["2027-01-05"] },
    });
    expect([res.status, res.data.reason]).toEqual([422, "deadline_out_of_range"]);
  });

  it.each(["2027-01-06", "2027-01-06T10:00:00", "2027-02-30T10:00:00Z", "2027-01-06T24:00:00Z", "Jan 6 2027"])(
    "마감 %s 는 RFC 3339가 아니라 422",
    async (deadline) => {
      expect((await create({ deadline })).status).toBe(422);
    },
  );

  it("마감은 UTC로 돌려주고 같은 시각의 다른 표기는 변경이 아니다", async () => {
    const { data } = await create({ deadline: "2027-01-06T10:00:00+09:00" });
    expect(data.meet.deadline).toBe("2027-01-06T01:00:00.000Z");
    const res = await call("PATCH", `/meets/${data.meet.id}`, {
      admin: data.adminKey,
      body: { deadline: "2027-01-06T01:00:00Z" },
    });
    expect(res.data.updatedAt).toBe(data.meet.updatedAt);
  });

  it.each([
    ["Asia/Seoul", "2027-04-07T15:00:00.000Z"],
    ["America/New_York", "2027-04-08T04:00:00.000Z"],
    ["UTC", "2027-04-08T00:00:00.000Z"],
  ])("만료는 %s 기준 마지막 날짜 다음 날 00:00 + 90일", async (timezone, expected) => {
    const { data } = await create({ timezone });
    expect(data.meet.expiresAt).toBe(expected);
    now = new Date(Date.parse(expected) - 1);
    expect((await call("GET", `/meets/${data.meet.id}`)).status).toBe(200);
    now = new Date(expected);
    expect((await call("GET", `/meets/${data.meet.id}`)).status).toBe(410);
  });
});

describe("만료·요약·픽스처", () => {
  it("마지막 날짜 + 90일이 지나면 410 expired", async () => {
    const { id } = await createMeet();
    now = new Date("2027-05-01T00:00:00Z");
    const res = await call("GET", `/meets/${id}`);
    expect([res.status, res.data.code]).toEqual([410, "expired"]);
  });

  it("요일 모드는 응답을 지워도 만료일이 앞당겨지지 않는다", async () => {
    const { id, admin } = await createMeet({ mode: "weekday", dates: undefined, weekdays: ["mon"] });
    now = new Date("2027-01-26T00:00:00Z");
    await respond(id);
    now = new Date("2027-01-27T00:00:00Z");
    await call("DELETE", `/meets/${id}/responses/${ID_A}`, { admin });
    expect((await call("GET", `/meets/${id}`)).data.expiresAt).toBe("2027-04-27T00:00:00.000Z");
  });

  it("요약에는 응답자 정보가 없고 내용이 바뀌면 version이 바뀐다", async () => {
    const { id } = await createMeet();
    const before = (await call("GET", `/public/meets/${id}/summary`)).data;
    await respond(id);
    const after = (await call("GET", `/public/meets/${id}/summary`)).data;
    expect(after.responseCount).toBe(1);
    expect(after.version).not.toBe(before.version);
    expect(JSON.stringify(after)).not.toContain("민수");
  });

  it("고정 모임이 열린다", async () => {
    seedDemo(store);
    for (const key of ["open", "confirmed", "dateOnly", "weekday"] as const) {
      expect((await call("GET", `/meets/${DEMO_MEETS[key]}`, { admin: DEMO_ADMIN_KEY })).data.viewer).toBe("admin");
    }
    expect((await call("GET", `/meets/${DEMO_MEETS.expired}`)).status).toBe(410);
  });
});

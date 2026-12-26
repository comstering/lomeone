import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, type Meet } from "./api";
import { overlayMeet } from "./overlay";
import { BASE, createMeet, newLayer, server, store } from "./test-server";
import { slotKey } from "./write-queue";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => store.reset());
afterEach(() => {
  server.resetHandlers();
  window.localStorage.clear();
  vi.useRealTimers();
});

const idle = (layer: ReturnType<typeof newLayer>) =>
  vi.waitFor(() => expect([...layer.queue.snapshot().values()].some((s) => s.status === "sending")).toBe(false));

describe("api 오류", () => {
  it("problem 코드를 그대로 준다", async () => {
    await expect(newLayer().api.getMeet("nope000000")).rejects.toMatchObject({ kind: "not_found", status: 404 });
  });

  it("code 없는 404(프록시 HTML 등)는 '없음'이 아니라 서버 오류", async () => {
    server.use(http.get(`${BASE}/meets/:id`, () => new HttpResponse("<html>", { status: 404 })));
    await expect(newLayer().api.getMeet("x")).rejects.toMatchObject({ kind: "server", retryable: true });
  });

  it("429는 Retry-After를 담는다", async () => {
    server.use(
      http.get(`${BASE}/meets/:id`, () => new HttpResponse(null, { status: 429, headers: { "Retry-After": "3" } })),
    );
    await expect(newLayer().api.getMeet("x")).rejects.toMatchObject({ kind: "rate_limited", retryAfterMs: 3000 });
  });

  it("연결 실패는 network", async () => {
    server.use(http.get(`${BASE}/meets/:id`, () => HttpResponse.error()));
    await expect(newLayer().api.getMeet("x")).rejects.toBeInstanceOf(ApiError);
    await expect(newLayer().api.getMeet("x")).rejects.toMatchObject({ kind: "network" });
  });
});

describe("쓰기 대기열", () => {
  it("응답을 보내고 대기열·아웃박스를 비운다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    layer.submitResponse(meet, { name: "민수", yes: [0, 1] });
    expect(layer.storage.outbox()).toHaveLength(1);
    await idle(layer);
    expect(layer.queue.snapshot().size).toBe(0);
    expect(layer.storage.outbox()).toHaveLength(0);
    expect((await layer.api.listResponses(meet.id)).responses[0]).toMatchObject({ name: "민수" });
  });

  it("전송 중에 다시 제출하면 마지막 것이 서버에 남는다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    layer.submitResponse(meet, { name: "민수", yes: [3] });
    await idle(layer);
    await vi.waitFor(() => expect(layer.queue.snapshot().size).toBe(0));
    expect((await layer.api.listResponses(meet.id)).responses[0]!.availability.yes).toEqual([3]);
  });

  it("layout_changed: 같은 시각이 남아 있으면 인덱스를 다시 계산해 보낸다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    await layer.updateMeet(meet.id, { timeStart: "17:00" });
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    await vi.waitFor(() => expect(layer.queue.snapshot().size).toBe(0));
    expect((await layer.api.listResponses(meet.id)).responses[0]!.availability.yes).toEqual([2]);
  });

  it("layout_changed: 고른 날짜가 없어졌으면 보내지 않고 실패로 둔다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    await layer.updateMeet(meet.id, { dates: ["2027-01-05"] });
    layer.submitResponse(meet, { name: "민수", yes: [4] });
    await idle(layer);
    expect(layer.queue.snapshot().get(slotKey(meet.id, "response"))).toMatchObject({
      status: "failed",
      error: { kind: "layout_changed" },
    });
    expect((await layer.api.listResponses(meet.id)).responses).toHaveLength(0);
    expect(layer.storage.outbox()).toHaveLength(0);
  });

  it("같은 이름은 재시도하지 않는다", async () => {
    const first = newLayer();
    const { meet } = await createMeet(first);
    first.submitResponse(meet, { name: "민수", yes: [0] });
    await idle(first);
    window.localStorage.clear(); // 다른 기기
    const second = newLayer();
    second.submitResponse(meet, { name: "민수", yes: [1] });
    await idle(second);
    expect(second.queue.snapshot().get(slotKey(meet.id, "response"))).toMatchObject({
      status: "failed",
      error: { kind: "name_taken" },
    });
  });

  it("연결이 끊기면 백오프로 다시 보낸다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    let calls = 0;
    server.use(
      http.put(`${BASE}/meets/:id/responses/:rid`, () => {
        calls += 1;
        return calls < 3 ? HttpResponse.error() : undefined;
      }),
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    await vi.waitFor(() => expect(layer.queue.snapshot().get(slotKey(meet.id, "response"))?.status).toBe("retrying"));
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(calls).toBe(2));
    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => expect(layer.queue.snapshot().size).toBe(0));
    expect(calls).toBe(3);
  });

  it("새로고침 뒤 아웃박스의 응답을 다시 보낸다", async () => {
    const before = newLayer();
    const { meet } = await createMeet(before);
    server.use(http.put(`${BASE}/meets/:id/responses/:rid`, () => HttpResponse.error()));
    before.submitResponse(meet, { name: "민수", yes: [0] });
    await idle(before);
    await before.queue.cancel("없는 키");
    server.resetHandlers();

    const after = newLayer();
    after.restore();
    await idle(after);
    expect((await after.api.listResponses(meet.id)).responses).toHaveLength(1);
  });

  it("하루 지난 아웃박스는 보내지 않는다", async () => {
    const layer = newLayer();
    layer.storage.saveOutbox([{ kind: "response", meetId: "m", savedAt: "2000-01-01T00:00:00Z" }]);
    layer.restore();
    expect(layer.queue.snapshot().size).toBe(0);
  });

  it("내 응답을 지우면 기다리던 재전송도 버린다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    await idle(layer);
    const { responderId } = layer.storage.identity(meet.id)!;
    server.use(http.put(`${BASE}/meets/:id/responses/:rid`, () => HttpResponse.error(), { once: true }));
    layer.submitResponse(meet, { name: "민수", yes: [1] });
    await idle(layer);
    await layer.deleteResponse(meet.id, responderId);
    expect(layer.queue.snapshot().size).toBe(0);
    expect(layer.storage.outbox()).toHaveLength(0);
    expect((await layer.api.listResponses(meet.id)).responses).toHaveLength(0);
  });

  it("확정·확정 취소", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    const admin = layer.storage.adminKey(meet.id);
    layer.confirm(meet, { cells: [0, 1] });
    await idle(layer);
    expect((await layer.api.getMeet(meet.id, admin)).status).toBe("confirmed");
    layer.cancelConfirmation(meet.id);
    await idle(layer);
    expect((await layer.api.getMeet(meet.id, admin)).status).toBe("open");
  });

  it("모임 삭제는 이 기기의 내 모임에서도 지운다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    await layer.deleteMeet(meet.id);
    expect(layer.storage.myMeets()).toEqual([]);
    await expect(layer.api.getMeet(meet.id)).rejects.toMatchObject({ kind: "deleted" });
  });
});

describe("overlay", () => {
  it("전송 중인 확정은 새 레이아웃의 칸으로 옮겨 보여 준다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    const wider: Meet = await layer.updateMeet(meet.id, { timeStart: "17:00" });
    const item = {
      kind: "confirm" as const,
      meetId: meet.id,
      savedAt: "2026-12-26T03:00:00Z",
      layout: { days: meet.dates!, time: { start: "18:00", end: "20:00" } },
      body: { cells: [0, 1], layoutRev: meet.layoutRev },
    };
    expect(overlayMeet(wider, { item, status: "sending" }).confirmation?.cells).toEqual([2, 3]);
  });
});

describe("대기열 정지", () => {
  it("멈춘 동안은 다시 보내지 않고, 다시 켜면 보낸다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    server.use(http.put(`${BASE}/meets/:id/responses/:rid`, () => HttpResponse.error(), { once: true }));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    await idle(layer);
    layer.queue.pause();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(layer.queue.snapshot().get(slotKey(meet.id, "response"))?.status).toBe("retrying");
    layer.queue.resume();
    await vi.waitFor(() => expect(layer.queue.snapshot().size).toBe(0));
  });
});

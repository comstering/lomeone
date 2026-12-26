import { act, cleanup, render, screen } from "@testing-library/react";
import { createHandlers } from "@lomeone/mocks";
import { delay, getResponse, http, HttpResponse } from "msw";
import { SWRConfig } from "swr";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { DataLayer } from "./data-layer";
import { DataProvider, useMeetData } from "./hooks";
import { BASE, createMeet, newLayer, server, store } from "./test-server";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => {
  store.reset();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
  vi.useRealTimers();
});

function Probe({ id }: { id: string }) {
  const { meet, responses, error, saving } = useMeetData(id);
  return (
    <div data-testid="out">
      {JSON.stringify({
        status: meet?.status,
        rev: meet && [meet.layoutRev, responses?.layoutRev],
        names: responses?.responses.map((r) => `${r.name}:${r.availability.yes.join(",")}`),
        error: error?.kind,
        saving: saving.response?.status,
        viewer: meet?.viewer,
      })}
    </div>
  );
}

const out = () => JSON.parse(screen.getByTestId("out").textContent!);
const show = (layer: DataLayer, id: string) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DataProvider layer={layer}>
        <Probe id={id} />
      </DataProvider>
    </SWRConfig>,
  );

const POLL = 7000;

describe("useMeetData", () => {
  it("낙관적으로 먼저 보여 주고, 전송 중 폴링이 덮어쓰지 않는다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    show(layer, meet.id);
    await vi.waitFor(() => expect(out().names).toEqual([]));

    server.use(
      http.put(`${BASE}/meets/:id/responses/:rid`, async () => {
        await delay(POLL + 1000); // 요청 제한 시간 10초 안
      }),
    );
    act(() => layer.submitResponse(meet, { name: "민수", yes: [0] }));
    expect(out()).toMatchObject({ names: ["민수:0"], saving: "sending" });
    await act(() => vi.advanceTimersByTimeAsync(POLL));
    expect(out().names).toEqual(["민수:0"]);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    await vi.waitFor(() => expect(out().saving).toBeUndefined());
    expect(out().names).toEqual(["민수:0"]);
  });

  it("총무가 시간을 넓히면 layoutRev가 같은 쌍만 보여 준다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    layer.submitResponse(meet, { name: "민수", yes: [0] });
    await vi.waitFor(() => expect(layer.queue.snapshot().size).toBe(0));
    show(layer, meet.id);
    await vi.waitFor(() => expect(out().names).toEqual(["민수:0"]));

    // 응답 목록이 늦게 오게 해서, 새 모임 + 옛 응답이 섞이는 순간을 만든다
    server.use(
      http.get(`${BASE}/meets/:id/responses`, async () => {
        await delay(2000);
      }),
    );
    await act(() => layer.updateMeet(meet.id, { timeStart: "17:00" }));
    expect(out()).toMatchObject({ rev: [meet.layoutRev, meet.layoutRev], names: ["민수:0"] });
    await act(() => vi.advanceTimersByTimeAsync(POLL + 3000));
    await vi.waitFor(() => expect(out().names).toEqual(["민수:2"]));
    expect(out().rev).toEqual([meet.layoutRev + 1, meet.layoutRev + 1]);
  });

  it("삭제된 모임은 폴링을 멈춘다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    await layer.deleteMeet(meet.id);
    let calls = 0;
    server.use(
      http.get(`${BASE}/meets/:id`, () => {
        calls += 1;
        return HttpResponse.json({ type: "about:blank", title: "gone", status: 410, code: "deleted" }, { status: 410 });
      }),
    );
    show(layer, meet.id);
    await vi.waitFor(() => expect(out().error).toBe("deleted"));
    await act(() => vi.advanceTimersByTimeAsync(POLL * 4));
    expect(calls).toBeLessThanOrEqual(1);
  });

  const listUrl = `${BASE}/meets/:id/responses`;
  const putUrl = `${BASE}/meets/:id/responses/:rid`;

  async function shownMeet() {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    show(layer, meet.id);
    await vi.waitFor(() => expect(out().names).toEqual([]));
    return { layer, meet };
  }

  it("옛 레이아웃으로 저장한 응답을 새 목록에 섞지 않는다", async () => {
    const { layer, meet } = await shownMeet();
    server.use(
      http.put(
        putUrl,
        async ({ request }) => {
          const saved = await getResponse(createHandlers(store), request.clone());
          await delay(8000);
          return saved;
        },
        { once: true },
      ),
    );
    act(() => layer.submitResponse(meet, { name: "민수", yes: [0] }));
    await act(() => vi.advanceTimersByTimeAsync(100));
    await act(() => layer.updateMeet(meet.id, { timeStart: "17:00" }));
    await act(() => vi.advanceTimersByTimeAsync(9000));
    await vi.waitFor(() => expect(out().saving).toBeUndefined());
    expect(out().names).toEqual(["민수:2"]);
  });

  it("layout_changed 재전송 뒤 새 목록이 늦어도 내 응답이 사라지지 않는다", async () => {
    const { layer, meet } = await shownMeet();
    await layer.api.updateMeet(meet.id, layer.storage.adminKey(meet.id), { timeStart: "17:00" });
    server.use(
      http.get(listUrl, async () => {
        await delay(400);
      }),
    );
    act(() => layer.submitResponse(meet, { name: "민수", yes: [0] }));
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      await act(() => vi.advanceTimersByTimeAsync(50));
      seen.push(out().names.length);
    }
    expect(seen.every((n) => n === 1)).toBe(true);
    await vi.waitFor(() => expect(out().names).toEqual(["민수:2"]));
    // 409를 거쳐도 총무 화면이 참여자로 바뀌지 않는다
    expect(out().viewer).toBe("admin");
  });

  it("첫 목록보다 쓰기가 먼저 끝나도 화면이 비지 않는다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    server.use(
      http.get(listUrl, async () => {
        await delay(500);
      }, { once: true }),
    );
    show(layer, meet.id);
    act(() => layer.submitResponse(meet, { name: "민수", yes: [0] }));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    await vi.waitFor(() => expect(out().names).toEqual(["민수:0"]));
  });

  it("오류가 이어져도 30초 안에 다시 읽는다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    let calls = 0;
    server.use(
      http.get(listUrl, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    show(layer, meet.id);
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000));
    expect(calls).toBeGreaterThanOrEqual(10);
    server.resetHandlers();
    await act(() => vi.advanceTimersByTimeAsync(31_000));
    await vi.waitFor(() => expect(out().error).toBeUndefined());
  });
});

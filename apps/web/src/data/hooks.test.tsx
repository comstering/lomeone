import { act, cleanup, render, screen } from "@testing-library/react";
import { http, HttpResponse, delay } from "msw";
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
});

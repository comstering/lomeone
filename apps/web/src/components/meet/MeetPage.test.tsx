import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { SWRConfig } from "swr";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/Toast";
import { DataProvider } from "@/data/hooks";
import { BASE, createMeet, newLayer, server, store } from "@/data/test-server";

import { MeetPage } from "./MeetPage";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

function open(id: string, layer = newLayer()) {
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <DataProvider layer={layer}>
        <ToastProvider>
          <MeetPage id={id} />
        </ToastProvider>
      </DataProvider>
    </SWRConfig>,
  );
  return layer;
}

/** 다른 사람의 응답 */
async function respond(meetId: string, name: string, yes: number[] = [0]) {
  const layer = newLayer();
  window.localStorage.clear();
  const meet = await layer.api.getMeet(meetId);
  await layer.api.putResponse(meetId, crypto.randomUUID(), "x".repeat(22), {
    name,
    layoutRev: meet.layoutRev,
    availability: { yes },
  });
}

/** 만든 사람이 아닌 기기 */
async function participantMeet(body?: Parameters<typeof createMeet>[1]) {
  const { meet, adminKey } = await createMeet(newLayer(), body);
  window.localStorage.clear();
  return { id: meet.id, adminKey };
}

const enterName = async (name: string) => {
  fireEvent.change(await screen.findByLabelText("이름"), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "시간 고르기" }));
};
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const responsesOf = async (id: string) => (await newLayer().api.listResponses(id)).responses;

describe("MeetPage 응답 흐름", () => {
  it("이름 → 칠하기 → 제출하면 저장되고, 내 응답을 다시 고칠 수 있다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("전부 가능");
    expect(screen.getByText("선택", { exact: false }).textContent).toBe("선택 4시간");
    await click("응답 제출");

    expect(await screen.findByText("응답을 보냈어요")).toBeTruthy();
    expect((await responsesOf(id))[0]).toMatchObject({ name: "지원", availability: { yes: [0, 1, 2, 3, 4, 5, 6, 7] } });

    await click("내 응답 수정");
    await click("전부 지우기");
    await click("되는 시간 없이 제출");
    await waitFor(async () => expect((await responsesOf(id))[0]?.availability.yes).toEqual([]));
  });

  it("이미 있는 이름이면 넘어가지 않는다", async () => {
    const { id } = await participantMeet();
    await respond(id, "민수");
    open(id);
    await enterName(" 민수 ");
    expect(screen.getByRole("alert").textContent).toContain("이미 있는 이름이에요");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("보낼 때 name_taken(409)이면 이름 화면으로 돌아오고, 고른 시간은 남는다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("민수");
    await click("전부 가능");
    await respond(id, "민수");
    await click("응답 제출");

    expect((await screen.findByRole("alert")).textContent).toContain("이미 있는 이름이에요");
    await enterName("민수2");
    await click("응답 제출");
    await waitFor(async () => expect(await responsesOf(id)).toHaveLength(2));
    // 목의 시계가 고정이라 순서는 정해지지 않는다
    expect((await responsesOf(id)).find((r) => r.name === "민수2")).toMatchObject({ name: "민수2", availability: { yes: [0, 1, 2, 3, 4, 5, 6, 7] } });
  });

  it("보내기 전에 모임이 바뀌면(layout_changed) 빠진 칸을 알리고 다시 보낸다", async () => {
    const { id, adminKey } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("전부 가능");
    await newLayer().api.updateMeet(id, adminKey, { dates: ["2027-01-05"] });
    await click("응답 제출");

    expect((await screen.findByRole("alert")).textContent).toContain("바뀌었어요");
    await waitFor(() => expect(screen.getByText("선택", { exact: false }).textContent).toBe("선택 2시간"));
    await click("응답 제출");
    await waitFor(async () => expect((await responsesOf(id))[0]?.availability.yes).toEqual([0, 1, 2, 3]));
  });

  it("100명이 차면 이름 입력을 막고 응답한 사람을 보여 준다", async () => {
    const { id } = await participantMeet();
    for (let i = 0; i < 100; i++) await respond(id, `사람${i}`);
    open(id);
    expect(await screen.findByText("응답 인원(100명)이 다 찼어요")).toBeTruthy();
    expect((screen.getByLabelText("이름") as HTMLInputElement).disabled).toBe(true);
    await click("결과 보기");
    // 칩은 여섯 명까지, 나머지는 목록 시트에
    await click("외 94명");
    expect(screen.getByRole("dialog").textContent).toContain("사람99");
  });

  it("보냈는데 그 사이 100명이 차면 안내 제목으로 포커스를 옮긴다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("전부 가능");
    for (let i = 0; i < 100; i++) await respond(id, `사람${i}`);
    await click("응답 제출");

    expect(await screen.findByText("응답 인원(100명)이 다 찼어요")).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("가능한 시간을 알려주세요"));
  });

  it("처음 열 때 100명이 차 있으면 포커스를 옮기지 않는다", async () => {
    const { id } = await participantMeet();
    for (let i = 0; i < 100; i++) await respond(id, `사람${i}`);
    open(id);
    expect(await screen.findByText("응답 인원(100명)이 다 찼어요")).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
  });

  it("연결이 끊기면 입력을 남기고 다시 보낼 수 있다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("전부 가능");
    server.use(http.put(`${BASE}/meets/:id/responses/:rid`, () => HttpResponse.error(), { once: true }));
    await click("응답 제출");
    expect((await screen.findByRole("alert")).textContent).toContain("연결이 불안정해요");
    await click("다시 보내기");
    await waitFor(async () => expect(await responsesOf(id)).toHaveLength(1));
  });

  it("meet_full로 거절돼도 자리가 있으면 고른 시간 그대로 다시 보낸다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("전부 가능");
    server.use(
      http.put(
        `${BASE}/meets/:id/responses/:rid`,
        () => HttpResponse.json({ type: "about:blank", title: "full", status: 409, code: "meet_full" }, { status: 409 }),
        { once: true },
      ),
    );
    await click("응답 제출");
    expect((await screen.findByRole("alert")).textContent).toContain("방금은 자리가 없었어요");
    await enterName("지원");
    await click("응답 제출");
    await waitFor(async () => expect((await responsesOf(id))[0]?.availability.yes).toHaveLength(8));
  });

  it("수정 저장이 실패한 뒤 뒤로 가도 안내와 고친 내용이 남는다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    await click("되는 시간 없이 제출");
    await click("내 응답 수정");
    await click("전부 가능");
    server.use(
      http.put(
        `${BASE}/meets/:id/responses/:rid`,
        () => HttpResponse.json({ type: "about:blank", title: "no", status: 422, code: "validation_failed" }, { status: 422 }),
        { once: true },
      ),
    );
    await click("수정 저장");
    expect((await screen.findByRole("alert")).textContent).toContain("확인해 주세요");
    await click("뒤로");
    // history.back()은 늦게 끝난다
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("저장하지 못했어요"));
    await click("이어서 고치기");
    expect(screen.getByText("선택", { exact: false }).textContent).toBe("선택 4시간");
  });

  it("칠하기 중 브라우저 뒤로 가기는 이름 단계로 가고, 제목에 포커스를 옮긴다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    expect(document.activeElement?.textContent).toBe("되는 시간을 칠해 주세요");
    await act(async () => window.history.back());
    await waitFor(() => expect(screen.getByLabelText("이름")).toBeTruthy());
    expect(document.activeElement?.textContent).toBe("가능한 시간을 알려주세요");
  });

  it("← 를 연달아 눌러도 방문 기록은 한 칸만 되돌린다", async () => {
    const { id } = await participantMeet();
    open(id);
    await enterName("지원");
    const back = vi.spyOn(window.history, "back");
    const arrow = screen.getByRole("button", { name: "뒤로" });
    act(() => {
      fireEvent.click(arrow);
      fireEvent.click(arrow);
    });
    expect(back).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByLabelText("이름")).toBeTruthy());
    back.mockRestore();
  });

  it("날짜만 모드는 돼요·애매를 보낸다", async () => {
    const { id } = await participantMeet({ mode: "date_only", timeStart: undefined, timeEnd: undefined });
    open(id);
    await enterName("지원");
    fireEvent.click(screen.getAllByRole("radio", { name: "돼요" })[0]!);
    fireEvent.click(screen.getAllByRole("radio", { name: "애매" })[1]!);
    await click("응답 제출");
    await waitFor(async () => expect((await responsesOf(id))[0]?.availability).toEqual({ yes: [0], maybe: [1] }));
  });

  it("요일 모드는 요일 열을 칠한다", async () => {
    const { id } = await participantMeet({ mode: "weekday", dates: undefined, weekdays: ["tue", "thu"] });
    open(id);
    await enterName("지원");
    await click("화요일 전부 토글");
    await click("응답 제출");
    await waitFor(async () => expect((await responsesOf(id))[0]?.availability.yes).toEqual([0, 1, 2, 3]));
  });

  it("없는 모임(404)과 만료(410)는 새 약속으로 안내한다", async () => {
    open("nothing000");
    expect(await screen.findByText("모임을 찾을 수 없어요")).toBeTruthy();
    cleanup();
    store.bury("goneMeet01", "expired");
    open("goneMeet01");
    expect(await screen.findByText("끝난 모임이에요")).toBeTruthy();
    expect(screen.getByRole("link", { name: "새 약속 만들기" })).toBeTruthy();
  });

  it("만든 직후에는 공유 시트가 열리고, 닫으면 공유하기에 포커스", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    window.history.pushState(null, "", `/m/${meet.id}?created=1`);
    open(meet.id, layer);
    const dialog = await screen.findByRole("dialog", { name: "링크가 만들어졌어요" });
    expect(window.location.search).toBe("");

    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await click("총무 링크 복사");
    expect(writeText.mock.calls[0]![0]).toBe(`${window.location.origin}/m/${meet.id}?k=${layer.storage.adminKey(meet.id)}`);
    await click("링크 복사");
    expect(writeText.mock.calls[1]![0]).toBe(`${window.location.origin}/m/${meet.id}`);

    writeText.mockRejectedValueOnce(new Error("denied"));
    await click("복사됨 ✓");
    expect(screen.getByRole("alert").textContent).toContain("길게 눌러");
    expect((screen.getByLabelText("복사할 주소") as HTMLInputElement).value).toContain(meet.id);

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(document.activeElement?.textContent).toBe("공유하기"));
  });

  it("총무는 공유와 내 응답 남기기를 본다", async () => {
    const layer = newLayer();
    const { meet } = await createMeet(layer);
    open(meet.id, layer);
    expect(await screen.findByRole("button", { name: "공유하기" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "나도 응답하기" })).toBeTruthy();
  });
});

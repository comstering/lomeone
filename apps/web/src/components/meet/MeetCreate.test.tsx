import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { NewMeet } from "@/app/(app)/meet/new/NewMeet";
import { ToastProvider } from "@/components/ui/Toast";
import { DataProvider } from "@/data/hooks";
import { BASE, newLayer, server } from "@/data/test-server";

import { MeetCreateForm, type CreateMeetBody } from "./MeetCreateForm";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
});

const TODAY = "2026-10-28"; // 수요일

function setup(create = vi.fn<(body: CreateMeetBody) => Promise<void>>(async () => {})) {
  render(
    <ToastProvider>
      <MeetCreateForm today={TODAY} timezone="Asia/Seoul" source="direct" create={create} />
    </ToastProvider>,
  );
  return create;
}
const day = (name: RegExp) => screen.getByRole("button", { name });
const submit = () => screen.getByRole("button", { name: "링크 만들기" });

describe("MeetCreateForm", () => {
  it("날짜 하나를 누르고 만들면 기본값으로 보낸다 (AC-01-2)", async () => {
    const create = setup();
    fireEvent.click(day(/10월 29일/));
    await act(async () => void fireEvent.click(submit()));
    expect(create).toHaveBeenCalledWith({
      title: "우리 모임",
      mode: "datetime",
      timezone: "Asia/Seoul",
      source: "direct",
      dates: ["2026-10-29"],
      timeStart: "09:00",
      timeEnd: "22:00",
    });
  });

  it("날짜가 없으면 보내지 않고 이유를 알린다", () => {
    const create = setup();
    expect(submit().getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(submit());
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("날짜를 하나 이상 골라 주세요");
  });

  it("지난 날짜는 고를 수 없다", () => {
    setup();
    fireEvent.click(day(/10월 28일/));
    expect(screen.queryByRole("button", { name: /10월 27일/ })).toBeNull();
  });

  it("끌면 지나간 날을 같은 상태로 맞추고, 누른 뒤의 click은 다시 뒤집지 않는다", () => {
    setup();
    const first = day(/10월 29일/);
    const second = day(/10월 30일/);
    let target = second;
    document.elementFromPoint = () => target;
    fireEvent.pointerDown(first, { button: 0 });
    fireEvent.pointerMove(second);
    // 시작 칸으로 돌아와 손을 떼면 브라우저가 click을 보낸다
    target = first;
    fireEvent.pointerUp(window);
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(second.getAttribute("aria-pressed")).toBe("true");
  });

  it("다른 칸에서 끌기를 끝내면 시작 칸의 다음 click은 그대로 처리한다", () => {
    setup();
    const first = day(/10월 29일/);
    document.elementFromPoint = () => day(/10월 30일/);
    fireEvent.pointerDown(first, { button: 0 });
    fireEvent.pointerMove(first);
    fireEvent.pointerUp(window);
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("false");
  });

  it("상한에서 끌면 한 번만 알리고, 렌더 전에 겹쳐 와도 31일을 넘지 않는다", () => {
    setup();
    const days = () => screen.getAllByRole("button", { name: /\d+월 \d+일 .요일/ });
    days().forEach((b) => fireEvent.click(b)); // 14
    fireEvent.click(screen.getByLabelText("다음 2주"));
    days().forEach((b) => fireEvent.click(b)); // 28
    fireEvent.click(screen.getByLabelText("다음 2주"));
    const [a, b, c, d, e] = days();
    fireEvent.click(a!);
    fireEvent.click(b!); // 30
    let target = c!;
    document.elementFromPoint = () => target;
    act(() => {
      fireEvent.pointerDown(c!, { button: 0 });
      for (const next of [d!, e!]) {
        target = next;
        fireEvent.pointerMove(next);
      }
    });
    expect(screen.getByText("31일 선택됨")).toBeTruthy();
  });

  it("요일 모드는 날짜만을 끄고 요일을 월→일 순으로 보낸다", async () => {
    const create = setup();
    fireEvent.click(screen.getByLabelText("날짜만"));
    fireEvent.click(screen.getByLabelText("요일로"));
    expect((screen.getByLabelText("날짜만") as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(day(/^목요일/));
    fireEvent.click(day(/^화요일/));
    await act(async () => void fireEvent.click(submit()));
    expect(create.mock.calls[0]![0]).toMatchObject({ mode: "weekday", weekdays: ["tue", "thu"] });
  });

  it("날짜만 모드는 시간을 묻지도 보내지도 않는다", async () => {
    const create = setup();
    fireEvent.click(screen.getByLabelText("날짜만"));
    expect(screen.queryByLabelText("시작 시간")).toBeNull();
    fireEvent.click(screen.getByText("이번 주말"));
    await act(async () => void fireEvent.click(submit()));
    const body = create.mock.calls[0]![0];
    expect(body.dates).toEqual(["2026-10-31", "2026-11-01"]);
    expect(body).not.toHaveProperty("timeStart");
  });

  it("끝 시간이 시작 이하면 막는다", () => {
    const create = setup();
    fireEvent.click(day(/10월 29일/));
    fireEvent.change(screen.getByLabelText("종료 시간"), { target: { value: "09:00" } });
    fireEvent.click(submit());
    expect(create).not.toHaveBeenCalled();
  });

  it("31일을 넘기지 않는다", () => {
    setup();
    const pickPage = () => screen.getAllByRole("button", { name: /\d+월 \d+일 .요일/ }).forEach((b) => fireEvent.click(b));
    pickPage();
    fireEvent.click(screen.getByLabelText("다음 2주"));
    pickPage();
    fireEvent.click(screen.getByLabelText("다음 2주"));
    pickPage();
    expect(screen.getByText("31일 선택됨")).toBeTruthy();
  });
});

describe("NewMeet", () => {
  const open = () => {
    const layer = newLayer();
    render(
      <DataProvider layer={layer}>
        <ToastProvider>
          <NewMeet />
        </ToastProvider>
      </DataProvider>,
    );
    // 오늘 날짜에 의존하지 않게 빠른 선택을 쓴다
    fireEvent.click(screen.getByText("다음 주 평일"));
    return layer;
  };

  it("만들면 총무 키를 저장하고 공유 시트를 연다. 닫으면 다시 공유하기에 포커스", async () => {
    const layer = open();
    fireEvent.click(submit());
    const dialog = await screen.findByRole("dialog", { name: "링크가 만들어졌어요" });
    const [mine] = layer.storage.myMeets();
    expect(mine!.role).toBe("admin");
    expect(layer.storage.adminKey(mine!.id)).toMatch(/^[0-9A-Za-z]{22}$/);

    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await act(async () => void fireEvent.click(screen.getByText("총무 링크 복사")));
    expect(writeText.mock.calls[0]![0]).toContain(`/m/${mine!.id}?k=${layer.storage.adminKey(mine!.id)}`);
    await act(async () => void fireEvent.click(screen.getByText("링크 복사")));
    expect(writeText.mock.calls[1]![0]).toBe(`${window.location.origin}/m/${mine!.id}`);

    writeText.mockRejectedValueOnce(new Error("denied"));
    await act(async () => void fireEvent.click(screen.getByText(/^(복사됨 ✓|링크 복사)$/, { selector: "button.bg-accent" })));
    expect(screen.getByRole("alert").textContent).toContain("길게 눌러");
    expect((screen.getByLabelText("복사할 주소") as HTMLInputElement).value).toContain(mine!.id);

    fireEvent.keyDown(dialog, { key: "Escape" });
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe("공유하기"));
  });

  it("연결이 끊기면 입력을 두고 다시 보낼 수 있다", async () => {
    server.use(http.post(`${BASE}/meets`, () => HttpResponse.error(), { once: true }));
    open();
    await act(async () => {
      fireEvent.click(submit());
      await delay(20);
    });
    expect((await screen.findByRole("alert")).textContent).toContain("연결이 불안정해요");
    expect(screen.getByText("5일 선택됨")).toBeTruthy();
    fireEvent.click(screen.getByText("다시 보내기"));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});

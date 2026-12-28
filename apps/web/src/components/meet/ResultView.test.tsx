import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Meet, MeetResponse } from "@/data/api";

import { ResultView } from "./ResultView";

afterEach(cleanup);

// 10/28(수)·10/29(목), 19:00~21:00 = 하루 4칸
const timeMeet = {
  mode: "datetime",
  dates: ["2026-10-28", "2026-10-29"],
  timeStart: "19:00",
  timeEnd: "21:00",
} as Meet;

const person = (name: string, yes: number[], maybe: number[] = []): MeetResponse => ({
  id: name,
  name,
  availability: { yes, maybe },
  createdAt: "2026-10-01T10:00:00Z",
  updatedAt: "2026-10-01T10:00:00Z",
});

function show(responses: MeetResponse[], meet: Meet = timeMeet) {
  const onShare = vi.fn();
  const view = (m: Meet) => <ResultView meet={m} responses={responses} summary={null} showCreate onShare={onShare} />;
  const { rerender } = render(view(meet));
  return { onShare, change: (next: Meet) => rerender(view(next)) };
}

const cards = () => within(screen.getByRole("list", { name: "추천" })).getAllByRole("listitem");
const cell = (name: RegExp) => screen.getByRole("gridcell", { name });
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

describe("ResultView (SCR-07)", () => {
  it("전원 가능한 시간을 1위로 글자로 보여 준다", () => {
    show([person("지원", [0, 1, 2, 3]), person("민수", [0, 1, 2, 3, 4, 5]), person("서연", [0, 1, 2, 3])]);
    expect(cards()[0]!.textContent).toContain("수 10/28 19:00–21:00");
    expect(cards()[0]!.textContent).toContain("전원 가능");
    expect(cards()[0]!.textContent).toContain("3/3명");
    expect(screen.queryByText(/모두 되는 시간은 없어요/)).toBeNull();
  });

  it("전원 가능한 시간이 없으면 알리고, 빠지는 사람 이름을 쓴다", () => {
    show([person("지원", [0, 1]), person("민수", [0, 1]), person("서연", [4, 5])]);
    expect(screen.getByText("모두 되는 시간은 없어요. 가장 많이 되는 시간이에요")).toBeTruthy();
    expect(cards()[0]!.textContent).toContain("서연 빠짐");
  });

  it("최소 길이보다 짧게라도 전원이 되는 칸이 있으면 없다고 하지 않는다", () => {
    show([person("지원", [0, 1, 2, 3, 4]), person("민수", [0, 1, 2, 3, 4]), person("서연", [4])]);
    expect(cards()[0]!.textContent).toContain("2/3명");
    expect(screen.queryByText(/모두 되는 시간은 없어요/)).toBeNull();
  });

  it("고른 뒤 앞에 날짜가 추가돼도 강조는 같은 날짜에 남는다", async () => {
    // 데이터가 바뀌면 서버가 칸 번호도 새 배치로 다시 준다
    const responses = [person("지원", [0, 1]), person("민수", [0, 1])];
    const { change } = show(responses);
    await act(async () => void fireEvent.click(within(cards()[0]!).getByRole("button")));
    for (const r of responses) r.availability.yes = [4, 5];
    change({ ...timeMeet, dates: ["2026-10-27", "2026-10-28", "2026-10-29"] });
    expect(cell(/10월 28일 .*오후 7시, /).dataset.hl).toBe("true");
    expect(cell(/10월 27일 .*오후 7시, /).dataset.hl).toBeUndefined();
  });

  it("1시간 겹침이 없으면 30분으로 낮추고 알린다", () => {
    show([person("지원", [0]), person("민수", [0, 1])]);
    expect(screen.getByText("1시간 이상 겹치는 시간이 없어 30분 단위로 보여줘요")).toBeTruthy();
  });

  it("추천 카드를 누르면 그 구간을 강조하고, 다시 누르면 푼다", async () => {
    show([person("지원", [0, 1]), person("민수", [0, 1])]);
    const card = within(cards()[0]!).getByRole("button");
    await act(async () => void fireEvent.click(card));
    expect(card.getAttribute("aria-pressed")).toBe("true");
    expect(cell(/10월 28일 .*오후 7시, /).dataset.hl).toBe("true");
    expect(cell(/10월 28일 .*오후 8시, /).dataset.hl).toBeUndefined();
    await act(async () => void fireEvent.click(card));
    expect(cell(/10월 28일 .*오후 7시, /).dataset.hl).toBeUndefined();
  });

  it("응답자를 누르면 그 사람의 칸만 남긴다", async () => {
    show([person("지원", [0]), person("민수", [1])]);
    await click("지원");
    expect(cell(/10월 28일 .*오후 7시, /).dataset.dim).toBeUndefined();
    expect(cell(/10월 28일 .*오후 7시 30분/).dataset.dim).toBe("true");
    await click("지원");
    expect(cell(/10월 28일 .*오후 7시 30분/).dataset.dim).toBeUndefined();
  });

  it("목록 시트에서 여섯 명 밖의 사람을 고르면 칩으로도 보인다", async () => {
    show(Array.from({ length: 8 }, (_, i) => person(`p${i}`, [i % 4])));
    const more = screen.getByRole("button", { name: "외 2명" });
    expect(more.getAttribute("aria-pressed")).toBeNull();
    expect(more.getAttribute("aria-haspopup")).toBe("dialog");
    await click("외 2명");
    await click(/^p7/);
    expect(screen.getByRole("button", { name: "p7" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("응답이 1명이면 추천 대신 공유를 권한다", async () => {
    const { onShare } = show([person("지원", [0, 1])]);
    expect(screen.queryByRole("list", { name: "추천" })).toBeNull();
    expect(screen.getByText(/아직 1명만 응답했어요/)).toBeTruthy();
    await click("공유");
    expect(onShare).toHaveBeenCalled();
  });

  it("날짜만 모드는 점수순 카드와 날짜별 막대를 보이고, 최소 길이 필터가 없다", () => {
    const meet = { mode: "date_only", dates: ["2026-11-07", "2026-11-08"] } as Meet;
    show([person("지원", [0], [1]), person("민수", [1], [])], meet);
    expect(cards()[0]!.textContent).toContain("11월 8일 (일)");
    expect(cards()[0]!.textContent).toContain("돼요 1 · 애매 1");
    expect(screen.getByRole("list", { name: "날짜별 응답" }).children).toHaveLength(2);
    expect(screen.queryByRole("group", { name: "최소 길이" })).toBeNull();
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("날짜별 막대는 최고 점수인 날을 모두 강조한다", () => {
    const meet = { mode: "date_only", dates: ["2026-11-07", "2026-11-08", "2026-11-09"] } as Meet;
    show([person("지원", [0, 1]), person("민수", [0, 1], [2])], meet);
    const bars = within(screen.getByRole("list", { name: "날짜별 응답" })).getAllByRole("listitem");
    expect(bars.map((b) => b.dataset.top)).toEqual(["true", "true", undefined]);
  });

  it("요일 모드는 '매주'로 쓴다", () => {
    const meet = { mode: "weekday", weekdays: ["wed"], timeStart: "19:00", timeEnd: "21:00" } as Meet;
    show([person("지원", [0, 1]), person("민수", [0, 1])], meet);
    expect(cards()[0]!.textContent).toContain("매주 수 19:00–20:00");
  });
});

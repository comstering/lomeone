import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./Button";
import { Sheet } from "./Sheet";
import { TextField } from "./TextField";
import { ToastProvider, useToast } from "./Toast";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Button", () => {
  it("loading 중에는 눌러도 동작·제출하지 않고 포커스를 받을 수 있다", () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading onClick={onClick}>
          보내기
        </Button>
      </form>,
    );
    const button = screen.getByRole("button");
    fireEvent.click(button);
    button.focus();
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
  });
});

describe("TextField", () => {
  it("라벨·도움말·오류를 입력칸에 연결한다", () => {
    render(<TextField label="이름" hint="20자까지" error="이미 있는 이름이에요" />);
    const input = screen.getByLabelText("이름");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const described = input.getAttribute("aria-describedby")!.split(" ");
    expect(described.map((id) => document.getElementById(id)!.textContent)).toEqual(["20자까지", "이미 있는 이름이에요"]);
  });
});

function SheetHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>열기</button>
      <Sheet open={open} onOpenChange={setOpen} title="모임 삭제">
        <Button>삭제</Button>
      </Sheet>
    </>
  );
}

describe("Sheet", () => {
  it("열면 시트 자체에 포커스, Esc로 닫으면 열었던 버튼으로 돌아간다", async () => {
    render(<SheetHarness />);
    const opener = screen.getByRole("button", { name: "열기" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "모임 삭제" });
    await vi.waitFor(() => expect(document.activeElement).toBe(dialog));
    fireEvent.keyDown(dialog, { key: "Escape" });
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(opener));
  });
});

const undo = vi.fn();

function ToastHarness() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast("복사했어요")}>짧게</button>
      <button onClick={() => toast("확정을 취소했어요", { action: { label: "알리기", onClick: undo } })}>액션</button>
    </>
  );
}

describe("Toast", () => {
  const setup = () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );
  };
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const status = () => screen.getByRole("status").textContent;

  it("3초 뒤 사라진다", () => {
    setup();
    fireEvent.click(screen.getByText("짧게"));
    wait(2999);
    expect(status()).toBe("복사했어요");
    wait(1);
    expect(status()).toBe("");
  });

  it("액션이 있으면 6초, 포커스가 있는 동안은 남는다", () => {
    setup();
    fireEvent.click(screen.getByText("액션"));
    const act_ = () => screen.getByRole("button", { name: "알리기" });
    fireEvent.focus(act_());
    wait(10_000);
    fireEvent.blur(act_());
    wait(5999);
    expect(status()).toContain("확정을 취소했어요");
    fireEvent.click(act_());
    expect(undo).toHaveBeenCalledTimes(1);
    expect(status()).toBe("");
  });
});

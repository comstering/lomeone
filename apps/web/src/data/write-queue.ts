// 낙관적 쓰기의 전송 대기열 (DEV-9). 자리(key)마다 마지막 요청 하나만 남기고, 같은 자리는 순서대로 보낸다.
import type { Schemas } from "@lomeone/api";
import { remapCells, type Layout } from "@lomeone/core";

import { ApiError, type Meet } from "./api";
import { layoutOf } from "./meet-layout";

export type WriteItem = { meetId: string; savedAt: string } & (
  | { kind: "response"; responderId: string; layout: Layout; body: Schemas["PutResponseRequest"] }
  | { kind: "confirm"; layout: Layout; body: Schemas["ConfirmRequest"] }
  | { kind: "unconfirm" }
);

/** sending·retrying = 화면에 먼저 반영해 둔 상태, failed = 되돌리고 안내 */
export interface WriteState {
  item: WriteItem;
  status: "sending" | "retrying" | "failed";
  error?: ApiError;
}

export interface WriteQueueOptions {
  send: (item: WriteItem) => Promise<unknown>;
  /** 끝날 때까지 덧칠(대기열 항목)을 남겨 둔다 */
  onSent: (item: WriteItem, result: unknown) => void | Promise<void>;
  onLayoutChanged: (meet: Meet) => void;
  /** 새로고침에 대비해 응답만 남긴다. 확정은 오래 지난 뒤 다시 보내면 남의 변경을 덮을 수 있다 */
  persist: (items: WriteItem[]) => void;
}

const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];
const MAX_REMAPS = 2;

export const slotKey = (meetId: string, kind: "response" | "confirmation") => `${meetId}:${kind}`;
const keyOf = (item: WriteItem) => slotKey(item.meetId, item.kind === "response" ? "response" : "confirmation");

interface Entry extends WriteState {
  attempt: number;
  remaps: number;
  timer?: ReturnType<typeof setTimeout>;
  running?: Promise<void>;
}

export class WriteQueue {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();
  private view: ReadonlyMap<string, WriteState> = new Map();
  private paused = false;

  constructor(private readonly options: WriteQueueOptions) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  snapshot = () => this.view;

  submit(item: WriteItem): void {
    const key = keyOf(item);
    const entry = this.entries.get(key);
    if (entry) {
      clearTimeout(entry.timer);
      Object.assign(entry, { item, status: "sending", error: undefined, attempt: 0, remaps: 0 });
    } else {
      this.entries.set(key, { item, status: "sending", attempt: 0, remaps: 0 });
    }
    this.changed();
    this.run(key);
  }

  /** 화면에서 내려간 동안은 아무것도 보내지 않고 아웃박스도 건드리지 않는다 */
  pause(): void {
    this.paused = true;
    for (const entry of this.entries.values()) clearTimeout(entry.timer);
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.retry();
    for (const key of this.entries.keys()) this.run(key);
  }

  /** 기다리는 재시도를 지금 보낸다 (다시 시도 버튼, 네트워크 복구) */
  retry(key?: string): void {
    for (const [k, entry] of this.entries) {
      if ((key && k !== key) || entry.status !== "retrying") continue;
      clearTimeout(entry.timer);
      entry.status = "sending";
      this.changed();
      this.run(k);
    }
  }

  /** 대기 중인 요청을 버린다. 이미 나간 요청이 있으면 끝날 때까지 기다린다 (삭제가 뒤에 도착하도록) */
  async cancel(key: string): Promise<void> {
    const entry = this.entries.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.entries.delete(key);
    this.changed();
    await entry.running;
  }

  private run(key: string): void {
    const entry = this.entries.get(key);
    if (this.paused || !entry || entry.running || entry.status !== "sending") return;
    entry.running = this.attempt(key, entry).finally(() => {
      entry.running = undefined;
      // 보내는 동안 새 요청이 들어온 경우
      if (this.entries.get(key) === entry && entry.status === "sending") this.run(key);
    });
  }

  private async attempt(key: string, entry: Entry): Promise<void> {
    const item = entry.item;
    const stale = () => this.entries.get(key) !== entry || entry.item !== item;
    try {
      const result = await this.options.send(item);
      if (this.entries.get(key) !== entry) return;
      await this.options.onSent(item, result);
      if (stale()) return;
      this.entries.delete(key);
    } catch (cause) {
      if (stale()) return;
      const error = cause instanceof ApiError ? cause : new ApiError("server");
      if (error.kind === "layout_changed" && error.problem?.meet) {
        const meet = error.problem.meet;
        this.options.onLayoutChanged(meet);
        const next = entry.remaps < MAX_REMAPS ? remap(item, meet) : null;
        if (next) {
          entry.item = next;
          entry.remaps += 1;
          this.changed();
          return;
        }
      }
      entry.error = error;
      if (error.retryable) {
        entry.status = "retrying";
        const backoff = BACKOFF_MS[Math.min(entry.attempt, BACKOFF_MS.length - 1)]!;
        entry.attempt += 1;
        if (!this.paused) entry.timer = setTimeout(() => this.retry(key), Math.max(backoff, error.retryAfterMs ?? 0));
      } else {
        entry.status = "failed";
      }
    }
    this.changed();
  }

  private changed(): void {
    this.view = new Map(
      [...this.entries].map(([key, { item, status, error }]) => [key, { item, status, error }]),
    );
    if (!this.paused) {
      this.options.persist(
        [...this.entries.values()].filter((e) => e.item.kind === "response" && e.status !== "failed").map((e) => e.item),
      );
    }
    for (const listener of this.listeners) listener();
  }
}

/** 새 레이아웃의 인덱스로 다시 계산한다. 버려지는 칸이 있으면 사용자가 다시 확인해야 하므로 null */
function remap(item: WriteItem, meet: Meet): WriteItem | null {
  if (item.kind === "unconfirm") return null;
  const layout = layoutOf(meet);
  const move = (cells: readonly number[]) => {
    const moved = remapCells(item.layout, layout, cells);
    return moved.dropped === 0 ? moved.cells : null;
  };
  if (item.kind === "confirm") {
    const cells = move(item.body.cells);
    return cells && { ...item, layout, body: { ...item.body, cells, layoutRev: meet.layoutRev } };
  }
  const yes = move(item.body.availability.yes);
  const maybe = move(item.body.availability.maybe ?? []);
  if (!yes || !maybe) return null;
  const availability = { yes, ...(maybe.length > 0 && { maybe }) };
  return { ...item, layout, body: { ...item.body, availability, layoutRev: meet.layoutRev } };
}

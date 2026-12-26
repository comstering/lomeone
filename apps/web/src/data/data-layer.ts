// API·저장소·전송 대기열을 묶는다. 화면은 hooks.tsx를 거쳐 쓴다.
import type { Schemas } from "@lomeone/api";

import { createAppStorage, type AppStorage } from "@/lib/storage/app-storage";
import { createSafeStorage } from "@/lib/storage/safe-storage";

import { ApiError, createApi, type Api, type Meet, type MeetResponse, type ResponseList } from "./api";
import { layoutOf } from "./meet-layout";
import { slotKey, WriteQueue, type WriteItem } from "./write-queue";

/** SWR 캐시 키. 총무 키 유무에 따라 본문(viewer)이 달라 키에 포함한다 */
export const meetKey = (id: string, adminKey: string | null) => ["meet", id, adminKey] as const;
export const responsesKey = (id: string) => ["responses", id] as const;

/** 캐시를 서버 값으로 바꾸는 방법. React 쪽에서 SWR mutate로 꽂는다 */
export interface Cache {
  setMeet(meet: Meet): void;
  updateResponses(meetId: string, update: (list: ResponseList) => ResponseList): void;
}

/** 저장해 둔 응답이 이보다 오래되면 다시 보내지 않는다 (DEV-23) */
const OUTBOX_TTL_MS = 24 * 60 * 60 * 1000;

export interface DataLayerOptions {
  baseUrl: string;
  storage?: AppStorage;
  api?: Api;
}

export function createDataLayer({ baseUrl, storage = createAppStorage(createSafeStorage()), api = createApi({ baseUrl }) }: DataLayerOptions) {
  let cache: Cache = { setMeet: () => {}, updateResponses: () => {} };

  const send = (item: WriteItem): Promise<unknown> => {
    if (item.kind === "response") {
      const identity = storage.identity(item.meetId);
      // 저장소가 지워진 뒤 남은 요청은 보낼 수 없다
      if (identity?.responderId !== item.responderId) return Promise.reject(new ApiError("forbidden"));
      return api.putResponse(item.meetId, item.responderId, identity.token, item.body);
    }
    const adminKey = storage.adminKey(item.meetId);
    return item.kind === "confirm"
      ? api.confirmMeet(item.meetId, adminKey, item.body)
      : api.cancelConfirmation(item.meetId, adminKey);
  };

  const queue = new WriteQueue({
    send,
    onSent: (item, result) => {
      if (item.kind !== "response") return cache.setMeet(result as Meet);
      const saved = result as MeetResponse;
      cache.updateResponses(item.meetId, (list) => ({
        ...list,
        responses: list.responses.some((r) => r.id === saved.id)
          ? list.responses.map((r) => (r.id === saved.id ? saved : r))
          : [...list.responses, saved],
      }));
    },
    onLayoutChanged: (meet) => cache.setMeet(meet),
    persist: (items) => storage.saveOutbox(items),
  });

  const now = () => new Date().toISOString();

  return {
    api,
    storage,
    queue,
    connect(next: Cache) {
      cache = next;
    },

    /** 새로고침 전에 못 보낸 응답을 다시 보낸다 */
    restore() {
      for (const item of storage.outbox<WriteItem>()) {
        if (Date.now() - Date.parse(item.savedAt) < OUTBOX_TTL_MS) queue.submit(item);
      }
    },

    /** 모임 생성은 낙관적이지 않다: 서버가 ID를 준다 */
    async createMeet(body: Schemas["CreateMeetRequest"]) {
      const created = await api.createMeet(body);
      storage.saveAdminKey(created.meet.id, created.adminKey);
      storage.rememberMeet({ id: created.meet.id, title: created.meet.title, role: "admin", savedAt: now() });
      return created;
    },

    submitResponse(meet: Meet, input: { name: string; yes: number[]; maybe?: number[] }) {
      const { responderId } = storage.ensureIdentity(meet.id);
      storage.rememberMeet({ id: meet.id, title: meet.title, role: "participant", savedAt: now() });
      const availability = { yes: input.yes, ...(input.maybe?.length && { maybe: input.maybe }) };
      queue.submit({
        kind: "response",
        meetId: meet.id,
        responderId,
        savedAt: now(),
        layout: layoutOf(meet),
        body: { name: input.name, layoutRev: meet.layoutRev, availability },
      });
    },

    confirm(meet: Meet, input: { cells: number[]; startTime?: string | null; endTime?: string | null }) {
      queue.submit({
        kind: "confirm",
        meetId: meet.id,
        savedAt: now(),
        layout: layoutOf(meet),
        body: { ...input, layoutRev: meet.layoutRev },
      });
    },

    cancelConfirmation(meetId: string) {
      queue.submit({ kind: "unconfirm", meetId, savedAt: now() });
    },

    async updateMeet(meetId: string, body: Schemas["UpdateMeetRequest"]) {
      const meet = await api.updateMeet(meetId, storage.adminKey(meetId), body);
      cache.setMeet(meet);
      return meet;
    },

    /** 총무는 아무 응답이나, 참여자는 자기 것만 */
    async deleteResponse(meetId: string, responderId: string) {
      const identity = storage.identity(meetId);
      const mine = identity?.responderId === responderId;
      if (mine) await queue.cancel(slotKey(meetId, "response"));
      await api.deleteResponse(meetId, responderId, {
        adminKey: storage.adminKey(meetId),
        token: mine ? identity.token : undefined,
      });
      cache.updateResponses(meetId, (list) => ({
        ...list,
        responses: list.responses.filter((r) => r.id !== responderId),
      }));
    },

    async deleteMeet(meetId: string) {
      await Promise.all([queue.cancel(slotKey(meetId, "response")), queue.cancel(slotKey(meetId, "confirmation"))]);
      try {
        await api.deleteMeet(meetId, storage.adminKey(meetId));
      } catch (error) {
        // 앞선 시도가 이미 지웠다
        if (!(error instanceof ApiError && error.kind === "deleted")) throw error;
      }
      storage.forgetMeet(meetId);
    },
  };
}

export type DataLayer = ReturnType<typeof createDataLayer>;

// 이 기기에 남기는 것 (ARCHITECTURE §5). 키 이름은 lm.*
import type { SafeStorage } from "./safe-storage";

/** 이 기기가 그 모임에서 쓰는 응답 신원. 토큰은 서버에 해시로만 남는다 */
export interface Identity {
  responderId: string;
  token: string;
}

export interface MyMeet {
  id: string;
  title: string;
  role: "admin" | "participant";
  savedAt: string;
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

// crypto.randomUUID는 iOS 15.3 이하 WebView에 없어 getRandomValues만 쓴다
const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function newToken(): string {
  let out = "";
  while (out.length < 22) {
    // 62의 배수 밖은 버려야 글자가 고르게 나온다
    for (const b of randomBytes(22)) if (b < 248 && out.length < 22) out += BASE62[b % 62];
  }
  return out;
}

export function newUuid(): string {
  const b = randomBytes(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createAppStorage(storage: SafeStorage) {
  const record = <T>(key: string) => storage.get<Record<string, T>>(key) ?? {};

  return {
    get persistent() {
      return storage.persistent;
    },
    adminKey: (meetId: string): string | null => record<string>("lm.adminKeys")[meetId] ?? null,
    saveAdminKey(meetId: string, key: string) {
      storage.set("lm.adminKeys", { ...record<string>("lm.adminKeys"), [meetId]: key });
    },
    identity: (meetId: string): Identity | null => record<Identity>("lm.responders")[meetId] ?? null,
    ensureIdentity(meetId: string): Identity {
      const existing = record<Identity>("lm.responders")[meetId];
      if (existing) return existing;
      const created = { responderId: newUuid(), token: newToken() };
      storage.set("lm.responders", { ...record<Identity>("lm.responders"), [meetId]: created });
      return created;
    },
    myMeets: (): MyMeet[] => storage.get<MyMeet[]>("lm.myMeets") ?? [],
    rememberMeet(meet: MyMeet) {
      const rest = (storage.get<MyMeet[]>("lm.myMeets") ?? []).filter((m) => m.id !== meet.id);
      const before = storage.get<MyMeet[]>("lm.myMeets")?.find((m) => m.id === meet.id);
      // 총무가 자기 모임에 응답해도 총무로 남는다
      const role = before?.role === "admin" ? "admin" : meet.role;
      storage.set("lm.myMeets", [{ ...meet, role }, ...rest]);
    },
    forgetMeet(meetId: string) {
      storage.set("lm.myMeets", (storage.get<MyMeet[]>("lm.myMeets") ?? []).filter((m) => m.id !== meetId));
    },
    /** 칠하기 안내(코치마크)는 한 번만 */
    coachSeen: (): boolean => storage.get<boolean>("lm.coachSeen") === true,
    markCoachSeen() {
      storage.set("lm.coachSeen", true);
    },
    outbox: <T>(): T[] => storage.get<T[]>("lm.outbox") ?? [],
    saveOutbox(items: readonly unknown[]) {
      storage.set("lm.outbox", items);
    },
  };
}

export type AppStorage = ReturnType<typeof createAppStorage>;

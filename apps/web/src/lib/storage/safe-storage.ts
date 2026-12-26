// 카톡 인앱·사파리 프라이빗에서는 localStorage가 없거나 쓰기가 막힐 수 있다. 그럴 땐 메모리에만 둔다.
export interface SafeStorage {
  get<T>(key: string): T | null;
  set(key: string, value: unknown): void;
  /** 한 번이라도 저장에 실패했으면 false. 화면이 "총무 링크를 복사해 두세요"를 안내하는 데 쓴다 */
  readonly persistent: boolean;
}

export function createSafeStorage(backend: () => Storage = () => window.localStorage): SafeStorage {
  const memory = new Map<string, unknown>();
  let persistent = true;

  return {
    get<T>(key: string): T | null {
      // 저장에 실패한 키만 메모리를 먼저 본다. 나머지는 다른 탭이 쓴 값도 읽는다
      if (memory.has(key)) return memory.get(key) as T;
      try {
        const raw = backend().getItem(key);
        return raw === null ? null : (JSON.parse(raw) as T);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        backend().setItem(key, JSON.stringify(value));
        memory.delete(key);
      } catch {
        persistent = false;
        memory.set(key, value);
      }
    },
    get persistent() {
      return persistent;
    },
  };
}

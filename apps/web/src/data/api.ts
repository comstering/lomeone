// openapi.yaml의 작업별 호출 (DEV-23: 생성 타입 위의 얇은 fetch 래퍼)
import type { Schemas } from "@lomeone/api";

export type Meet = Schemas["Meet"];
export type ResponseList = Schemas["ResponseList"];
export type MeetResponse = Schemas["Response"];

/** 서버가 준 problem 코드, 또는 연결 실패(network)·그 밖의 서버 오류(server) */
export type ErrorKind = Schemas["Problem"]["code"] | "network" | "server";

export class ApiError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly status?: number,
    readonly problem?: Schemas["Problem"],
    readonly retryAfterMs?: number,
  ) {
    super(kind);
    this.name = "ApiError";
  }

  /** 같은 요청을 다시 보내면 될 수도 있는 오류 */
  get retryable(): boolean {
    return this.kind === "network" || this.kind === "server" || this.kind === "rate_limited";
  }
}

export interface ApiOptions {
  baseUrl: string;
  timeoutMs?: number;
}

interface Init {
  method?: string;
  body?: unknown;
  adminKey?: string | null;
  token?: string;
}

export function createApi({ baseUrl, timeoutMs = 10_000 }: ApiOptions) {
  async function call<T>(path: string, { method = "GET", body, adminKey, token }: Init = {}): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (adminKey) headers["X-Admin-Key"] = adminKey;
    if (token) headers["X-Responder-Token"] = token;

    // AbortSignal.timeout은 구버전 WebView에 없다
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    let response: Response;
    let text: string;
    try {
      // 조건부 요청(ETag)은 브라우저 HTTP 캐시에 맡긴다 (DEV-21)
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      text = await response.text();
    } catch {
      throw new ApiError("network");
    } finally {
      clearTimeout(timer);
    }

    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      throw new ApiError("server", response.status);
    }
    if (response.ok) return data as T;

    // 프록시·호스팅의 HTML 404 같은 것을 "모임 없음"으로 읽지 않는다: code가 있는 본문만 믿는다
    const problem = data as Schemas["Problem"] | undefined;
    const retryAfter = Number(response.headers.get("Retry-After"));
    const retryAfterMs = retryAfter > 0 ? retryAfter * 1000 : undefined;
    if (response.status === 429) throw new ApiError("rate_limited", 429, problem, retryAfterMs);
    if (response.status >= 500 || !problem?.code) throw new ApiError("server", response.status, problem);
    throw new ApiError(problem.code, response.status, problem);
  }

  const meet = (id: string) => `/meets/${encodeURIComponent(id)}`;

  return {
    createMeet: (body: Schemas["CreateMeetRequest"]) =>
      call<Schemas["CreateMeetResponse"]>("/meets", { method: "POST", body }),
    getMeet: (id: string, adminKey?: string | null) => call<Meet>(meet(id), { adminKey }),
    updateMeet: (id: string, adminKey: string | null, body: Schemas["UpdateMeetRequest"]) =>
      call<Meet>(meet(id), { method: "PATCH", adminKey, body }),
    deleteMeet: (id: string, adminKey: string | null) => call<void>(meet(id), { method: "DELETE", adminKey }),
    confirmMeet: (id: string, adminKey: string | null, body: Schemas["ConfirmRequest"]) =>
      call<Meet>(`${meet(id)}/confirmation`, { method: "PUT", adminKey, body }),
    cancelConfirmation: (id: string, adminKey: string | null) =>
      call<Meet>(`${meet(id)}/confirmation`, { method: "DELETE", adminKey }),
    listResponses: (id: string) => call<ResponseList>(`${meet(id)}/responses`),
    putResponse: (id: string, responderId: string, token: string, body: Schemas["PutResponseRequest"]) =>
      call<MeetResponse>(`${meet(id)}/responses/${responderId}`, { method: "PUT", token, body }),
    deleteResponse: (id: string, responderId: string, auth: { adminKey?: string | null; token?: string }) =>
      call<void>(`${meet(id)}/responses/${responderId}`, { method: "DELETE", ...auth }),
  };
}

export type Api = ReturnType<typeof createApi>;

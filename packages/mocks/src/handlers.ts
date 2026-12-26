import { HttpResponse, http, type HttpResponseResolver } from "msw/http";

import { MockProblem, badRequest } from "./errors";
import { asObject, type Body } from "./input";
import type { Credentials, MockStore } from "./store";

export interface HandlerOptions {
  /** 기본값 `*\/v1`: 어느 origin이든 /v1 아래를 가로챈다 */
  baseUrl?: string;
}

interface Context {
  request: Request;
  meetId: string;
  responderId: string;
  credentials: Credentials;
  body: () => Body;
}

function problem(error: MockProblem): HttpResponse<string> {
  return new HttpResponse(JSON.stringify(error.body), {
    status: error.body.status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

function handle(run: (context: Context) => Response): HttpResponseResolver {
  return async ({ request, params }) => {
    const text = await request.text();
    const context: Context = {
      request,
      meetId: String(params.meetId),
      responderId: String(params.responderId),
      credentials: {
        adminKey: request.headers.get("X-Admin-Key"),
        responderToken: request.headers.get("X-Responder-Token"),
      },
      // 본문 오류는 권한·상태 검사 뒤에 알려야 해서 늦게 읽는다
      body: () => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          throw badRequest("", "JSON이 아니에요");
        }
        return asObject(parsed);
      },
    };
    try {
      return run(context);
    } catch (error) {
      if (error instanceof MockProblem) return problem(error);
      throw error;
    }
  };
}

function conditional(request: Request, etag: string, body: object, extra?: Record<string, string>): Response {
  const headers = { ETag: etag, "Cache-Control": "no-cache", ...extra };
  if (request.headers.get("If-None-Match") === etag) return new HttpResponse(null, { status: 304, headers });
  return HttpResponse.json(body as Record<string, unknown>, { headers });
}

const noContent = () => new HttpResponse(null, { status: 204 });

export function createHandlers(store: MockStore, { baseUrl = "*/v1" }: HandlerOptions = {}) {
  const meets = `${baseUrl}/meets`;
  const meet = `${meets}/:meetId`;
  const confirmation = `${meet}/confirmation`;
  const responses = `${meet}/responses`;
  const response = `${responses}/:responderId`;

  return [
    http.post(meets, handle(({ body }) => HttpResponse.json(store.create(body()), { status: 201 }))),
    http.get(
      meet,
      handle(({ request, meetId, credentials }) => {
        const { meet: data, etag } = store.get(meetId, credentials.adminKey);
        return conditional(request, etag, data, { Vary: "X-Admin-Key" });
      }),
    ),
    http.patch(
      meet,
      handle(({ meetId, credentials, body }) => HttpResponse.json(store.update(meetId, credentials, body))),
    ),
    http.delete(
      meet,
      handle(({ meetId, credentials }) => {
        store.remove(meetId, credentials);
        return noContent();
      }),
    ),
    http.put(
      confirmation,
      handle(({ meetId, credentials, body }) => HttpResponse.json(store.confirm(meetId, credentials, body))),
    ),
    http.delete(
      confirmation,
      handle(({ meetId, credentials }) => HttpResponse.json(store.cancelConfirmation(meetId, credentials))),
    ),
    http.get(
      responses,
      handle(({ request, meetId }) => {
        const { list, etag } = store.list(meetId);
        return conditional(request, etag, list);
      }),
    ),
    http.put(
      response,
      handle(({ meetId, responderId, credentials, body }) => {
        const result = store.putResponse(meetId, responderId, credentials, body);
        return HttpResponse.json(result.response, { status: result.created ? 201 : 200 });
      }),
    ),
    http.delete(
      response,
      handle(({ meetId, responderId, credentials }) => {
        store.deleteResponse(meetId, responderId, credentials);
        return noContent();
      }),
    ),
    http.get(
      `${baseUrl}/public/meets/:meetId/summary`,
      handle(({ meetId }) => HttpResponse.json(store.summary(meetId))),
    ),
  ];
}

import type { Schemas } from "@lomeone/api";

export type Problem = Schemas["Problem"];
export type ProblemCode = Problem["code"];
export type EditReason = NonNullable<Problem["reason"]>;

const STATUS: Record<ProblemCode, number> = {
  validation_failed: 422,
  forbidden: 403,
  not_found: 404,
  expired: 410,
  deleted: 410,
  name_taken: 409,
  meet_full: 409,
  layout_changed: 409,
  edit_not_allowed: 422,
  meet_confirmed: 423,
  meet_closed: 423,
  rate_limited: 429,
};

/** 스토어가 던지고 핸들러가 problem+json으로 바꾼다 */
export class MockProblem extends Error {
  readonly body: Problem;

  constructor(code: ProblemCode, extra: Partial<Omit<Problem, "code">> = {}) {
    super(code);
    this.body = { type: "about:blank", title: code, status: STATUS[code], ...extra, code };
  }
}

export function invalid(field: string, message: string): MockProblem {
  return new MockProblem("validation_failed", { errors: [{ field, message }] });
}

/** JSON·타입 오류는 422가 아니라 400 */
export function badRequest(field: string, message: string): MockProblem {
  return new MockProblem("validation_failed", { status: 400, errors: [{ field, message }] });
}

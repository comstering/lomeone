// openapi.yaml에서 생성한 타입 (schema.d.ts는 `pnpm --filter @lomeone/api generate`로 만든다. 직접 고치지 않는다)
import type { components } from "./schema";

export type { components, operations, paths } from "./schema";

/** 스키마 이름으로 바로 꺼내 쓰는 단축: `Schemas["Meet"]` */
export type Schemas = components["schemas"];

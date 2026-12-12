# 로미원 (lomeone)

가능한 시간을 칠하면 모두 되는 시간을 알려주는 약속 잡기 웹 서비스의 프론트엔드.
기획은 `lomeone-prd`, 디자인은 `lomeone-design` 레포에서 관리한다 (이 레포는 프론트엔드 전용). 개발 문서는 [`docs/develop/`](docs/develop/), 진행 현황은 [`docs/develop/PROGRESS.md`](docs/develop/PROGRESS.md).

## 구조

```
apps/web/        Next.js 앱
packages/core/   순수 도메인 로직 (슬롯·추천·히트맵 …) — 런타임 의존성 0개, DOM·Node API 사용 불가
packages/api/    OpenAPI 계약 (openapi.yaml)
docs/develop/   프론트엔드 개발 문서 (진행·결정·아키텍처)
```

백엔드는 별도 저장소/구현이며, 이 레포는 프론트엔드 전용이다.

## 개발

pnpm(버전은 `package.json`의 `packageManager`)과 Node 22.18 이상이 필요하다.

```bash
pnpm install
pnpm dev          # apps/web 개발 서버
pnpm typecheck    # 전체 타입 검사
pnpm lint
pnpm test
pnpm build
```

특정 패키지만: `pnpm --filter @lomeone/core test`

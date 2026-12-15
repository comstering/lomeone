# PROGRESS — 개발 진행 기록 (세션 인수인계)

> **새 세션은 이 파일부터 읽는다.** 그다음 `DECISIONS.md` → `OPEN-QUESTIONS.md` → `ARCHITECTURE.md` → `CLAUDE.md`(규칙).
> 작업 단위가 끝날 때마다 §3·§4·§6을 **그 자리에서** 갱신한다. 세션은 언제 끊길지 모른다.
> 최종 갱신: 2026-12-12 (W-6 토큰 이식)

## 0. 30초 요약
- **무엇**: 로미원(lomeone) 1단계 "약속"(가능 시간 칠하기 → 모두 되는 시간 추천) **프론트엔드**를 만든다. 기획 `../../../lomeone-prd/`(PRD v1.2), 시안 `../../../lomeone-design/`(v0.4).
- **스택(확정)**: Next.js 16 App Router · Vercel · Tailwind 4 · SWR 폴링 · OpenAPI 계약 + MSW 목. **백엔드는 사용자가 따로 구현해 API로 제공**(이 레포는 프론트 전용).
- **지금 단계**: 골격(#17)·core 추천(#18) 머지. `.ics`·구글 캘린더 링크는 #19가 base 브랜치로 머지돼 `main`에 빠져 있어 `fix/land-core-ics`로 다시 올림. Vitest 59건. W-6(`feat/design-tokens`): 디자인 토큰·Pretendard 이식, 샘플 `/tokens` — PR 검수 대기. 제품 화면은 아직 없음.
- **작업 방식**: 단위(W-n) 하나 = PR 하나. 올리고 멈춘다. 순서·완료 기준은 **`ROADMAP.md`**가 단일 출처. 쌓는 PR은 만들지 않는다.
- **다음에 할 일**: `ROADMAP.md`의 "바로 할 것"(W-4~W-7). UI 단위 전에 `../../../lomeone-design/DESIGN-SPEC.md`(v0.4)를 다시 읽는다.

## 1. 역할과 사용자 선호
- 나(Claude)는 전문 개발자. 사용자와 **논의하며 하나씩 결정**하는 방식을 선호한다 (질문을 설명해 주면 항목별로 답함). 결정은 즉시 `DECISIONS.md`에 `DEV-n`으로 기록.
- 사용자는 비용 최소·OSS·k8s self-host를 선호한다(분석 도구 논의). DevOps가 Observability/이벤트 수집 도구(Segment, Amplitude 등)를 별도로 검증 중이다.
- 사용자가 "기존 라이프커브 프로젝트는 전부 지우고 새로 시작해도 된다"고 승인함 (DEV-4). 단, **지우는 건 설계 승인 후 별도 PR**.
- 카톡 인앱 실기기 확인은 자동화 불가라 범위에서 제외하기로 함(DEV-12) → 수동 체크리스트로 남긴다.

## 2. 규칙·환경 함정 (꼭 읽을 것)
- `main` 직접 커밋·push 금지. `origin/main`에서 새 브랜치 → push → `gh pr create --base main`. **머지·로컬 main pull은 사용자가 한다** (사용자가 "pull해줘"라고 명시하면 `git fetch origin main:main`으로 체크아웃을 건드리지 않고 갱신).
- 커밋 메시지 `feat:`/`refactor:`/`fix:`/`docs:` + 시스템이 주는 Co-Authored-By 줄. PR 본문 끝에 Generated with 줄.
- **작업 트리가 둘이다.** 메인 체크아웃 `~/Programming/lomeone`은 디자인 세션이 브랜치를 계속 바꾼다(최근 `feat/design-v2-1`). **개발 문서/코드는 worktree `~/Programming/lomeone-develop`에서 작업**한다. worktree가 없으면: `git worktree add ../lomeone-develop -b <새브랜치> origin/main`.
- 디자인 세션은 `../../../lomeone-design/PROGRESS.md`로 따로 인수인계한다. 디자인이 바뀌면 `../../../lomeone-design/DESIGN-SPEC.md`를 다시 읽을 것(현재 v0.2).
- `apps/web/AGENTS.md`: Next 16은 기존 지식과 다르다 → **코딩 전 `apps/web/node_modules/next/dist/docs/`의 관련 문서를 먼저 읽는다**. 루트 `AGENTS.md`: Turborepo도 설치 버전 문서(`turbo` 패키지 `docs/README.md`)를 먼저 읽는다. (라이프커브 삭제 후 새 앱 기준으로 다시 확인)
- 스킬은 `.claude/skills/`(design-taste-frontend, impeccable, vercel-react-best-practices, web-design-guidelines, playwright-best-practices 등). UI 구현 단계에서 활용. 새 스킬은 설치 전 사용자 확인.

## 3. 현재 상태

### Git / PR (2026-11-04 기준)
| 항목 | 상태 |
| --- | --- |
| PR #12 (개발 컨텍스트·결정·분석 비교) | ✅ 머지됨, 로컬 `main` = `f8c7e5e` |
| PR #13 (ARCHITECTURE.md 초안) | ✅ 머지 (DEV-13) |
| PR #14 (디자인 v0.3) | ✅ 머지. `origin/main`=`f181ab5` |
| `feat/init-monorepo` (초기화) | 🟡 PR 검토 대기 |
| 나머지 로컬 브랜치(`design`, `prd`, `feat/*`, `fix/design-review`, `docs/design-progress`) | 모두 머지 완료(미머지 커밋 0). 삭제는 사용자 지시 시 |
| 코드 | 없음. 라이프커브 코드(`apps/`, `packages/engine`, `packages/rules`, `docs/lifecurve/`)는 아직 그대로 |

### 결정 현황 (상세는 `DECISIONS.md`)
| ID | 요지 |
| --- | --- |
| DEV-1 | 프론트 전용, 백엔드는 별도(사용자), Vercel |
| DEV-2 | Next.js 16 App Router |
| DEV-3 | 실시간 = SWR 폴링 5~10초 (훅 뒤에 숨겨 SSE 교체 가능) |
| DEV-4 | 라이프커브 전부 삭제 후 새 pnpm+Turborepo 모노레포 |
| DEV-5 | OpenAPI 스펙 단일 출처 → 타입/클라이언트 생성 |
| DEV-6 | 브라우저→백엔드 직접 호출(CORS), BFF 없음 |
| DEV-7 | MSW 목 + 계약 먼저 (E2E에도 같은 목) |
| DEV-8 | 추천 계산 = 클라이언트 순수 함수(`packages/core`) |
| DEV-9 | 낙관적 업데이트 + 멱등 PUT, 실패 시 선택 유지·재시도, 모임 생성만 비낙관적 |
| DEV-10 | OG = Next 서버가 백엔드 공개 요약 API 호출 → `next/og` |
| DEV-11 | Tailwind 4 + 토큰 이식, 컴포넌트 직접 구현(Sheet/Dialog만 Radix), SlotGrid 직접 |
| DEV-12 | 테스트 = Vitest + Playwright(+MSW) + 그리드 컴포넌트. 카톡 인앱 실기기 제외 |

### 미결 (`OPEN-QUESTIONS.md`)
- **Q-7 분석/이벤트 도구**: 사용자가 DevOps 검증 후 직접 선택(보류). 비교 분석은 `ANALYTICS-COMPARISON.md`(Umami 임시 추천, 어댑터 구조 권고). 프론트는 `track()` 어댑터로 대비.
- **Q-9** 슬롯 전송 포맷(비트맵/인덱스 배열), 응답자 토큰 발급 주체(클라이언트 생성 권장) / **Q-10** 에러 포맷(problem+json?)·엔드포인트 목록 → OpenAPI 초안에서 확정.
- **Q-11** `ARCHITECTURE.md` 초안 승인 (PR #13).

### 최신 기획 포인트 (구현 시 놓치기 쉬운 것)
- 응답 수정은 **응답한 기기(응답자 토큰)에서만**. 같은 이름이 이미 있으면 막는다(덮어쓰기 불가). 총무는 응답 삭제 가능.
- 모드 3종: 날짜+시간 / 날짜만(돼요·애매·안돼요, 점수 1/0.5) / 요일(매주 반복, .ics RRULE).
- 추천: Top3, 공동 순위(1·1·3), 최소 길이 필터 기본 1시간 → 겹침 없으면 30분 자동 폴백.
- 총무 키: URL `?k=` 진입 시 저장 후 주소창에서 제거. 총무 링크 붙여넣기 열기, 카톡 "나와의 채팅 저장" 안내.
- `/m/[id]` 화면은 (보는 사람 × 모임 상태)로 결정 (PRD-01 §5.3). 모임 페이지는 전부 noindex.
- 성능 예산: 초기 JS 랜딩 ≤100KB / 모임 ≤150KB gzip, 칠하기 INP ≤100ms, LCP ≤2.0s.

### 아직 안 한 것
- **W-6 토큰**: 실기기·구버전 카톡 WebView 렌더, Pretendard 서브셋(375KB, 단일 파일)의 LCP·CLS 실측(Lighthouse 미실행), 서브셋에서 빠진 글자 확인, 키보드 Tab 포커스 링 육안 확인. 확인 필요 항목은 PR 본문
- 카톡 인앱 실기기, 카톡 미리보기 캐시/썸네일, 색각 실사용자 확인 (수동, 출시 전 체크리스트)
- OpenAPI 초안, `BACKEND-REQUESTS.md` 최종본(현재는 요구 메모 수준), `ROADMAP.md`
- 라이프커브 삭제 + 새 모노레포 골격 + CI, `core`·`web` 구현 전부
- 루트 `CLAUDE.md` 로미원용으로 재작성 (현재는 라이프커브 내용)

## 4. 다음 할 일 (순서대로)
1. ~~PR #13 확인~~ 완료(머지, DEV-13).
2. ~~OpenAPI 초안~~ 완료(PR #16 머지, DEV-14). 남은 일: 디자인 v0.4 대비 필드 누락 점검(OpenAPI 린터는 아직 안 돌렸다), `BACKEND-REQUESTS.md` 최종본을 백엔드에 전달.
3. ~~초기화 PR~~ 완료(PR #17 머지). 남은 일: `packages/api`에 OpenAPI → TS 타입/클라이언트 생성 연결, `packages/mocks`(MSW) 추가, 번들 예산 검사(CI TODO), 토큰 이식(`globals.css @theme`).
4. ~~`core` 구현(TDD)~~ 완료(PR #18 + `feat/core-ics`). `.ics`는 고정 UTC 오프셋 방식(DEV-16). 요일 모드 추천은 `recommend`에 dayCount=요일 수로 쓰고, 요일 모드 첫 회차 날짜는 `nextWeekdayOnOrAfter(오늘, 요일)`로 구한다.
5. **SlotGrid 프로토타입** + INP 실측 → 이후 화면(홈/랜딩 → 생성 → 공유 → 응답 → 결과 → 총무/확정 → 내 모임 → gone).
6. `ROADMAP.md`로 구현 순서·스토리 분해를 문서화(체크리스트 형태, 끝낼 때마다 갱신).
7. Q-7 결정이 나면 analytics 어댑터 구현체 추가.

## 5. 이 세션에서 만든 파일 (`docs/develop/`)
| 파일 | 용도 |
| --- | --- |
| `CLAUDE.md` | 이 디렉터리 작업 규칙 |
| `PROGRESS.md` | 이 문서 (인수인계 단일 출처) |
| `DECISIONS.md` | 확정 결정 DEV-1~12 + 근거(Q-8 비교표 보존) |
| `OPEN-QUESTIONS.md` | 대기 질문 Q-7, Q-9~11 |
| `BACKEND-REQUESTS.md` | 백엔드에 요청할 API 요구(초안) |
| `ANALYTICS-COMPARISON.md` | Q-7 분석 도구 비교(웹 검색 요약 기반 → 도입 전 각 저장소에서 재확인) |
| `ARCHITECTURE.md` | 프론트 설계 초안 |
| `packages/api/openapi.yaml` | API 계약 v0.1 (DEV-14). 원래 `docs/develop/openapi-draft.yaml`. 타입은 `src/schema.d.ts`(생성, 커밋) |
| 메모리 | `develop-handoff-progress.md`(시작 시 이 파일 읽기 규칙) — 사용자 홈 `.claude/projects/.../memory/` |

## 6. 로그 (최신이 위)
| 날짜 | 내용 |
| --- | --- |
| 2026-12-06 | `feat/core-ics`: `civil.ts`(Date 없는 달력 계산)·`ics.ts`(`buildIcs`·`googleCalendarUrl`) 구현, DEV-16(고정 오프셋·UTC 변환). Vitest 59건, BYDAY 보정·75옥텟 접기를 일부러 깨서 테스트가 잡는지 확인. **실제 캘린더 앱(iOS·구글·삼성)에서 열어 보는 AC-05-2는 수동 확인 필요 — 아직 안 함** |
| 2026-12-06 | `feat/core-recommend`: core에 `types`·`heatmap`·`recommend`(+`recommendWithFallback`)·`date-only`·`view` 구현. 시안 `m.html candidates()`를 참조 구현으로 이식. Vitest 40건 통과, 겹침 제외·최대 구간 조건을 일부러 깨서 테스트가 잡는지 확인함. 판단: 날짜만 모드는 점수 0인 날을 추천에서 제외, `closed`(P1 마감)는 PRD §5.3에 행이 없어 참여자=결과·총무=총무 화면으로 가정 |
| 2026-12-06 | W-4(`feat/api-types`): `packages/api`에 `openapi-typescript`·`@redocly/cli` 추가, `generate`·`lint`·`typecheck` 스크립트, 생성물 커밋 + CI 최신 검사(DEV-17). 스펙 린트 에러 4·경고 4 → 0 (인증 없는 4개 작업에 `security: []` 명시, 태그 설명·라이선스 추가). DEV-14 확정 반영해 스펙 머리말의 '확정 전' 문구 제거, `NEXT_PUBLIC_API_BASE` → `_URL` 오타 수정. 생성 결정성·루트 typecheck/lint/test/build 통과 |
| 2026-12-06 | 초기화 PR(`feat/init-monorepo`): 라이프커브 삭제, 루트 `lomeone`, `apps/web` 최소 앱, `packages/core`(슬롯 유틸+테스트), `packages/api/openapi.yaml`(draft 이동), CI에서 bundle 단계 제거, 루트 CLAUDE.md·README 재작성. typecheck·lint·test(5)·build 로컬 통과. DEV-14·15 |
| 2026-11-08 | `openapi-draft.yaml` v0.1 작성(6경로·12스키마). 검증은 YAML 파싱·$ref 연결 확인만, OpenAPI 린터는 미실행. Q-11→DEV-13. 디자인 v0.3 반영은 아직 |
| 2026-11-04 | 세션 종료 전 인수인계 정리: 이 파일을 전면 재작성(0. 요약, 함정, Git/PR 현황, 다음 할 일). PR #13 열림 확인 |
| 2026-10-31 | PR #12 머지 확인·main 최신화. Q-7 보류 기록. `ARCHITECTURE.md` 초안 작성 → PR #13 |
| 2026-10-30 | Q-4~6 확정(DEV-10~12). Q-7 분석 도구 비교 분석 작성. develop 브랜치 rebase → PR #12 |
| 2026-10-30 | 추천 계산 A 확정(DEV-8), 낙관적 업데이트 패턴 합의(DEV-9) |
| 2026-10-28 | API 계약(OpenAPI)·직접 호출(CORS)·MSW 목 확정(DEV-5~7) |
| 2026-10-28 | PRD·디자인 읽음. 스택 1차 합의(DEV-1~4). `docs/develop` 인수인계 체계 생성 |

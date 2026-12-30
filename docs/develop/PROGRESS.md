# PROGRESS — 개발 진행 기록 (세션 인수인계)

> **새 세션은 이 파일부터 읽는다.** 그다음 `DECISIONS.md` → `OPEN-QUESTIONS.md` → `ARCHITECTURE.md` → `CLAUDE.md`(규칙).
> 작업 단위가 끝날 때마다 §3·§4·§6을 **그 자리에서** 갱신한다. 세션은 언제 끊길지 모른다.
> 최종 갱신: 2026-12-30 (PC 패널 폭·다크 선택 표시·계약 주석)

## 0. 30초 요약
- **무엇**: 로미원(lomeone) 1단계 "약속"(가능 시간 칠하기 → 모두 되는 시간 추천) **프론트엔드**를 만든다. 기획 `../lomeone-prd/`(PRD v1.4), 시안 `../lomeone-design/`(v0.4).
- **스택(확정)**: Next.js 16 App Router · Vercel · Tailwind 4 · SWR 폴링 · OpenAPI 계약 + MSW 목. 백엔드는 별도(이 레포는 프론트 전용).
- **지금 단계**: W-0~W-11, 디자인 #5 반영(#35), 목 마감·만료 규칙(#36), W-12(결과·추천, DEV-28, #37) 머지. 총무 흐름(W-13)이 없어 아직 운영에 내보낼 상태는 아니다.
- **작업 방식**: 단위(W-n) 하나 = PR 하나. `code-reviewer` 검수 통과 후 PR을 올리고 멈춘다. 순서·완료 기준은 **`ROADMAP.md`**가 단일 출처. 쌓는 PR은 만들지 않는다.
- **방향(2026-12-25 사용자 결정)**: Phase 1부터 순차 진행.

## 1. 역할과 사용자 선호
- 사용자와 **논의하며 하나씩 결정**하는 방식을 선호한다. 결정은 즉시 `DECISIONS.md`에 `DEV-n`으로 기록.
- 사용자는 비용 최소·OSS·k8s self-host를 선호한다(분석 도구 논의). DevOps가 이벤트 수집 도구를 별도로 검증 중.
- 카톡 인앱 실기기 확인은 자동화 불가라 범위에서 제외(DEV-12) → 수동 체크리스트로 남긴다.

## 2. 규칙·환경 함정 (꼭 읽을 것)
- `main` 직접 커밋·push 금지. `origin/main`에서 새 브랜치 → 검수 → push → `gh pr create --base main`. **머지·로컬 main pull은 사용자가 한다.**
- 커밋 메시지 `feat:`/`refactor:`/`fix:`/`docs:` + Co-Authored-By 줄. PR 본문 끝에 Generated with 줄.
- 레포 위치는 `lomeone-agents/lomeone`. **작업은 `lomeone-agents/.worktrees/` 아래 worktree에서** 하고 메인 체크아웃은 건드리지 않는다. `~/Programming/lomeone*`은 옛 위치라 쓰지 않는다.
- `apps/web/AGENTS.md`: Next 16은 기존 지식과 다르다 → 코딩 전 `apps/web/node_modules/next/dist/docs/`를 읽는다. 루트 `AGENTS.md`: Turborepo도 설치 버전 문서를 먼저 읽는다.
- 스킬은 `.claude/skills/`. 필요하면 `skill-finder` 절차로 직접 추가하고 루트 `CLAUDE.md`에 기록한다.
- 목 켜기: `NEXT_PUBLIC_API_MOCKING=1 pnpm dev`. `apps/web/public/mockServiceWorker.js`는 msw 생성 파일이라 msw를 올리면 `node_modules/msw/lib/`에서 다시 복사한다.
- Next는 16.4.6, vite는 8.3.8 (2026-12-27, 사용자 승인. GHSA-p4f5-76q4-ffq7은 `pnpm-workspace.yaml`의 `overrides`로 올렸다. 상위가 8.3.7 이상을 요구하면 지운다). `pnpm audit --prod`는 `semver` moderate 2건, dev 포함 전체에는 `cross-spawn` critical 1·high 2, `zod` high 1, `minimatch` moderate 2가 더 있다.
- INP 측정은 `pnpm build` → `pnpm --filter @lomeone/web start` → `pnpm --filter @lomeone/web measure:inp`. 처음이면 `apps/web`에서 `pnpm exec playwright install chromium`.

## 3. 현재 상태

### 단위
| 단위 | 상태 |
| --- | --- |
| W-0~W-6 (설계·골격·core·API 타입·토큰) | 머지 (PR #12~#24) |
| W-7 SlotGrid + INP | 머지 (PR #25) |
| W-5 계약 v0.2 + MSW 목 | 머지 (PR #28, DEV-19~22) |
| W-8 데이터 계층 | 머지 (PR #29, DEV-23) |
| W-9 공통 UI | 머지 (PR #30, DEV-24) |
| W-10 모임 만들기 | 머지 (PR #33, DEV-25) |
| W-11 응답 흐름 | 머지 (PR #34, DEV-26) |
| 디자인 #5 반영 · 목 마감·만료 규칙 | 머지 (PR #35 DEV-27, PR #36) |
| W-12 결과·추천 | 머지 (PR #37, DEV-28) |

### W-7 결과 (상세는 DEV-18)
- 랩 INP(헤드리스 Chromium, M1 Pro, 프로덕션 빌드, 360px, CPU 4x 스로틀, 5회): 5일×28칸 p75 32ms·최대 32ms, 31일×48칸(1,488칸) p75 40ms·최대 56ms. CPU 6x의 1,488칸은 p75 48ms·최대 72ms. **실기기·카톡 인앱 값이 아니다.**
- 남긴 것(W-12 이후): D-8 B안(칠하기 모드 토글), highlight 모드(W-12), 햅틱, 데스크톱 옆 패널의 추천 1위(W-12).
- W-11 전에 검토: 날짜 헤더 버튼이 모두 Tab 순서에 있어 31일이면 격자까지 Tab 31번.

### 디자인 확인 (W-6 5건, design #3 머지)
`globals.css`에 반영: `--switch-knob`·`--toast-act-bg`·`--toast-act-fg` 추가, `sm:` 브레이크포인트 제거, `p/m/gap` 스케일 주석 (DESIGN-SPEC §2-1·2-7). 폰트 서브셋은 375KB 유지(§2-9, LCP·CLS 실측은 남음). 토스트 글자는 디자이너 확정(2026-12-26): 본문 14px/600/24, 액션 13px/700.

### 결정
`DECISIONS.md` DEV-1~28.

### 미결 (`OPEN-QUESTIONS.md`)
- **Q-7 분석/이벤트 도구**: 사용자가 DevOps 검증 후 직접 선택(보류). 프론트는 `track()` 어댑터로 대비.

### 최신 기획 포인트 (구현 시 놓치기 쉬운 것)
- 응답 수정은 **응답한 기기(응답자 토큰)에서만**. 같은 이름이 이미 있으면 막는다(덮어쓰기 불가). 총무는 응답 삭제 가능.
- 모드 3종: 날짜+시간 / 날짜만(돼요·애매·안돼요, 점수 1/0.5) / 요일(매주 반복, .ics RRULE).
- 추천: Top3, 공동 순위(1·1·3), 최소 길이 필터 기본 1시간 → 겹침 없으면 30분 자동 폴백.
- 총무 키: URL `?k=` 진입 시 저장 후 주소창에서 제거. 총무 링크 붙여넣기 열기, 카톡 "나와의 채팅 저장" 안내.
- `/m/[id]` 화면은 (보는 사람 × 모임 상태)로 결정 (PRD-01 §5.3). 모임 페이지는 전부 noindex.
- 성능 예산: 초기 JS 랜딩 ≤100KB / 모임 ≤150KB gzip, 칠하기 INP ≤100ms, LCP ≤2.0s.
- PRD v1.4의 모임 수정 화면(잠긴 날짜)은 W-10 이후. 디자인 스펙은 PRD v1.3 기준이다.

### 아직 안 한 것
- **SCR-06 데스크톱 옆 패널의 추천 1위 카드**: 시안(`m.html`)에는 있고 구현은 응답 인원만 보여 준다 (W-7에서 W-12 이후로 남긴 것)
- **W-12**: "총무 링크로 열기"(W-15), 총무의 응답 삭제·확정(W-13), 확정 화면(W-13, 지금은 이전 그대로), 재방문 "새 날짜가 추가됐어요"(R-01-9, 수정 화면과 함께). Safari·실기기·카톡 인앱·스크린리더, 실제 백엔드는 확인하지 않았다
- **W-11**: Safari·실기기·카톡 인앱의 터치 칠하기·가로 넘김, 스크린리더, 실제 백엔드 연동(목으로만 확인). 총무 링크(`?k=`) 열기(W-15)
- **W-10**: Safari에서 시트를 닫은 뒤 포커스 복귀, 실기기·카톡 인앱의 달력 드래그(칸이 `touch-action: none`이라 달력 위에서는 페이지가 스크롤되지 않음)·복사, 실제 백엔드 연동
- **W-7**: 실기기·카톡 인앱 WebView의 터치·스크롤·INP, iOS Safari, 스크린리더 실사용, D-8 스크롤 충돌 사용성 테스트(사람이 해야 함)
- **W-6**: 실기기·구버전 카톡 WebView 렌더, Pretendard 서브셋(375KB)의 LCP·CLS 실측, 서브셋에서 빠진 글자 확인
- 카톡 미리보기 캐시/썸네일, 색각 실사용자 확인, 캘린더 앱 AC-05-2 (출시 전 수동 체크리스트)
- 번들 예산 CI 검사
- 폴링의 조건부 요청을 브라우저 캐시에 맡기는 것(DEV-21)은 목으로 확인할 수 없다(서비스 워커가 HTTP 캐시 앞에서 받아 `If-None-Match`가 붙지 않는다). 실제 서버나 로컬 HTTP 서버가 필요
- **W-5**: 실제 백엔드와의 대조(아직 구현 중). 목은 rate limit(429)·CORS를 흉내 내지 않는다. `date_only` 확정의 `previous`에는 시간이 없다(계약 `previous`가 cells만)
- **W-8**: 화면이 없어 브라우저에서는 돌려 보지 않았다(jsdom + msw node 테스트만). 여러 탭을 열면 `lm.outbox`를 마지막 탭이 덮어쓴다. 실제 백엔드·CORS 연동 전
- **의존성 권고**: 개발 의존성의 `cross-spawn`·`zod`·`minimatch`, `semver` moderate 2건 처리는 결정 대기

## 4. 다음 할 일 (순서대로)
1. W-13 총무 흐름(SCR-08·09). 사용자 승인 뒤 시작.

## 5. 문서 (`docs/develop/`)
| 파일 | 용도 |
| --- | --- |
| `CLAUDE.md` | 이 디렉터리 작업 규칙 |
| `PROGRESS.md` | 이 문서 (인수인계 단일 출처) |
| `ROADMAP.md` | 작업 단위·순서·완료 기준 |
| `DECISIONS.md` | 확정 결정 |
| `OPEN-QUESTIONS.md` | 대기 질문 |
| `BACKEND-REQUESTS.md` | 백엔드에 요청할 API 요구 |
| `ANALYTICS-COMPARISON.md` | Q-7 분석 도구 비교 |
| `ARCHITECTURE.md` | 프론트 설계 |

API 계약은 `packages/api/openapi.yaml`(v0.2, DEV-14·19·21), 타입은 `src/schema.d.ts`(생성, 커밋).

## 6. 로그 (최신이 위)
| 날짜 | 내용 |
| --- | --- |
| 2026-12-30 | `fix/panel-width-seg-ring`: SCR-06 ≥1024px 옆 패널 280 → 360px(DESIGN-SPEC §5), 다크 세그먼트 선택 표시(`--seg-on-ring`, C-07, lomeone-design#10), 계약 `expiresAt`의 "기획 확인 전" 주석 삭제(PRD v1.6 F-20에 반영됨) |
| 2026-12-30 | `vercel-composition-patterns` skill 추가(`chore/add-composition-patterns`, 사용자 지시, #38 뒤에 머지). 루트 `CLAUDE.md`의 skill 복구·업데이트 명령을 designer 판이 덮이지 않게 고침 |
| 2026-12-30 | 쓰지 않는 skill 4개 제거(`chore/remove-unused-skills`, 사용자 지시), `ui-ux-pro-max`는 designer 판으로 교체. 남긴 skill 목록과 제거 이유는 루트 `CLAUDE.md` |
| 2026-12-28 | W-12(`feat/results`): `/m/[id]` 결과 화면 — 추천 카드·최소 길이 필터·응답자 칩·히트맵/날짜 막대·생성 유도. 디자인 #6의 ≥768 모달 max-height 반영 |
| 2026-12-27 | W-11(`feat/respond-flow`): `/m/[id]` 이름 → 칠하기·날짜 선택 → 제출·수정, 409·404·410·100명 처리. 테스트 core 71·web 85. 목 빌드를 Chrome에서 확인 |
| 2026-12-27 | W-10(`feat/create-meet`): `/meet/new` 폼·달력·공유 시트, `core/quick-dates`. 테스트 core 70·web 69 |
| 2026-12-27 | vite 8.3.3 → 8.3.8 (`fix/vite-advisory`, overrides) |
| 2026-12-27 | Next 16.4.1 → 16.4.6 (`fix/next-16-4-6`, #30 머지 후 머지) |
| 2026-12-26 | W-9(`feat/common-ui`): Button·TextField·Chip·Badge·Banner·Toast·Sheet와 `/proto/ui`. web 테스트 29건 |
| 2026-12-26 | W-8(`feat/data-layer`): API 래퍼·SWR 폴링 훅·낙관적 쓰기 대기열·아웃박스·storage, `Layout` 변환을 `core`로 이동. 테스트 core 68·mocks 17·web 52 |
| 2026-12-26 | W-5(`feat/mocks-contract-v02`): 계약 v0.2(DEV-19~21), `packages/mocks`(MSW 3) + `MockGate`. Vitest 14건, 개발 서버 + Chrome에서 200·201·304·410 확인, 끈 빌드에 목 코드 없음 확인 |
| 2026-12-26 | design #3 반영(`feat/design-tokens-switch-toast`): 스위치·토스트 액션 토큰 3종, `sm:` 제거, `/tokens` 견본. typecheck·lint·test·build 통과 |
| 2026-12-25 | W-7 검수 반영: 가로로 넘긴 상태의 안 보이는 날짜 칠하기 차단, 자동 스크롤 방향 조건, 열 폭 소수 처리, 수정키·키 반복·캡처 상실 처리, 라이브 리전 문구를 DESIGN-SPEC §4에 맞춤. 회귀 테스트 추가(web 22건), 헤드리스 Chromium 터치로 재현 시나리오 확인 |
| 2026-12-25 | W-7(`feat/slot-grid`): `meet/SlotGrid`(input·heatmap)·`core/selection`·`/proto/slot-grid`, web에 Vitest·Testing Library, `measure:inp`(Playwright). 랩 INP는 목표 안(DEV-18). 낡은 PROGRESS·ROADMAP 정리 |
| 2026-12-12 | W-6: 디자인 토큰·Pretendard 이식, 샘플 `/tokens` (PR #24 머지) |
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

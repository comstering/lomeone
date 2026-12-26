# CLAUDE.md

@AGENTS.md
@apps/web/AGENTS.md

## 이 레포의 역할 (먼저 읽을 것)

**이 레포(`lomeone`)는 로미원 _프론트엔드 개발자_ 에이전트 전용이다.** 웹사이트(Next.js) 개발만 여기서 한다.

- lomeone-agents 에이전트 팀의 한 역할이며, 팀 전체 운영·조율은 상위 `lomeone-agents`(총괄 에이전트)가 맡는다. 자세한 구성은 `CONTEXT.md`.
- 기획 문서(PRD)·디자인 시안은 이 레포에 두지 않는다. 별도 레포에서 각 에이전트가 관리한다 (읽기 전용 참조).
  - 기획: `../lomeone-prd/` (기획자)
  - 디자인: `../lomeone-design/` (웹디자이너) — 핸드오프는 `../lomeone-design/DESIGN-SPEC.md`
  - 백엔드: `../lomeone-server/` (백엔드 개발자, Spring Boot) — API가 필요하면 `docs/develop/BACKEND-REQUESTS.md`에 적어 전달한다
- 프론트 개발 문서(진행·결정·아키텍처)는 `docs/develop/`. 세션 시작 시 `docs/develop/CLAUDE.md` 규칙과 `PROGRESS.md`를 먼저 읽는다.
- 기획·디자인·백엔드 레포의 파일은 이 에이전트가 수정하지 않는다. 변경이 필요하면 해당 역할 에이전트(또는 총괄)에 요청한다.
- 과거 `cowork/{prd,design,develop}`는 2026-12에 각 레포로 분리됐다. `cowork/`는 더 이상 없다.

## 프로젝트 개요

로미원(lomeone) 1단계 "약속" — 가능 시간을 칠하면 모두 되는 시간을 추천하는 **프론트엔드**. 백엔드는 별도(사용자 구현)이고 이 레포는 프론트 전용이다.

- pnpm 워크스페이스 + Turborepo 모노레포 (스코프 `@lomeone/*`)
  - `apps/web`: Next.js 16.4 (App Router, Turbopack, Cache Components) + React 19 + Tailwind CSS 4
  - `packages/core`: 순수 도메인 로직(슬롯·추천·히트맵 등). **순수 함수만** — 런타임 의존성 0개, tsconfig에 DOM·Node 타입 없음, ESLint로 `new Date()`·`Date.now`·`Math.random` 금지. 현재 시각·난수는 인자로 받는다
  - `packages/api`: `openapi.yaml` — 백엔드와의 계약(단일 출처). 타입은 `src/schema.d.ts`에 생성해 커밋한다. 클라이언트는 W-8
  - `packages/mocks`: MSW 핸들러·인메모리 스토어·픽스처. `NEXT_PUBLIC_API_MOCKING=1 pnpm dev`로 켠다
- 워크스페이스 패키지는 TS 원본을 `exports`로 내보내고 web의 `transpilePackages`로 트랜스파일한다 (별도 빌드 단계 없음)
- TypeScript 공통 설정은 `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`)
- Tailwind 4는 CSS 우선 설정이라 `tailwind.config.js`가 없다. 토큰은 `apps/web/src/app/globals.css`의 `@theme`에 정의
- web 경로 별칭: `@/*` → `apps/web/src/*`

```bash
pnpm dev          # apps/web 개발 서버
pnpm typecheck    # 전체 (web은 next typegen 후 tsc)
pnpm lint
pnpm test         # Vitest (core, web 컴포넌트)
pnpm build
pnpm --filter @lomeone/core test   # 패키지 하나만
```

- 의존성 설치 스크립트는 pnpm이 기본 차단한다. 허용·차단 목록은 `pnpm-workspace.yaml`의 `allowBuilds`
- CI: `.github/workflows/ci.yml` — main 대상 PR과 main push에서 typecheck·lint·test·build

**Next.js 16은 기존 지식과 다른 점이 많다.** 코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/`의 관련 문서를 먼저 읽는다.

## 브랜치 전략 (Trunk-based)

- `main` 하나가 트렁크다. `develop` 브랜치는 쓰지 않는다.
- 기능은 `main`에서 짧은 브랜치를 따서 개발하고 `main`에 바로 머지한다.
- `main`에 머지되면 dev/preview 환경에 자동 배포한다.
- 운영 배포는 원하는 시점의 `main` 커밋을 골라 내보낸다.

### 에이전트 작업 규칙

- **`main`에 직접 커밋·머지·push 절대 금지.** 모든 작업은 `main`에서 새 브랜치를 따서 커밋한다.
- 작업이 끝나면 브랜치를 GitHub에 push하고 **`main` 대상 PR을 만든다** (GitHub 기본 브랜치가 아직 `develop`이라 `--base main`을 명시).
- PR 리뷰·머지, 로컬 `main` pull은 사용자가 직접 한다. 에이전트는 하지 않는다.
- 다음 작업 브랜치는 `origin/main` 최신 기준으로 딴다 (`git fetch` 후 `git switch -c <branch> origin/main`).

## 커밋 메시지 규칙

```
feat: Add message          # 기능 추가
refactor: Refactor message # 기능 수정 (개선)
fix: Fix message           # 기능 수정 (고침)
```

## 로미원 개발 컨텍스트

- **세션 시작 시 `docs/develop/PROGRESS.md`부터 읽는다.** 이어서 `DECISIONS.md` → `OPEN-QUESTIONS.md` → `ARCHITECTURE.md` → `docs/develop/CLAUDE.md`(작업 규칙)
- 기획: `../lomeone-prd/` (PRD, 기획자 레포), 디자인 시안: `../lomeone-design/` (`DESIGN-SPEC.md`, 웹디자이너 레포)
- 작업 단위가 끝날 때마다 `docs/develop/PROGRESS.md`를 바로 갱신한다

## 설치된 Skills (웹페이지 제작용)

모두 `npx skills` CLI(skills.sh)로 **프로젝트 레벨**(`.claude/skills/`)에 Claude Code 전용으로 설치했다.
설치 이력은 `skills-lock.json`에도 기록된다. 스킬이 지워지면 아래 중 하나로 복구한다.

**전체 복구 (권장):**

```bash
npx skills experimental_install      # skills-lock.json 기준으로 전부 복원
```

**전체를 명령어로 재설치 (lock 파일도 없을 때):**

```bash
A="-a claude-code -y"
npx skills add vercel-labs/skills --skill find-skills $A
npx skills add Leonxlnx/taste-skill --skill design-taste-frontend $A
npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max $A
npx skills add pbakaus/impeccable --skill impeccable $A
npx skills add vercel-labs/agent-browser --skill agent-browser $A
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices $A
npx skills add vercel-labs/agent-skills --skill web-design-guidelines $A
npx skills add anthropics/skills --skill frontend-design $A
npx skills add anthropics/skills --skill webapp-testing $A
npx skills add currents-dev/playwright-best-practices-skill --skill playwright-best-practices $A
npx skills add cloudflare/skills --skill web-perf $A
npx skills add coreyhaines31/marketingskills --skill seo-audit $A
npx skills add wshobson/agents --skill tailwind-design-system $A
```

### 스킬 목록

| Skill | 용도 | 출처 (`owner/repo`) |
|---|---|---|
| find-skills | 필요한 스킬 검색/설치 안내 | `vercel-labs/skills` ([SKILL.md](https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md)) |
| design-taste-frontend | 웹 디자인 (taste skill v2, 안티 슬롭) | `Leonxlnx/taste-skill` ([tasteskill.dev](https://www.tasteskill.dev/)) |
| ui-ux-pro-max | UI/UX 가이드 (스타일, 팔레트, 폰트, 접근성) | `nextlevelbuilder/ui-ux-pro-max-skill` ([ui-ux-pro-max-skill.com](https://ui-ux-pro-max-skill.com/)) |
| impeccable | 프론트엔드 디자인/리뷰/폴리싱 | `pbakaus/impeccable` ([impeccable.style](https://impeccable.style/)) |
| agent-browser | 브라우저 자동화, 웹앱 테스트/QA | `vercel-labs/agent-browser` ([agent-browser.dev/skills](https://agent-browser.dev/skills)) |
| vercel-react-best-practices | Next.js/React 성능·패턴 | `vercel-labs/agent-skills` |
| web-design-guidelines | UI 접근성·웹 디자인 규칙 검수 | `vercel-labs/agent-skills` |
| frontend-design | Anthropic 공식 프론트엔드 디자인 | `anthropics/skills` |
| webapp-testing | Playwright 기반 웹앱 테스트 | `anthropics/skills` |
| playwright-best-practices | E2E 테스트 작성 규칙 | `currents-dev/playwright-best-practices-skill` |
| web-perf | 웹 성능 점검 | `cloudflare/skills` |
| seo-audit | SEO 점검 | `coreyhaines31/marketingskills` |
| tailwind-design-system | Tailwind 디자인 시스템 구축 | `wshobson/agents` |

### 설치 후 참고

- `impeccable`: 처음 한 번 `/impeccable init`으로 제품/디자인 방향 컨텍스트를 만들고, 필요하면 `/impeccable hooks on`으로 자동 디자인 체크를 켠다.
- `agent-browser`: 스킬은 얇은 안내 문서이고, 실제 동작은 `agent-browser` CLI가 필요하다 (CLI는 아직 미설치). 상세 지침은 `agent-browser skills get core`, 목록은 `agent-browser skills list`.
- 같은 이름의 스킬이 사용자 전역 플러그인(`anthropic-skills:*`)에도 있다. 프로젝트 쪽이 우선이니 중복 시 하나를 정리한다.
- 스킬 업데이트: `npx skills update`, 목록: `npx skills list`, 제거: `npx skills remove <name>`.
- ESLint는 각 패키지 디렉터리 기준으로 돌기 때문에 루트 `.claude/skills/`의 번들 JS는 린트 대상이 아니다.

## 스킬 설치 규칙

- 새 스킬은 필요하다고 판단되면 에이전트가 직접 찾아 설치한다 (2026-12 방침 변경: 사용자 사전 확인 불필요). 탐색·검증 절차와 안전 규칙은 `.claude/skills/skill-finder/SKILL.md`를 따른다. `find-skills`(`npx skills find <키워드>`)도 쓸 수 있다.
- 설치하면 위 목록·재설치 명령과 `skills-lock.json`에 바로 기록한다. (아래 "Skill 추가 (자율)" 섹션 참고)

## 미설치 / 보류

- **GSD** (https://github.com/gsd-build/gsd-2): 링크된 문서(`docs/user-docs/skills.md`)는 스킬 설치 방식을 설명하는 페이지다. GSD 도구 자체를 설치할지는 사용자 확인 대기 중.
- **agent-browser CLI**: 스킬만 설치됨. 실제 브라우저 자동화를 쓰려면 CLI 설치 필요 (사용자 확인 후 진행).

## Skill 추가 (자율)

필요한 skill이 부족하다고 판단되면 **직접 찾아 프로젝트 레벨(`.claude/skills/`)에 추가한다.** 절차·안전 규칙은 `.claude/skills/skill-finder/SKILL.md`를 따른다 (설치 전 SKILL.md·스크립트 읽기 필수, 전역 설치 금지, 다른 역할 레포 금지).
설치하면 아래 "설치한 Skills"에 이름·용도·출처·날짜를 즉시 기록한다.

- 이 역할에 맞는 후보 영역: Next.js/React, Tailwind, 접근성, 웹 성능, E2E 테스트, OpenAPI 클라이언트/MSW, 분석 이벤트, SEO

### 설치한 Skills

| Skill | 용도 | 출처 | 설치일 |
| --- | --- | --- | --- |
| skill-finder | 필요한 skill 탐색·검증·설치·제작 | ckorhonen/claude-skills 참고, 팀 규칙으로 수정 | 2026-12-12 |

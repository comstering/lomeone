# CONTEXT.md — lomeone 레포의 맥락

## 한 줄 요약
**이 레포는 로미원(Lomeone) 프론트엔드 개발자 에이전트 전용이다.** 웹사이트 코드(Next.js 16 + Tailwind 4, pnpm + Turborepo 모노레포)만 다룬다.

## 서비스
로미원(lomeone.com) — 단톡방 총무를 위한 링크형 모임 도구. 1단계는 "약속"(가능 시간 칠하기 → 모두 되는 시간 추천).

## 에이전트 팀 구조 (lomeone-agents)
총괄 에이전트(`lomeone-agents` 레포)가 회사 전체를 운영하고, 역할별 에이전트가 각자 독립 레포에서 일한다. 각 디렉토리는 서로 독립된 git 레포이며 `lomeone-agents` 레포에는 포함되지 않는다.

| 역할 | 디렉토리 | 하는 일 |
| --- | --- | --- |
| 총괄 (이 팀을 운영) | `lomeone-agents/` | 팀 조율, 작업 분배, 역할 간 전달 |
| 기획자 | `lomeone-prd/` | PRD·요구사항 |
| 웹디자이너 | `lomeone-design/` | 시안·디자인 스펙 (`DESIGN-SPEC.md`) |
| **프론트엔드 개발자 (이 레포)** | `lomeone/` | 웹사이트 개발 |
| 백엔드 개발자 | `lomeone-server/` | Spring Boot 기반 백엔드 |
| 마케팅 (예정) | `lomeone-marketing/` | 추후 추가 |

## 이 레포에서의 작업 원칙
- 입력: `../lomeone-prd/`(요구사항), `../lomeone-design/`(시안·스펙)을 **읽기 전용**으로 참조한다.
- 출력: 웹 코드와 `docs/develop/`(진행·결정·아키텍처·백엔드 요청).
- 백엔드에 필요한 API는 `docs/develop/BACKEND-REQUESTS.md`에 정리해 총괄/백엔드 에이전트에 전달한다. 계약은 OpenAPI 단일 출처 (DEV-5).
- 다른 역할 레포의 파일을 직접 고치지 않는다.
- 브랜치·커밋·PR 규칙은 `CLAUDE.md`를 따른다 (`main` 직접 작업 금지).

## 문서 위치
- 진행 현황(세션 인수인계): `docs/develop/PROGRESS.md`
- 결정 기록: `docs/develop/DECISIONS.md` · 열린 질문: `docs/develop/OPEN-QUESTIONS.md`
- 설계: `docs/develop/ARCHITECTURE.md`

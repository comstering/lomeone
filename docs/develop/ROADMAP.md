# ROADMAP — 작업 단위와 순서

## 규칙
- **작업 단위(W-n) 하나 = 브랜치 하나 = PR 하나.** 끝나면 PR을 올리고 멈춘다. 사용자가 검수·머지한 뒤 다음 단위를 요청한다.
- 앞 PR이 머지되기 전에 그 위에 쌓지 않는다. 단위는 `origin/main` 기준으로 새 브랜치에서 시작한다.
- 단위가 끝나면 이 표의 상태와 `PROGRESS.md`를 갱신한다.
- 상태: ✅ 머지 · 🔎 PR 검수 대기 · ⏭ 다음 · ⬜ 대기

## 완료·진행

| 단위 | 내용 | PR | 상태 |
| --- | --- | --- | --- |
| W-0 | 설계·결정·API 계약 초안 (DEV-1~14) | #12 #13 #16 | ✅ |
| W-1 | 라이프커브 삭제 + 새 모노레포 골격 (DEV-15) | #17 | ✅ |
| W-2 | core: 히트맵·추천·날짜만·resolveView (Vitest 40) | #18 | ✅ |
| W-3 | core: `.ics`·구글 캘린더 (DEV-16, Vitest 59). #19가 base 브랜치로 머지돼 `fix/land-core-ics`로 `main`에 재반영 | #19 → 재반영 PR | 🔎 |

## 바로 할 것 (순서대로, 서로 의존이 있으면 표기)

| 단위 | 내용 | 완료 기준 | 의존 |
| --- | --- | --- | --- |
| **W-4** 🔎 | `packages/api`: OpenAPI → TS 타입 생성 + 스펙 린트 *(PR 검수 대기)* | 생성 스크립트·`typecheck` 통과, 린트 에러 0, 생성물 취급(커밋 여부)을 PR에 명시. 스펙 린트에서 나온 결함은 같이 고침 | — |
| **W-5** | `packages/mocks`: MSW 핸들러 + 픽스처. 인메모리로 **상태가 있는** 목(생성→응답→확정→삭제, 409·410·423, ETag/304) | Vitest로 핸들러 시나리오 테스트, 개발 서버에서 `NEXT_PUBLIC_API_MOCKING=1`로 동작 | W-4 |
| **W-6** | 디자인 토큰 이식: `DESIGN-SPEC.md`(v0.4) → `globals.css @theme`, 다크(`prefers-color-scheme`), Pretendard `next/font` 로컬 서빙 | 토큰 표와 1:1 대응, 라이트·다크 샘플 페이지(`/tokens`)로 확인 | 🔎 PR 검수 대기 (`feat/design-tokens`) |
| **W-7** | SlotGrid 프로토타입(C-08 input·heatmap) + **INP 실측** | Pointer Events 드래그 칠하기·지우기, 키보드(방향키·Shift 범위), 360px에서 INP ≤100ms 실측값을 PR에 기록. 못 맞추면 구조 변경안 제시 | W-6 |

## 그 다음 (W-7까지 끝난 뒤 순서 조정)

| 단위 | 내용 | 의존 |
| --- | --- | --- |
| W-8 | 데이터 계층: API 클라이언트, SWR 폴링 훅, 낙관적 쓰기(DEV-9)·재시도·아웃박스, storage(try/catch+메모리 폴백) | W-4·5 |
| W-9 | 공통 UI: Button·Field·Chip·Badge·Banner·Toast, Sheet/Dialog(Radix) | W-6 |
| W-10 | 모임 만들기 `/meet/new` + 공유 시트(SCR-03·04), 총무 키 저장 | W-8·9 |
| W-11 | 응답 흐름 `/m/[id]` (SCR-05·06: 이름 → 칠하기 → 제출, 날짜만·요일 모드) | W-7·8·9 |
| W-12 | 결과·추천 화면 (SCR-07: 히트맵·추천 카드·필터·응답자) | W-11 |
| W-13 | 총무 흐름 (SCR-08·09: 확정·시간 바꾸기·확정 취소·응답 삭제·캘린더 추가) | W-12 |
| W-14 | 홈·랜딩·용도별 페이지(SSG)·SEO·JSON-LD (SCR-01·02) | W-9 |
| W-15 | `/my`, `/gone`, not-found, 총무 링크로 열기 | W-8 |
| W-16 | 동적 OG 이미지 + `generateMetadata` (DEV-10), 카카오 공유 | W-8, 사용자 입력 필요 |
| W-17 | Playwright E2E(360·320 뷰포트, MSW) + axe + CI 번들 예산 | W-13 이후 |
| W-18 | analytics `track()` 어댑터 + 구현체 | Q-7 사용자 결정 |
| W-19 | 출시 전 수동 체크리스트 문서(카톡 인앱 실기기, 미리보기 캐시, 색각, 캘린더 앱 AC-05-2) | 마지막 |

## 사용자 입력이 필요한 것 (해당 단위 전에 필요)

| 항목 | 필요한 단위 |
| --- | --- |
| Q-7 분석 도구 선택 (DevOps 검증 후) | W-18 |
| 카카오 디벨로퍼스 앱 등록·JS 키·도메인 (D-4) | W-16 |
| 백엔드 base URL·CORS 허용 origin, 실제 API 준비 시점 | W-8 이후 연동 시 |
| 배포 도메인(OG·canonical에 필요) | W-14·16 |

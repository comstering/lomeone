# BACKEND-REQUESTS — 백엔드(사용자 구현)에 요청할 API

프론트 설계가 끝나면 필요한 엔드포인트·스키마·에러·제약을 여기에 모아 전달한다.
근거: PRD `LM-PRD-00` §8(F-01~F-06, F-20), §9.2, §10.3.

## 지금까지 확정된 요구 (PRD 기준, 초안)
- 인증 없음. **총무 키**(22자 base62)·**응답자 토큰**으로 권한 판별. 서버는 해시로 저장. 키 없으면 수정·확정·삭제 불가 (SC-12).
- 모임 ID: 무작위 base62 10자.
- 모든 모임에 `expires_at`(마지막 날짜/확정일 + 90일, D-3 미확정) — 서버가 자동 삭제.
- 만료/삭제된 모임 조회는 구분 가능한 응답 (프론트가 `/gone` 표시).
- 엔드포인트 후보: 모임 생성·조회·확정/확정취소·삭제, 응답 제출·수정(같은 이름 중복 처리), (P1) 장소·마감.
- rate limit, 모임 ID 열거 차단은 서버 책임.
- 응답 슬롯 표현 방식(비트맵 vs 인덱스 배열)은 협의 필요.

- 응답 쓰기는 **멱등 `PUT /meets/{id}/responses/{responderId}`**(슬롯 전체 교체, 재시도 안전). 응답자 토큰은 클라이언트가 생성해 보내고 서버는 해시만 저장(안, 확정 대기).
- 오류 코드 구분: 409 이름 중복 / 410 만료·삭제 / 확정된 모임에 응답 시 별도 코드(예: 423 또는 409+code). 프론트가 롤백 메시지를 분기한다.
- 응답 목록 조회에 `updatedAt`/ETag 제공(폴링 시 304로 비용 절감).
- OG용 **공개 요약 조회**(총무 키 없이 제목·응답 수·확정 슬롯·상태만) — Q-4 확정 시 확정.

> **상세 계약: `packages/api/openapi.yaml` (v0.2 초안, DEV-19~21).** 경로: POST /meets · GET·PATCH·DELETE /meets/{id} · PUT·DELETE /meets/{id}/confirmation · GET /meets/{id}/responses · PUT·DELETE /meets/{id}/responses/{responderId} · GET /public/meets/{id}/summary
> 위 "협의 필요"였던 슬롯 포맷은 인덱스 + `layoutRev`로 확정(DEV-19).

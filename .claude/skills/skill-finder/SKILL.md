---
name: skill-finder
description: 맡은 역할(기획·디자인·프론트·백엔드·마케팅 등)에 필요한 skill이 이 프로젝트에 부족하다고 판단될 때, 커뮤니티 레지스트리에서 찾아 검증 후 프로젝트 레벨로 설치하고, 없으면 직접 만든다. 낯선 전문 영역·API·도구를 만났거나 "이런 skill 있나?", "skill 추가해줘" 요청에 사용.
---

# skill-finder (lomeone 에이전트 팀용)

[ckorhonen/claude-skills의 skill-finder](https://github.com/ckorhonen/claude-skills/blob/main/skills/skill-finder/SKILL.md)를 참고해, 우리 팀 규칙에 맞게 고친 버전이다.
각 역할 에이전트는 **자기 역할에 도움이 되는 skill을 스스로 판단해서 추가**할 수 있다. 단, 아래 안전 규칙을 지킨다.

## 언제 쓰나
- 맡은 일이 특수한 영역(예: 결제 API, 접근성 감사, Spring Security, SEO, 시장조사)인데 지금 설치된 skill에 없을 때
- 같은 종류의 특수 작업이 반복될 때
- 사용자가 "이런 skill 찾아줘"라고 할 때

쓰지 않는 경우: 일반 프로그래밍·흔한 프레임워크처럼 기본 지식으로 충분한 일, 일회성 질문, 이미 설치된 skill로 되는 일.

## 절차
1. **먼저 설치된 것 확인**: `.claude/skills/`, `skills-lock.json`(있으면), 사용 가능한 skill 목록. 겹치면 설치하지 않는다.
2. **키워드 추출**: 필요 영역을 영문 키워드 3~5개로 (예: `spring boot kotlin jpa testing`).
3. **검색** (둘 중 하나 이상):
   - `npx skills find <키워드>` (skills.sh)
   - `https://claude-plugins.dev/api/skills?q=<키워드>` (JSON: name, namespace, stars, installs, rawFileUrl)
4. **평가**: 설명이 필요에 정확히 맞는가 → 스타 수·설치 수(대략 stars > 500 또는 installs > 50이면 신뢰) → 범용보다 구체적인 것 우선. 출처가 불분명하거나 스타가 적으면 더 꼼꼼히 본다.
5. **설치 전 검증 (필수)**: `rawFileUrl` 등으로 `SKILL.md`와 포함된 스크립트를 **먼저 읽는다.** 아래는 설치 금지:
   - 외부로 데이터 전송, 자격증명·환경변수 접근, 난독화 코드, 임의 원격 코드 실행(`curl | sh` 등)
   - 설명과 맞지 않는 동작, 역할 범위를 벗어난 광범위한 권한 요구
6. **프로젝트 레벨로만 설치** (전역 `~/.claude` 금지):
   - `npx skills add <owner/repo> --skill <name> -a claude-code -y`
   - 또는 `npx claude-plugins skills install <namespace> --local`
7. **기록**: 설치한 skill을 이 레포 `CLAUDE.md`의 skill 목록(이름·용도·출처·설치일)에 추가한다. 세션이 끊겨도 복구할 수 있어야 한다.
8. 사용자에게 한두 줄로 알린다: 무엇을, 왜 설치했는지.

## 적당한 게 없으면 직접 만든다
레지스트리에 신뢰할 만한 것이 없고, 영역이 정말 특수하며 반복될 때만:
1. 공식 문서로 조사 → 2. `.claude/skills/<name>/SKILL.md` 작성 (`name`, `description` frontmatter + 사용 시점·절차·예시) → 3. 필요하면 `references/`, `scripts/` → 4. 기록.

## 안전 규칙
- 다른 역할의 레포나 전역 설정에는 설치하지 않는다. 그 역할이 필요하면 해당 에이전트(또는 총괄)에 요청.
- 비밀값(토큰·키)을 검색어나 skill에 넣지 않는다.
- 설치한 skill이 문제를 일으키면 `npx skills remove <name>` 또는 디렉토리 삭제 후 기록에서도 지운다.
- 한 번에 많이 깔지 않는다. 지금 일에 필요한 것부터, 컨텍스트를 낭비하지 않게.

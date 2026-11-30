---
name: ui-kit
description: 오버추어의 화면과 UI 컴포넌트를 구현한다. Component Gallery(component.gallery)에서 컴포넌트 패턴을 찾고 Shadcn UI로 구현하며, docs/design/DESIGN.md 토큰과 서브컬처 감성을 적용하고, 완료 후 docs/ui-structure/UI.md와 HTML 스냅샷을 갱신한다. "/ui-kit", 화면 만들어줘, 컴포넌트 추가, UI 수정·보완, 디자인 다시 등 UI 작업 요청에 사용한다. 데이터 훅·API 로직만 바꾸는 작업에는 fe-conventions를 쓴다.
---

# ui-kit — UI 구현 스킬

## 왜 두 라이브러리를 섞는가

Shadcn UI는 접근성이 검증된 실제 컴포넌트 코드를, Component Gallery는 같은 컴포넌트를 여러 디자인 시스템이 어떻게 만들었는지 보여주는 **패턴 사전**이다. Component Gallery로 "무엇을 어떻게 보여줄지"를 정하고, Shadcn으로 "어떻게 동작시킬지"를 구현한다. Component Gallery는 설치하는 라이브러리가 아니다.

## 절차

1. **범위 확인** — `node .claude/hooks/phase.mjs status`로 현재 단계를 확인하고, `docs/ui-structure/UI.md`에서 이번 단계의 화면만 대상으로 삼는다. 범위 밖 화면은 만들지 않는다.
2. **참고 읽기** — `docs/design/DESIGN.md`(토큰), `docs/design-ref/REFERENCE.md`(관찰 기록)를 읽는다. REFERENCE.md가 비어 있으면 비어 있다고 보고하고 DESIGN.md만으로 진행한다.
3. **패턴 조사** — 필요한 컴포넌트 이름(예: Tabs, Stepper, Badge, Empty state, File upload)으로 `https://component.gallery/components/` 해당 페이지를 확인하고, 채택할 패턴(구성 요소, 상태, 접근성 주의점)을 2~3줄로 정리해 작업 메모(`_workspace/`)에 남긴다. 웹을 볼 수 없으면 그 사실을 적고 Shadcn 기본 패턴을 쓴다.
4. **Shadcn 우선 구현** — 해당 컴포넌트가 Shadcn에 있으면 `npx shadcn@latest add <component>`로 `src/components/ui/`에 추가한다. 생성된 파일은 직접 크게 고치지 말고, 오버추어 스타일은 `src/components/kit/`의 래퍼 컴포넌트에서 입힌다. 업그레이드할 때 덮어쓰기 충돌을 줄이기 위해서다.
5. **kit 컴포넌트 작성** — Shadcn에 없는 것(구간 타임라인 칩, `CUT nn` 태그, D-day 배지, 컷 상태 배지 등)은 `src/components/kit/`에 만든다. 상태 색은 반드시 DESIGN.md의 `cut-*` 토큰을 쓰고, 색과 함께 라벨 텍스트를 둔다.
6. **상태 변형** — 모든 화면은 기본·로딩·빈 상태·오류·모바일 폭(360px)을 갖춘다.
7. **스냅샷** — 개발 서버에서 화면을 렌더한 뒤 DOM과 계산된 스타일을 인라인한 정적 HTML을 `docs/ui-structure/snapshots/{phase}_{screen}.html`로 저장하고, UI.md 표의 스냅샷·상태 열을 갱신한다.

## 서브컬처 감성 체크

- 어두운 "무대" 배경 + 색색의 컷 칩 + 플레이헤드 모티프를 일관되게 쓴다.
- 문구는 동인계 용어를 자연스럽게 쓴다: 주최, 참가, 컷, 구간, 러프, 선화, 채색, 마감, 대타, 크레딧. "프로젝트", "태스크" 같은 협업툴 용어를 피한다.
- 반납·무산처럼 민감한 흐름은 책망하지 않는 문구("괜찮아요, 이 구간은 다른 분께 넘길게요")를 쓴다.
- AI 생성 이미지를 일러스트·플레이스홀더로 쓰지 않는다. 빈 상태는 컷 칩 모티프로 표현한다.

## 접근성

- 키보드만으로 보드 구간 선택·이동이 가능해야 한다(방향키, Enter, Esc).
- 대비 4.5:1 이상. 강조색 위 글자색은 DESIGN.md 규칙을 따른다.
- `prefers-reduced-motion`을 존중한다.

## 산출물

- 코드: `src/components/kit/*`, `src/features/<domain>/components/*`, 라우트 파일
- 문서: `docs/ui-structure/UI.md` 갱신, `docs/ui-structure/snapshots/*.html`
- 보고: 만든 화면·컴포넌트 목록, 채택한 Component Gallery 패턴, 토큰 밖 값을 쓴 곳(있으면 이유)

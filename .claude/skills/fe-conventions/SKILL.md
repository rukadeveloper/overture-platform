---
name: fe-conventions
description: 오버추어 프런트엔드(Next.js App Router + TypeScript + TanStack Query + Zustand + zod + Tailwind)의 코드 작성 규칙. 기능 코드·훅·API 호출·상태·폼·테스트를 작성하거나 리뷰할 때 반드시 따른다. 화면 디자인과 컴포넌트 선택은 ui-kit, 커밋은 commit 스킬을 쓴다.
---

# 오버추어 FE 코드 규칙

구조의 기준은 `docs/architecture/ARCHITECTURE.md`의 「디렉터리 구조」다. 이 문서는 그 구조 안에서 코드를 쓰는 방법을 정한다.

## 1. 도메인 단위로 묶는다

기능 하나에 필요한 api·hooks·schemas·components·store를 `src/features/<domain>/` 한곳에 둔다. 단계(Phase)별 작업 범위와 PR 리뷰 범위가 도메인과 일치해야 리뷰와 되돌리기가 쉽기 때문이다. 두 도메인 이상이 쓰는 코드만 `src/lib`이나 `src/components/kit`으로 올린다.

## 2. 서버 상태 — TanStack Query

- 서버에서 온 데이터는 Query 캐시에만 둔다. Zustand로 복사하면 캐시 무효화가 화면에 반영되지 않는다.
- query key는 도메인별 팩토리로 만든다: `collabKeys.detail(id)`, `boardKeys.cuts(collabId)`. 문자열 key를 흩어 쓰지 않는다.
- 변경 후에는 `invalidateQueries`로 관련 key를 무효화한다. 보드 드래그처럼 즉시 반응해야 하는 곳만 optimistic update를 쓰고, 실패 시 롤백을 반드시 구현한다.
- 훅 이름: 조회 `useXxxQuery`, 변경 `useXxxMutation`. 컴포넌트에서 `fetch`를 직접 부르지 않는다.

## 3. 응답·입력 검증 — zod

- 모든 API 응답은 `features/<domain>/schemas`의 zod 스키마로 `parse`한 뒤 사용한다. 타입은 `z.infer`로만 만든다. 손으로 쓴 interface와 스키마가 어긋나는 일을 막기 위해서다.
- 폼 입력도 같은 스키마(또는 `.pick`/`.extend`)로 검증한다.
- 스키마 파싱 실패는 사용자에게 "데이터를 불러오지 못했어요" 오류 상태로 보여주고, 콘솔에는 경로(`issues[].path`)를 남긴다.

## 4. 클라이언트 상태 — Zustand

- 화면 간에 공유해야 하는 UI 상태(보드 선택 구간, 위저드 진행 단계, 시트 열림)만 둔다. 한 컴포넌트 안에서 끝나는 상태는 `useState`.
- store는 도메인별 slice로 만들고 selector로 구독한다(`useBoardStore((s) => s.selectedCutId)`). 전체 store 구독은 불필요한 재렌더링을 만든다.

## 5. API 계층

- fetcher는 `src/lib/fetcher.ts` 하나를 거친다(기본 URL, 인증 헤더, 오류 변환).
- 기본 URL·키 등 환경값은 `src/lib/env.ts`에서 zod로 검증해 읽는다. 값은 `.env.local`에만 두고 코드에 적지 않는다(Hook이 비밀값 문자열을 막는다). 클라이언트에 노출할 값만 `NEXT_PUBLIC_` 접두어.
- 백엔드 계약이 없을 때는 `src/mocks`의 MSW 핸들러로 응답을 흉내 낸다. 목 응답도 같은 zod 스키마를 통과해야 한다.

## 6. 컴포넌트

- 기본은 서버 컴포넌트, 상호작용이 필요한 곳만 `"use client"`.
- props 타입은 컴포넌트 파일 안에서 정의하고 export한다.
- 모든 비동기 화면은 로딩·빈 상태·오류 상태를 갖는다.
- 색상·간격은 디자인 토큰(Tailwind 클래스, CSS 변수)만 쓴다. 16진수 색상을 직접 쓰지 않는다.
- Next 16 cacheComponents 제약은 ARCHITECTURE 「Next.js 설정 제약」을 따른다. 렌더 중에 현재 시각을 직접 읽지 않는다(기준일은 호출자가 넘긴다).
- 클래스 병합은 `@/lib/utils`의 `cn`만 쓴다(P1 기능 1부터 DESIGN 토큰이 등록된다). Tailwind 기본 팔레트 클래스(`bg-zinc-900`, `text-white` 등)를 쓰지 않는다(P1 기능 1부터 테스트가 막는다).
- 개발 전용 화면은 `src/app/(dev)/dev/` 아래에 두고(URL `/dev/*`), 페이지 첫 줄에서 `assertDevOnly()`를 호출한다.
- 화면을 만들거나 바꾸면 `npm run snapshot`으로 스냅샷을 갱신한다(UI.md 1절, P1 기능 4부터).
- 폼은 `<form noValidate onSubmit>` + mutation 훅으로 만든다. `<form>`의 `action={함수}`(그리고 `formAction`)와 Server Action은 쓰지 않는다(MSW를 거치지 않고, 스냅샷 생성이 실패한다). EmptyState 등 kit의 `action` prop(ReactNode 슬롯)은 이 규칙과 무관하다 — 소스 검사도 `<form`·`formAction` 범위로 한정한다. 제출 중 버튼은 kit Button `loading`.

## 7. 서비스 고유 규칙 (PRD-A에서 온 제약)

- **반납자 비노출:** 반납·잠수 관련 데이터는 주최자 화면에 개인 식별 정보를 표시하지 않는다(FR-21, FR-33).
- **미성년 보호:** 미성년 플래그가 있는 사용자의 연락처·외부 링크는 렌더링 단계에서 숨긴다(FR-30). 판단은 `@/lib/minor-protection`의 함수만 거치고, 대상 사용자 응답 스키마에 `protection`을 포함한다.
- **개인정보 최소 수집:** 실명·전화번호·주소 입력란과 그런 스키마 필드를 만들지 않는다(FR-4). P2 기능 2부터 auth 스키마 키 검사 테스트가, 로그인·온보딩 화면 기능부터 화면 입력란 검사가 막는다.
- **연령 판정은 서버:** FE 앱 코드는 출생연도로 나이를 계산하지 않는다. 응답의 `protection.isMinor`만 쓴다(ARCHITECTURE 「P2 결정 기록」). 예외: 목 핸들러 `src/mocks/auth/*`는 서버 대역이라 판정 함수를 둔다(백엔드에 넘길 규칙의 기준 구현).
- **블랙리스트 금지:** 참가자 평점, 잠수 이력 공유 UI를 만들지 않는다.
- **AI 기본 금지:** 규칙 카드의 AI 사용 정책 기본값은 "금지".

## 8. 테스트

- 테스트 러너는 Vitest + Testing Library(P0에서 확정). 파일은 대상 옆 `*.test.ts(x)`.
- 최소 기준: 각 zod 스키마의 정상·비정상 입력, 각 mutation 훅의 성공·실패, 핵심 상호작용(보드 분할·병합·반납).
- 위 7번 서비스 규칙은 반드시 테스트로 고정한다(예: 주최자 화면에 반납자 닉네임이 없음을 단언).

## 9. 이름

- 파일: 컴포넌트 `PascalCase.tsx`, 그 외 `kebab-case.ts`. 라우트 폴더는 Next 규칙.
- 도메인 용어는 영어 식별자로 통일한다: 합작 `collab`, 구간 `cut`, 주최자 `host`, 참가자 `participant`, 반납 `release`, 대타 `substitute`, 크레딧 `credit`, 규칙 카드 `ruleCard`.

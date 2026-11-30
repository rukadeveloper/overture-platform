# ARCHITECTURE — 오버추어 프런트엔드 단계별 구현 계획

> 이 문서는 **작업 단계(Phase)의 단일 기준**이다. Hook(`.claude/hooks/`)이 `.claude/state/phase.json`의 현재 단계를 이 문서의 단계 번호와 대조한다.
> 범위의 근거: `docs/prd/PRD-A_합작소.md`(MVP). 컨셉 B·C는 A 오픈 베타 이후 이 문서에 단계를 추가한다.

## 0. 단계 진행 규칙 (Hook으로 강제됨)

1. 한 번에 **한 단계만** 진행한다. 단계 하나 = feature 브랜치 하나 이상 = PR 하나 이상.
2. 단계를 시작하려면 **사용자가 프롬프트에 `#승인`을 입력**해야 한다. 그 전에는 코드 편집과 새 브랜치 생성이 막힌다.
3. 단계의 모든 PR이 develop에 머지되면 `node .claude/hooks/phase.mjs complete`로 단계를 닫는다. 단계는 다음 번호로 넘어가지만 **대기(pending)** 상태가 되고, Claude는 사용자에게 다음 단계 진행 여부를 묻고 멈춘다.
4. 사용자가 `#재작업`을 입력하면 직전 단계를 다시 연다. `#단계`를 입력하면 현재 상태를 보여준다.
5. 단계 도중 범위 밖 작업이 필요하면 구현하지 말고 이 문서의 "변경 요청" 표에 적고 사용자에게 묻는다.

## 1. 시스템 구성

```
[브라우저]
   │  Next.js (App Router, TypeScript)
   │   ├─ app/            라우트, 레이아웃, 서버 컴포넌트
   │   ├─ features/*      도메인별 UI·훅·스키마·스토어
   │   ├─ TanStack Query  서버 상태 (캐싱·재시도·무효화)
   │   ├─ Zustand         클라이언트 UI 상태 (보드 선택, 모달, 위저드 진행)
   │   └─ zod             API 응답·폼 입력 런타임 검증
   ▼
[API 서버 — 별도 저장소, 계약 미확정]
   └─ 계약 확정 전까지 MSW(Mock Service Worker)로 목 API 사용
```

- **서버 상태와 클라이언트 상태를 섞지 않는다.** 서버에서 온 데이터는 React Query 캐시에만 두고 Zustand에 복사하지 않는다.
- **모든 API 응답은 zod 스키마를 통과해야 화면에 도달한다.** 스키마가 API 계약의 프런트엔드 측 단일 기준이다.
- 백엔드 계약이 확정되면 `features/*/api`의 fetcher만 교체하고 훅·컴포넌트는 그대로 둔다.

### 디렉터리 구조 (P0에서 생성)

```
src/
├─ app/                      라우트 (그룹: (public), (auth), (app), (admin))
│  └─ (dev)/dev/             개발 전용 화면(`/dev/kit`, `/dev/shell/*`). production에서는 404.
│                            괄호 그룹은 URL에 안 들어가므로 안쪽 `dev/` 세그먼트가 필요하다(없으면 `/kit`이 되어 P12 `/kit/[token]`과 충돌)
├─ features/
│  └─ <domain>/              collab, recruit, board, progress, upload, credit, auth, report ...
│     ├─ api/                fetcher + query key
│     ├─ hooks/              useXxxQuery / useXxxMutation
│     ├─ schemas/            zod 스키마 + 추론 타입
│     ├─ components/         도메인 컴포넌트
│     └─ store/              (필요 시) Zustand slice
├─ components/
│  ├─ ui/                    shadcn 생성 컴포넌트 (직접 수정 최소화)
│  └─ kit/                   Component Gallery 패턴 기반 공용 컴포넌트 (ui-kit 스킬 산출물)
├─ lib/                      query-client, fetcher, env, utils
├─ mocks/                    MSW 핸들러, 픽스처
└─ styles/                   globals.css (디자인 토큰 CSS 변수)
   └─ fonts/                 로컬 폰트 파일 + 라이선스 전문

scripts/                     ← 저장소 루트
└─ snapshot/                 UI 스냅샷 생성 (npm run snapshot → docs/ui-structure/snapshots/)
```

### Next.js 설정 제약 (cacheComponents)

`next.config.ts`에 `cacheComponents: true`와 `partialPrefetching: true`가 켜져 있다(Next 16.4.6). 이 설정에서 코드를 쓸 때 지킬 것을 적는다. 근거는 설치된 Next 문서(`node_modules/next/dist/docs/`)와 PR 리뷰 기록이다.

1. **두 옵션을 함께 켜 둔다.** `cacheComponents`를 켜고 `partialPrefetching` 값을 비워 두면 경고가 난다. `partialPrefetching: false`는 예전 방식에서 옮겨 오는 중인 앱을 위한 값이다. 다음 메이저에서는 두 기능이 기본으로 켜지고 옵션이 없어진다. — 근거: `01-app/01-getting-started/08-caching.md` 22~45줄, `01-app/02-guides/adopting-partial-prefetching.md` 69줄
2. **`cookies()`·`headers()`·`searchParams` 같은 요청 API는 Suspense 경계 안에서 읽는다. `"use cache"` 범위 안에서는 읽을 수 없다** — 캐시하려면 캐시 범위 **밖에서** 읽어 인자로 넘기거나 `"use cache: private"`를 쓴다(이를 어기면 `next-request-in-use-cache` 오류. 동적 라우트에서는 `next build`를 통과하고 실행 때 실패할 수 있어 로컬 검증으로 잡히지 않는다). **root layout에서는 읽지 않는다.** root layout에서 읽으면 그 아래 전체가 요청 시점 렌더로 바뀐다. 테마처럼 `<html>` 속성으로 정하는 값은 `<head>` 인라인 스크립트로 처리하고 `<html suppressHydrationWarning>`을 붙인다. dev의 Strict Mode 재마운트가 `<html>` 속성을 JSX 값으로 되돌리므로, 클라이언트 컴포넌트가 `useLayoutEffect`로 다시 적용한다. — 근거: `01-app/03-api-reference/01-directives/use-cache.md` 241·271·706줄, `01-app/01-getting-started/08-caching.md` 206줄, `01-app/02-guides/migrating-to-cache-components.md` 823줄, `01-app/02-guides/preventing-flash-before-hydration.md` 246~302줄·486~513줄, PR #7 리뷰 차단 이슈 1
   - **`"use cache: private"`의 성질:** production에서는 같은 요청 안의 같은 호출만 결과를 재사용하고, **요청 간 서버 캐시에는 저장하지 않는다**(dev에서는 쿠키·헤더를 키로 메모리에 둔다). 브라우저 라우터가 `cacheLife`의 `stale` 시간 동안 메모리에 둘 수 있고 새로고침하면 사라진다. 요청 시점에 실행되어 정적 셸에서 빠지므로 **Suspense 경계가 필요**하다. `cookies()`·`headers()`·`searchParams`는 읽을 수 있지만 `connection()`은 안 된다. 개인화 결과를 일정 간격으로 다시 받아야 하면 `stale`을 유한값으로 `cacheLife`와 함께 정하고, 같은 요청 안의 중복 제거만 필요하면 `cacheLife({ stale: Infinity })`로 라우트의 stale 시간을 낮추지 않게 한다. 먼저 "요청 API는 캐시 밖에서 읽어 인자로 넘기기"를 검토하고, 리팩터링이 어려울 때만 쓴다. — 근거: `01-app/03-api-reference/01-directives/use-cache-private.md` 14~23줄·158~171줄, 예제 59~79줄(Suspense로 감싼 사용), PR #7 리뷰 2차 권고 1
3. **라우트 세그먼트 `runtime` export를 쓰지 않는다**(`'nodejs'`도 지운다). `dynamic = "force-dynamic"` 같은 다른 세그먼트 설정도 Cache Components 방식으로 바꿔야 한다. — 근거: `01-app/02-guides/migrating-to-cache-components.md` 136~138줄·942~944줄, PR #3 리뷰 권고 2
4. **렌더 중 `new Date()`·`Date.now()`·`Math.random()`을 그대로 읽지 않는다.** 서버 컴포넌트는 `await io()` + Suspense 또는 `"use cache"`가 필요하고, 클라이언트 컴포넌트도 SSR 프리렌더에서 같은 규칙을 따른다(`use(io())`). kit 컴포넌트는 현재 시각을 스스로 읽지 않고 호출자에게서 기준일(`today`)을 받는다. — 근거: `01-app/03-api-reference/04-functions/io.md` 6~16줄·56줄
5. **최근 방문한 몇 개 라우트는 `<Activity hidden>`으로 상태를 유지한다.** 그 라우트들은 화면을 벗어나도 언마운트되지 않고, 돌아오면 상태가 그대로다(effect는 숨길 때 정리되고 다시 보일 때 다시 실행된다. 오래된 라우트는 DOM에서 제거된다). 위저드·시트 상태가 저절로 초기화된다고 가정하지 않는다. — 근거: `01-app/03-api-reference/05-config/01-next-config-js/cacheComponents.md` 47~61줄, PR #3 리뷰 권고 2
6. **`error.tsx`는 `retry`를 쓴다.** `retry`는 오류 경계의 자식을 다시 가져와 렌더한다(16.2에 `unstable_retry`로 추가, 16.3에서 안정화). `reset`은 다시 가져오지 않고 다시 렌더만 할 때 쓴다. — 근거: `01-app/03-api-reference/03-file-conventions/error.md` 117~157줄·331~332줄
7. **레이아웃에서 경로를 읽는 클라이언트 컴포넌트는 동적 param 라우트가 생기기 전에 Suspense로 감싼다.** 정적 라우트와 `generateStaticParams`로 모두 정해진 라우트에서는 `usePathname`이 프리렌더 중에 풀려 경계가 필요 없다. 그러나 `generateStaticParams` 밖의 동적 param(예: `(app) /collabs/[id]/…`)이 있는 라우트에서는 레이아웃의 `usePathname`·`useParams`·`useSelectedLayoutSegment(s)`가 suspend하고, **Suspense가 없으면 빌드가 실패한다.** 앱 셸의 `AppNav`는 `(app)` 그룹 아래 첫 동적 param 라우트를 만들기 전에(현재 계획상 P3, 그보다 먼저 생기면 그때) `<Suspense fallback={활성 표시 없는 같은 nav}>`로 감싼다(레이아웃의 나머지는 정적으로 남는다). — 근거: `01-app/03-api-reference/04-functions/use-pathname.md` 72~77줄, `01-app/02-guides/migrating-to-cache-components.md` 715~722줄, PR #17 리뷰 권고 2
8. **CSP는 아직 넣지 않았고, 넣을 때 아래 선택지 중에서 정한다(확정 규칙 아님).** 프리렌더된 `/` HTML에는 인라인 `<script>`가 테마 스크립트(`themeInitScript`, 사용자 입력 없는 상수) 1개 외에 Next가 만드는 것(부트스트랩, RSC 페이로드 `self.__next_f.push`)이 여럿 있다(P1 빌드 기준 17개). 그래서 **테마 스크립트 하나만 해시로 허용하는 CSP는 Next 스크립트를 막아 hydration이 실패한다.** hash나 nonce가 있으면 `'unsafe-inline'`은 무시되므로 함께 넣어도 소용없다.
   - **(1) nonce:** Proxy에서 요청마다 nonce를 만들면 Next가 자기 인라인 스크립트에 자동으로 붙인다. 대신 **모든 페이지가 동적 렌더가 되고 Partial Prerendering(정적 셸)과 함께 쓸 수 없다** — cacheComponents의 정적 셸 이점을 잃는다. 테마 스크립트에도 같은 nonce를 붙여야 한다. — 근거: `01-app/02-guides/content-security-policy.md` 36~38·179~191·389~397줄, `01-app/02-guides/preventing-flash-before-hydration.md` 244줄
   - **(2) `'unsafe-inline'` 허용(nonce 없이 `next.config` 헤더):** 정적 렌더를 유지한다. 이때 테마 스크립트 해시를 **함께 넣지 않는다**(넣으면 `'unsafe-inline'`이 무시된다). 인라인 스크립트 방어는 약해진다. — 근거: `content-security-policy.md` 415~452줄
   - **(3) 해시:** Next 인라인 스크립트까지 빌드마다 모두 해시해 넣어야 한다(문서의 실험적 SRI는 JS 파일 `integrity` 이야기라 인라인 스크립트에는 해당하지 않는다). 동작을 검증하기 전에는 채택하지 않는다. 택하면 테마 스크립트 해시는 테스트에서 `themeInitScript`로 계산해 고정한다.
   - 선택은 배포 환경·보안 요구(P10 운영 어드민 전후)와 함께 사용자에게 묻는다. — 근거: PR #16 리뷰 권고 2, PR #19 리뷰 차단 이슈 1

## 2. 단계 (Phase)

| Phase | 이름 | 범위 (PRD-A FR) | 브랜치 접두어 |
|-------|------|----------------|---------------|
| P0 | 프로젝트 셋업 | 저장소·도구·폴더 구조 | `feature/p0-` |
| P1 | 디자인 시스템 & 앱 셸 | DESIGN.md 토큰, 레이아웃, 기본 kit | `feature/p1-` |
| P2 | 인증·온보딩 | FR-4, FR-30 | `feature/p2-` |
| P3 | 합작 개설·규칙 카드 | FR-1, FR-2, FR-6 | `feature/p3-` |
| P4 | 모집 페이지·신청·둘러보기 | FR-3, FR-5, FR-41 ~ FR-44 | `feature/p4-` |
| P5 | 구간 배정 보드 | FR-7 ~ FR-11 | `feature/p5-` |
| P6 | 진행 대시보드·리마인드·공지 | FR-12 ~ FR-15, FR-37 ~ FR-40 | `feature/p6-` |
| P7 | 업로드·규격 검사 | FR-16 ~ FR-20 | `feature/p7-` |
| P8 | 반납·대타 | FR-21 ~ FR-24 | `feature/p8-` |
| P9 | 크레딧·공개 | FR-25 ~ FR-28 | `feature/p9-` |
| P10 | 무산·신고·운영 어드민 | FR-29, FR-31 ~ FR-33 | `feature/p10-` |
| P11 | 대상 방송인 연결·서프라이즈 | FR-45 ~ FR-48 | `feature/p11-` |
| P12 | 프리미어 키트 (OBS 연동) | FR-49 ~ FR-53 | `feature/p12-` |
| P13 | 크레딧 프로필 | FR-54 ~ FR-56 | `feature/p13-` |
| P14 | 요금제 표시·상한 | FR-34 ~ FR-36 | `feature/p14-` |

> P0 ~ P10은 PRD-A의 M2(오픈 베타), P11 ~ P13은 M3, P14는 M4 범위다.

### P0 프로젝트 셋업
- **작업:** `git init -b main` → 빈 초기 커밋 → `develop` 생성 → `feature/p0-setup`. Next.js(App Router, TS) 생성, TailwindCSS, shadcn 초기화, TanStack Query Provider, Zustand, zod, 테스트 러너(Vitest + Testing Library), MSW, package.json 스크립트 `dev`/`build`/`tsc`(`tsc --noEmit`)/`test`.
- **주의:** 루트 `.gitignore`는 이미 작성되어 있다(.env, 하네스 상태, `_workspace/` 포함). `create-next-app`은 `CLAUDE.md`·`.claude/`가 있는 폴더를 "충돌 파일 있음"으로 거부하므로, 임시 폴더에 생성한 뒤 파일을 옮기거나 수동으로 구성한다. 생성기가 만든 `.gitignore`는 덮어쓰지 말고 기존 파일에 빠진 항목만 병합한다.
- **완료 조건:** `npm run tsc`, `npm run test`, `npm run build` 통과. 빈 홈 화면 렌더. `package-lock.json`과 `.nvmrc`(Node 24) 커밋 — `/review`의 로컬 검증이 `npm ci`로 lockfile 기준 의존성을 맞추고, `.nvmrc`로 Node 버전을 통일한다(GitHub Actions 미사용). (원격 저장소와 main·develop은 2026-11-30에 생성 완료)

### P1 디자인 시스템 & 앱 셸
- **작업:** `docs/design/DESIGN.md` 토큰을 `globals.css` CSS 변수와 Tailwind 설정에 반영, 폰트(Pretendard), 공통 레이아웃(헤더·하단 탭·사이드), kit 기본 컴포넌트(버튼, 칩, 상태 배지, 카드, 빈 상태, D-day 배지).
- **완료 조건:** 토큰 외 하드코딩 색상 0건, 다크 기본 + 라이트 대응, `docs/ui-structure/UI.md`에 셸·kit 스냅샷 등록.

### P2 인증·온보딩 (FR-4, FR-30)
- 소셜 로그인 4종 버튼 UI와 콜백 라우트(인증 연동은 백엔드 계약 후, 그 전엔 MSW), 닉네임 온보딩, 생년 입력 기반 만 14세 미만 차단 화면.
- **완료 조건:** 실명·전화번호 입력 필드가 없음, 미성년 계정의 연락처 노출 차단 플래그를 상태로 보유.

#### P2 결정 기록 (2026-12-01 사용자 결정)

**인증 경계 — MSW 가정 계약(결정 1).** 백엔드 계약 전이므로 FE는 가정 계약(REST JSON, 오류 본문 `{ code, message? }`)으로 진행하고, 계약이 확정되면 교체 지점(`src/features/auth/api/auth-api.ts`의 경로·쿼리 이름, `src/features/auth/schemas/auth.ts`의 필드·오류 코드, `src/features/auth/lib/callback-query.ts`, `src/mocks/auth/*`)만 고친다.

| 항목 | 정한 것 | 근거 |
|------|---------|------|
| OAuth·세션 | 백엔드가 제공자 인가·코드 교환을 맡고 HttpOnly 세션 쿠키를 설정한다. FE는 토큰을 메모리·storage 어디에도 두지 않는다 | 쿠키는 서버 응답(`Set-Cookie`)만 설정 가능 — `01-app/03-api-reference/04-functions/cookies.md` 82·84줄 |
| 요청 | `fetcher` 기본 `credentials: "include"`. 백엔드는 특정 origin + credentials CORS 허용, 쿠키 `HttpOnly; Secure; SameSite=Lax`, FE·API는 같은 사이트(registrable domain) 아래 배포 | API가 다른 origin(`NEXT_PUBLIC_API_BASE_URL`), 다른 사이트면 서드파티 쿠키 제한 |
| 세션 상태 위치 | TanStack Query 캐시 하나(`SessionResponse \| null`, 비로그인 401은 오류가 아니라 `null`). Zustand 사용 없음 — 온보딩 단계도 세션 응답에서 파생 | fe-conventions 2·4절 |
| 가드 | `(app)` 레이아웃 본문 자리만 감싸는 클라이언트 `AuthGate`. 헤더·주 메뉴는 정적 셸로 남는다. 실제 데이터 보호는 API의 401/403 | 서버는 세션을 모른다(MSW는 브라우저 전용, 쿠키는 API 도메인). UI 가드는 요소를 숨길 뿐 데이터를 보호하지 않는다 — `01-app/02-guides/authentication-with-cache-components.md` 156·313줄 |
| `cookies()`·Proxy | 어디서도 읽지 않고 Proxy를 만들지 않는다 | 제약 2. 계약 후 FE 도메인 세션 힌트 쿠키가 생기면 재검토 |
| 서버 prefetch | 하지 않는다. API 호출은 클라이언트 훅만 | P0 결정 기본값 유지, 세션은 사용자별이라 정적 셸에 못 넣음 |
| 콜백 라우트 | 정적 `/auth/callback`에 쿼리(`status`·`reason`)로 받는다. 동적 세그먼트를 만들지 않는다. 쿼리를 읽는 `useSearchParams` 컴포넌트는 반드시 Suspense 안에 둔다(dev에서는 없어도 동작해 보이지만 production 빌드가 실패) | cacheComponents에서 `dynamicParams` 불가(`01-app/03-api-reference/03-file-conventions/02-route-segment-config/dynamicParams.md` 22줄), 제약 7 회피, `01-app/03-api-reference/04-functions/use-search-params.md` 182~183줄 |
| 돌아갈 경로 | sessionStorage `overture-auth-next`, 같은 출처 상대 경로만 허용(`safeNextPath`). 백엔드는 `return_to` 허용 목록 검사(오픈 리다이렉트 방지) | 로그인 페이지가 렌더 중 쿼리를 읽지 않아 정적으로 남음 |
| 폼 | `<form noValidate onSubmit>` + mutation 훅. `action={함수}`·Server Action 미사용 | Server Action은 MSW를 거치지 않고, 함수 action은 스냅샷 생성 실패(PR #11 리뷰 권고 9) |

**연령 판정 — 출생연도만, 경계 해는 보수적(결정 2, 법률 검토 필요 항목).** 가입 제한은 만 14세 미만(FR-30), 미성년 기준은 만 19세 미만(민법 기준 가정 — 법률 검토 결과에 따라 아래 표의 diff 19 행이 바뀔 수 있다). 판정은 서버(지금은 MSW 핸들러)가 요청 처리 시점의 서울 날짜로 한다. FE는 출생연도로 나이를 계산하지 않고 응답의 `protection.isMinor`만 쓴다(렌더 중 현재 시각 읽기 없음 — 제약 4). `diff = 기준 연도 − 출생연도`:

| diff | 판정 |
|------|------|
| 출생연도 < 1900 또는 > 기준 연도 | `INVALID_BIRTH_YEAR`(422) |
| ≤ 14 | 가입 불가(403 `UNDER_MIN_AGE`) — diff 14는 생일 전이면 만 13세라 보수적으로 차단 |
| 15 ~ 19 | 가입, `isMinor: true` — diff 19는 생일 전이면 만 18세라 보수적으로 미성년 |
| ≥ 20 | 가입, `isMinor: false` |

- 출생연도 입력 전 계정은 `isMinor: true`(모르면 보호). 플래그는 서버가 요청마다 계산한다(나이는 시간이 지나면 바뀐다).
- 이후 단계(P4 신청·신청자 목록, P9 크레딧, P12 키트, P13 프로필, 1:1 메시지)는 대상 사용자 응답 스키마에 `protection`을 포함하고 `@/lib/minor-protection`의 함수로 연락처·외부 링크를 거른다.

**만 14세 미만 계정 — 저장 없이 종료(결정 3).** 차단 화면을 보여 주고 세션만 끝낸다. 아동의 소셜 식별자 등 아무 기록도 남기지 않는다(재시도는 막지 않는다). **백엔드 요구:** OAuth 성공 시점(`needs_birth_year`)에 이미 계정과 소셜 식별자가 생기므로, `UNDER_MIN_AGE`로 판정하는 순간 그 계정·식별자·세션을 폐기해야 한다(FE 문서만의 약속이 되지 않도록 계약에 포함). MSW 목 저장소도 같은 동작을 흉내 낸다.

**소셜 로그인 버튼 — 제공자 브랜드 가이드(결정 4).** 각 제공자의 공식 버튼 가이드를 따르고, 그 색은 DESIGN.md에 브랜드 색 예외 절로 기록한다(앱 심사 반려 방지).

**P2에 넣지 않는 것(결정 5·6).** 약관·개인정보처리방침 동의 단계(오픈 베타 전 변경 요청으로 추가), 알림용 이메일 수집(P6 전에 결정).

### P3 합작 개설·규칙 카드 (FR-1, FR-2, FR-6)
- 개설 위저드(곡·공개일·대상·규격·장르/CP/지뢰 태그), 규칙 카드 필수 입력(AI 정책 기본값 "금지"), 비공개 합작 토글.
- **완료 조건:** 위저드 단계 상태는 Zustand, 제출 payload는 zod로 검증, 규칙 카드 미완성 시 개설 불가.

### P4 모집 페이지·신청·둘러보기 (FR-3, FR-5, FR-41 ~ FR-44)
- 공개/링크 전용 모집 페이지, OG 이미지 메타(생성은 서버 또는 Next OG 라우트 — 결정 필요), 신청 폼(역할·희망 구간·대타 가능·크레딧 표기명·프로필 링크 선택·규칙 항목별 동의).
- `/explore` 둘러보기: 역할·장르·마감 7일·남은 구간·작은 방송인 대상 필터, 지뢰 태그 기본 숨김, 정렬은 마감 임박·남은 구간·최신만.
- **완료 조건:** 비공개 합작 미노출 테스트, 정렬 옵션에 인기·팔로워 기준이 없음.

### P5 구간 배정 보드 (FR-7 ~ FR-11)
- 파형 타임라인(wavesurfer.js 류), 유튜브 링크만 있을 때 시간 눈금 대체, 구간 추가·분할·병합·0.1초 경계 조정, 배정 방식 3종, 상태 색상(DESIGN.md 상태 토큰), 구간별 다중 역할.
- **완료 조건:** 보드 상호작용 단위 테스트, 40구간에서 드래그 지연 체감 없음.

### P6 진행 대시보드·리마인드·공지 (FR-12 ~ FR-15, FR-37 ~ FR-40)
- 중간 마감 단계 설정, 리마인드 톤 3종 미리보기, 디스코드 웹훅 연결 UI, 대시보드(단계별 제출률·D-day·빈 구간·위험 구간·연락 확인 필요 수).
- 공지(상단 고정, 중요 공지 지정), "확인했어요", 미확인 목록(주최자 전용), 비공개 질문함과 FAQ 전환.
- **완료 조건:** "연락 확인 필요"는 미확인 + 7일 무활동일 때만 표시(시간 고정 테스트), 미확인 목록은 주최자 외 권한에서 접근 불가.

### P7 업로드·규격 검사 (FR-16 ~ FR-20)
- 업로드함(진행률·재시도), 검사 결과(통과/불일치 항목) 표시, "주최자 확인 요청" 제출, 워터마크 미리보기, 편집자 일괄 다운로드, 원본 삭제 예고 배너.

### P8 반납·대타 (FR-21 ~ FR-24)
- 사유 없는 구간 반납(확인 1회), 주최자 측 "CUT n이 비었습니다" 알림, 대타 제안 수락/거절(24시간), 수동 지정·"주최 직접 처리".
- **완료 조건:** 반납자 정보가 주최자 화면 어디에도 노출되지 않음(테스트로 확인).

### P9 크레딧·공개 (FR-25 ~ FR-28)
- 크레딧 텍스트 생성 미리보기(구간 순/역할별), 복사, 확인 요청 흐름, 유튜브 링크 등록으로 공개 완료, "내 합작" 목록.

### P10 무산·신고·운영 어드민 (FR-29, FR-31 ~ FR-33)
- 무산 처리 템플릿, 신고 버튼·유형, 어드민 신고 큐·합작 비공개·계정 제한. 블랙리스트·평점 UI는 만들지 않는다.

### P11 대상 방송인 연결·서프라이즈 (FR-45 ~ FR-48)
- 개설 위저드의 방송인 정보·모드 선택, 협업 모드 방송인 초대·합류 화면(가이드 첨부, 진행률 집계, 완성본 확인), 서프라이즈 모드(스포 금지 안내, 이름 숨김, 전달 카드 페이지 `/gift/[token]`).
- **완료 조건:** 방송인 권한으로 참가자 개인정보·반납 정보 접근 불가, 서프라이즈 모드에서 방송인 알림 0건, 인증 배지 없음.

### P12 프리미어 키트 — OBS 연동 (FR-49 ~ FR-53)
- 오버추어는 송출을 하지 않는다. 방송인 OBS에 넣는 브라우저 소스 3종: `/kit/[token]/countdown`, `/kit/[token]/player`, `/kit/[token]/credits`.
- 플레이어는 YouTube IFrame Player API, 컷 패널은 플레이어 **영역 밖**(하단·우측 프리셋), 투명 배경, 1920×1080·1280×720, 토큰 재발급.
- **완료 조건:** OBS 30 실기(Windows·macOS) 확인, 컷 패널 동기화 오차 0.5초 이내, 플레이어 위 겹침 0건, 이전 토큰 401.

### P13 크레딧 프로필 (FR-54 ~ FR-56)
- `/u/[handle]` 공개 프로필(기본 꺼짐), 합작 카드·완주 스탬프, 합작별 숨김, 신청 시 프로필 첨부.
- **완료 조건:** 반납·무산 이력과 순위·평점이 어디에도 없음, 미성년 외부 링크 미표시.

### P14 요금제 표시·상한 (FR-34 ~ FR-36)
- 플랜 비교, 상한 도달 시 새 업로드·개설만 제한하는 안내. 결제(PG 빌링키) 연동은 이 단계에서 결정.

## 3. 변경 요청

| 날짜 | 단계 | 요청 내용 | 결정 |
|------|------|-----------|------|
| 2026-11-30 | 전체 (착수 전) | PRD-A v2.0 확정: N1~N5 추가. P4·P6 범위 확장, P11~P13 신설, 요금제 P11 → P14 | 반영 완료 |
| 2026-12-01 | P2 → 오픈 베타 전 | 약관·개인정보처리방침 동의 단계 추가(P2 범위 밖) | 보류 — 오픈 베타 전 단계 지정 |
| 2026-12-01 | P2 → P6 전 | 알림용 이메일 수집 여부 | 보류 — P6 전 결정 |

## 4. 결정 대기 항목

- [ ] 백엔드 저장소·API 계약 형식(REST/OpenAPI 여부) — P2는 FE 가정 계약(MSW)으로 진행(2026-12-01 사용자 결정). 확정 시 「P2 결정 기록」의 교체 지점만 수정
- [ ] 연령 판정 규칙(출생연도만·경계 해 차단)과 미성년 기준 나이(현재 만 19세 미만 가정) 법률 검토 — 오픈 베타 전
- [ ] OG 이미지 생성 위치(Next OG 라우트 vs 서버) — P4 이전
- [ ] 파형 라이브러리 확정 — P5 이전
- [ ] YouTube API 정책 검토 결과(프리미어 키트 플레이어 임베드 형태) — P12 이전

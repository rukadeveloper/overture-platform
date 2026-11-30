# UI — 화면 구성과 스냅샷

> 화면 목록과 각 화면의 **HTML 스냅샷**을 관리한다. 스냅샷은 `ui-kit` 스킬이 화면·컴포넌트를 만들 때마다 갱신한다.
> 스냅샷 위치: `docs/ui-structure/snapshots/{phase}_{screen}.html` — 브라우저에서 바로 열 수 있는 정적 HTML(렌더 결과 + 인라인 스타일).

## 1. 스냅샷 규칙

1. 화면 또는 kit 컴포넌트를 새로 만들거나 크게 바꾸면 스냅샷을 만든다.
2. 스냅샷은 개발 서버가 렌더한 HTML에서 **스크립트를 모두 제거**하고, 연결된 CSS를 `<style>`로 인라인한 정적 HTML이다. 요소별 계산 스타일 대신 빌드된 CSS 전체를 넣는다. 브라우저 자동화 도구 없이 Node만으로 재현하기 위해서이며, 화면에 보이는 결과는 같다. 폰트는 `snapshots/assets/`에 복사해 상대 경로로 참조한다. 생성: `npm run dev`를 켠 상태에서 `npm run snapshot`.
3. 한 파일에 상태 변형(기본, 비어 있음, 로딩, 오류, 모바일 폭)을 나란히 둔다. 변형은 `<iframe srcdoc>`으로 나란히 놓는다(다크·라이트 × 1280px·360px). iframe 폭이 곧 뷰포트라 반응형 규칙이 그대로 적용된다. `file://`로 열면 브라우저에 따라 폰트가 대체 글꼴로 보일 수 있다. 정확히 보려면 `snapshots/` 폴더를 로컬 HTTP 서버로 연다.
4. 아래 표의 "스냅샷" 열을 갱신한다.

## 2. 라우트·화면 목록

| Phase | 라우트 | 화면 | 주 사용자 | 스냅샷 | 상태 |
|-------|--------|------|-----------|--------|------|
| P1 | `/`, `/home` | 앱 셸 (헤더, 하단 탭·사이드 내비) | 전체 | [`snapshots/p1_app-shell.html`](snapshots/p1_app-shell.html) | 완료 |
| P1 | `/dev/kit` (개발 전용) | kit 기본 컴포넌트 모음 | 개발 | [`snapshots/p1_kit.html`](snapshots/p1_kit.html) | 완료 |
| P2 | `/login` | 소셜 로그인 | 전체 | [`snapshots/p2_login.html`](snapshots/p2_login.html) | 진행 중 |
| P2 | `/auth/callback` | 로그인 콜백(진행 중·오류) | 전체 | — | 미착수 |
| P2 | `/onboarding` | 태어난 해 → 닉네임 | 신규 | — | 미착수 |
| P2 | `/onboarding/blocked` | 가입 제한 안내(만 14세 미만) | 신규 | — | 미착수 |
| P3 | `/collabs/new` | 합작 개설 위저드 + 규칙 카드 | 주최자 | — | 미착수 |
| P4 | `/c/[slug]` | 모집 페이지 | 참가 희망자 | — | 미착수 |
| P4 | `/c/[slug]/apply` | 신청 폼 | 참가 희망자 | — | 미착수 |
| P4 | `/explore` | 모집 둘러보기 | 참가 희망자 | — | 미착수 |
| P5 | `/collabs/[id]/board` | 구간 배정 보드 | 주최자·참가자 | — | 미착수 |
| P6 | `/collabs/[id]/dashboard` | 진행 대시보드 | 주최자 | — | 미착수 |
| P6 | `/collabs/[id]/notices` | 공지·질문함 | 주최자·참가자 | — | 미착수 |
| P7 | `/collabs/[id]/my-cut` | 내 구간 업로드함 | 참가자 | — | 미착수 |
| P8 | `/collabs/[id]/my-cut` (반납 시트) | 반납·대타 제안 | 참가자 | — | 미착수 |
| P9 | `/collabs/[id]/credits` | 크레딧 생성·확인 | 주최자·참가자 | — | 미착수 |
| P9 | `/me/collabs` | 내 합작 | 참가자 | — | 미착수 |
| P10 | `/admin/reports` | 신고 큐 | 운영자 | — | 미착수 |
| P11 | `/collabs/[id]/streamer` | 대상 방송인 협업 화면 (초대·가이드·완성본 확인) | 방송인 | — | 미착수 |
| P11 | `/gift/[token]` | 서프라이즈 전달 카드 | 방송인 | — | 미착수 |
| P12 | `/kit/[token]/countdown` | 프리미어 키트: 공개 카운트다운 (OBS, 투명) | 방송인 | — | 미착수 |
| P12 | `/kit/[token]/player` | 프리미어 키트: 플레이어 + 컷 크레딧 패널 (OBS) | 방송인 | — | 미착수 |
| P12 | `/kit/[token]/credits` | 프리미어 키트: 엔딩 크레딧 롤 (OBS, 투명) | 방송인 | — | 미착수 |
| P13 | `/u/[handle]` | 크레딧 프로필 | 전체 | — | 미착수 |
| P14 | `/pricing` | 요금제 | 주최자 | — | 미착수 |

- 셸 상태 미리보기: `/dev/shell/loading`, `/dev/shell/error`(개발 전용, production에서는 404). `/dev/*` 화면은 스냅샷 생성용이며 사용자 화면이 아니다.
- `p1_app-shell.html`은 공개 홈·앱 홈(빈 상태) 다크·라이트 × 1280·360(8개) + 로딩·오류 다크 × 1280·360(4개) + 찾을 수 없음 다크 360(1개, 응답 404) = iframe 13개다. 오류 미리보기는 서버 컴포넌트라 "다시 시도" 버튼이 없다(실제 오류 경계 `(app)/error.tsx`에는 있다).
- P2 상태 미리보기: `/dev/auth`(목 시나리오 패널), `/dev/auth/callback-error`, `/dev/auth/onboarding-*`(개발 전용, production 404). 세션에 따라 바뀌는 상태는 서버 HTML에 없어 미리보기로 스냅샷한다.
- 스냅샷은 스크립트를 뺀 정적 사본이라, 라이트 변형에서도 ThemeToggle은 서버 렌더 기준("라이트 모드로 전환", 해 아이콘)으로 보인다. 실제 화면은 hydration 뒤 "다크 모드로 전환"·달 아이콘으로 바뀐다.

## 3. 내비게이션 구조 (초안)

```
(public)  /  ·  /explore  ·  /c/[slug]  ·  /u/[handle]  ·  /pricing
(auth)    /login  ·  /auth/callback  ·  /onboarding  ·  /onboarding/blocked   ← 로고·테마만 있는 가입 셸, 주 메뉴 없음
(app)     /home ── 내 합작 / 참가 중 / 개설하기   (P1: 빈 상태만, P2: 로그인·온보딩 완료 사용자만 — AuthGate)
          /collabs/[id] ── board · dashboard · notices · my-cut · credits · streamer · settings
(token)   /gift/[token]  ·  /kit/[token]/{countdown, player, credits}   ← 로그인 없이 토큰으로 접근, 앱 셸 없음
(admin)   /admin/reports
```

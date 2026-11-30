# UI — 화면 구성과 스냅샷

> 화면 목록과 각 화면의 **HTML 스냅샷**을 관리한다. 스냅샷은 `ui-kit` 스킬이 화면·컴포넌트를 만들 때마다 갱신한다.
> 스냅샷 위치: `docs/ui-structure/snapshots/{phase}_{screen}.html` — 브라우저에서 바로 열 수 있는 정적 HTML(렌더 결과 + 인라인 스타일).

## 1. 스냅샷 규칙

1. 화면 또는 kit 컴포넌트를 새로 만들거나 크게 바꾸면 스냅샷을 만든다.
2. 스냅샷은 개발 서버에서 렌더한 결과의 DOM과 계산된 스타일을 인라인으로 저장한다. 외부 스크립트는 넣지 않는다.
3. 한 파일에 상태 변형(기본, 비어 있음, 로딩, 오류, 모바일 폭)을 나란히 둔다.
4. 아래 표의 "스냅샷" 열을 갱신한다.

## 2. 라우트·화면 목록

| Phase | 라우트 | 화면 | 주 사용자 | 스냅샷 | 상태 |
|-------|--------|------|-----------|--------|------|
| P1 | — | 앱 셸 (헤더, 하단 탭) | 전체 | — | 미착수 |
| P1 | — | kit 기본 컴포넌트 모음 | 개발 | — | 미착수 |
| P2 | `/login` | 소셜 로그인 | 전체 | — | 미착수 |
| P2 | `/onboarding` | 닉네임·생년 확인 | 신규 | — | 미착수 |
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

## 3. 내비게이션 구조 (초안)

```
(public)  /  ·  /explore  ·  /c/[slug]  ·  /u/[handle]  ·  /login  ·  /pricing
(app)     /home ── 내 합작 / 참가 중 / 개설하기
          /collabs/[id] ── board · dashboard · notices · my-cut · credits · streamer · settings
(token)   /gift/[token]  ·  /kit/[token]/{countdown, player, credits}   ← 로그인 없이 토큰으로 접근, 앱 셸 없음
(admin)   /admin/reports
```

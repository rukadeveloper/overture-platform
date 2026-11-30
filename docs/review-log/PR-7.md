# PR #7 — docs(디자인 시스템) : DESIGN 대비 기준과 cacheComponents 제약, 스냅샷 규칙 정리

- 브랜치: docs/p1-design-foundation → develop
- Phase: P1 (디자인 시스템 & 앱 셸) — 기능 0 (문서)

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 9d104c9d128188ca3465551f5b820f71272d8250 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: FAIL -->

### 로컬 검증 (문서만 바뀐 PR — develop과 같은 코드)

| 명령 | 결과 |
|------|------|
| npm ci / tsc / test / build | ✓ (71 tests passed) |

### 확인 사항

- A안 반영(`--primary` `#7350F5`, 라이트 `--destructive` `#D0282E`, 브랜드 `#7C5CFF`는 `--cut-open`·`--glow-primary`), 삭제 대상 문장 0건
- 대비(WCAG 직접 계산): 1-3 표 18쌍 모두 4.5:1 이상 (최저: 라이트 muted-foreground/surface 4.627)
- 파싱 형식: `|`로 시작하는 `--이름`+16진수 행 21개(12+9), 열 순서 일치
- Next 문서 근거: 1·3·4·5·6항 인용 줄·내용 일치
- 범위: 4개 파일, 하네스 약화 없음

### 차단 이슈 (FAIL 사유)

| # | 파일:줄 | 분류 | 내용 | 수정 방향 |
|---|---------|------|------|-----------|
| 1 | `docs/architecture/ARCHITECTURE.md:63` | 정확성 | 제약 2항 "요청 API는 Suspense 안에서, 또는 `"use cache"`와 함께 쓴다" — Next 문서(`use-cache.md` 241·271·706줄)는 캐시 범위 안에서 `cookies()`·`headers()` 접근 불가라고 명시. fe-conventions가 이 항목을 규칙으로 가리키므로 P2에서 `"use cache"` 안 `cookies()`를 쓰면 `next-request-in-use-cache` 오류 — build는 통과하고 start 때 실패할 수 있어 로컬 검증으로 안 잡힘 | "Suspense 안에서 읽는다. 캐시하려면 `"use cache"` 범위 밖에서 읽어 인자로 넘기거나 `"use cache: private"`" + 근거 추가 |

### 권고

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `DESIGN.md:28-29` | 표 밖 글머리 줄에 `--이름`+16진수 → 테스트는 `|` 표 행만 읽는다고 명시 |
| 2 | `DESIGN.md:57-66` | 다크 `--destructive` / `--surface-raised`(모달) 4.05:1 미달 → 비고 |
| 3 | `ARCHITECTURE.md:38`, `fe-conventions:46` | `(dev)`는 URL에 안 들어감 — `/dev/kit`이려면 `(dev)/dev/kit/` (아니면 `/kit`이 되어 P12 `/kit/[token]`과 충돌) |
| 4 | `fe-conventions:45,47` | 기능 1·4 이후에야 참인 내용을 현재 시제로 적음 → 단서 추가 |
| 5 | `ARCHITECTURE.md:66` | `<Activity hidden>`은 최근 몇 개 라우트만 → 문구 완화 |
| 6 | `ARCHITECTURE.md:62` | 1항 근거의 PR #3 표기는 해당 없음 → 삭제 |
| 7 | `DESIGN.md:28,34` | 근삿값 미세 차이(4.346, 3.249) — 판단 영향 없음 |

### 제외한 항목

- Vercel·외부 체크: 없음

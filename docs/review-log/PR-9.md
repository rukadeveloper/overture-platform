# PR #9 — feat(폰트) : Pretendard 가변 폰트를 next/font/local로 적용하고 font-sans·font-heading 연결

- 브랜치: feature/p1-pretendard-font → develop
- Phase: P1 (디자인 시스템 & 앱 셸) — 기능 2/10

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: b9ebd4715dd7fbf9dc9c89c84ab12386d8979220 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (11 files, 108 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- 바이너리: 리뷰어가 `npm pack pretendard@1.3.9`를 따로 받아 비교 — integrity·SHA-256·LICENSE 모두 원본과 동일, `.gitattributes` binary 적용
- 라이선스(OFL 1.1): 원본 무수정 재배포 허용(조건 1·2), LICENSE.txt 동봉, woff2 name 테이블에 저작권·OFL 메타데이터가 그대로 있어 웹 배포에도 고지 유지. RFN은 수정본에만 적용 — next/font의 CSS family 별칭·해시 파일명은 해당 없음
- next/font/local: Next 16.4.6 font 문서와 일치, preload가 React Fizz `onHeaders` → `Link` 응답 헤더로 나가는 것은 정상 동작(`index.meta`에 1개)
- Tailwind: `--font-sans`·`--font-heading`·`--default-font-family`가 `var(--font-pretendard)` 기반, `html` font-family 정상, 순환 없음
- 테스트: 관련 3 files 31 tests 재실행 통과, SHA-256 고정은 파일 교체·손상 시 실패

### 차단 이슈

없음

### 권고

| # | 파일:줄 | 내용 | 처리 |
|---|---------|------|------|
| 1 | `globals.css:100-101` | `var(--font-pretendard)` 미정의 문서(루트 layout을 거치지 않는 `global-error.tsx` 등)에서 선언 전체가 무효 → 브라우저 기본(serif 가능)으로 떨어짐 | 기능 10(셸 상태)에서 `var(--font-pretendard, …대체)` 또는 해당 파일에 변수 클래스 |
| 2 | `layout.tsx:22` | `suppressHydrationWarning` 타당(계획 381줄), "기능 8 테마 스크립트용" 주석 권장 | 기능 8 |
| 3 | 성능 | 2 MB preload가 모든 라우트에 — 완화책(`preload:false`, `display:"optional"`, 고정 서브셋, 동적 서브셋 직접 호스팅) 장단 정리 | 성능 점검 단계 (Lighthouse 모바일 비교) |
| 4 | `fonts.test.ts:31,49,58` | 개수 테스트 실패 시 연쇄 TypeError — 가드 추가 | 사소 |
| 5 | PR 본문 | LICENSE 저작권 원문 줄 | PR 본문에 추가함 |
| 6 | 완료 조건 | DevTools "Rendered Fonts" 수동 확인 미수행 | 기능 4 스냅샷·사용자 확인 |

### 제외한 항목

- Vercel 관련 체크: 없음
- 브라우저 실제 렌더 확인: 이 환경에서 불가
- `.font-heading` CSS 생성: 기능 5에서 확인

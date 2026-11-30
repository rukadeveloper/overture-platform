# PR #6 — chore(프로젝트 셋업) : React Query Provider와 브라우저 목 API 연결

- 브랜치: feature/p0-query-provider → develop
- Phase: P0 (프로젝트 셋업) — 기능 4/4

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 8a2057248e729a222fbbba52b246e27fae36d42a -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인, `.env.local` 없음)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (8 files, 69 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- `shouldRetry` 분류가 계약과 일치, `getQueryClient` 서버(매번 새)·브라우저(싱글턴) 분기로 요청 간 캐시 누수 경로 없음
- `prepareMocking`·`startMockWorker` 동기 `??=` 대입으로 동시 호출 시 이중 시작 없음, 서버 미실행, disabled면 import 없음, `FetcherUsageError` 검사가 목 준비보다 먼저
- PR #5 권고 2~6 반영 확인 (`not-a-url`은 ZodError, Content-Type·Accept 보존)
- 번들: production에 devtools 0건, msw는 지연 청크에만
- 범위: 16개 파일 모두 계획 범위, 제품 핸들러·zustand 사용처 0건, worker 파일은 msw 3.0.8과 바이트 동일

### 차단 이슈

없음

### 권고

| # | 파일:줄 | 내용 | 처리 |
|---|---------|------|------|
| 1 | `src/mocks/browser.ts:17-22` | **실패 후 재시도가 실제 msw 3.0.8에서 동작하지 않음** — `network.enable()`이 `readyState = 1`로 바꾼 뒤 실패해도 되돌리지 않아, 재호출은 "worker is already started" 오류로 원래 원인을 가림. 테스트가 불가능한 동작을 고정하고 있음 | 머지 전 수정 (리더 결정) |
| 2 | `src/lib/fetcher.mocking.test.ts:175-184` | fetcher 동시 호출 테스트 없음 | 머지 전 수정 |
| 3 | `src/mocks/browser.ts` | 실제 브라우저 worker 시작은 jsdom으로 검증 불가 → 제품 핸들러 첫 추가 시 수동 확인(등록 실패 경로 포함) | 다음 단계 메모 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)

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

## 리뷰 2 — 2026-11-30

<!-- REVIEWED_SHA: 9e5d37db585ca1da5e6e3a24880a7308b4217610 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (8 files, 71 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 이전 지적 해결 여부

| # | 상태 | 근거 |
|---|------|------|
| 1-1 실패 후 재시도 | 해결 | `browser.ts`는 실패해도 캐시 유지 → 원래 오류, `worker.start` 1회. `prepareMocking`은 청크 로드 실패만 재시도(Turbopack 로더가 최종 실패 시 resolver를 지워 재로드 가능함을 산출물로 확인) |
| 1-2 동시 호출 테스트 | 해결 | `Promise.all` 시 import 1회·`startMockWorker` 1회 단언 |
| 1-3 실제 브라우저 확인 | 다음 단계 메모 | 제품 핸들러 첫 추가 시 수동 확인 |

### 테스트 격리 (리뷰어 변이 테스트로 재현)

| 변이 | 결과 |
|------|------|
| MOCKING 검사 제거 | "disabled면 import 0회" 실패 |
| `??=` → `=` | 두 번 호출·동시 호출 2건 실패 |
| fetcher 캐시 비우기 제거 | 청크 로드 재시도 테스트 실패 |
| 서버에서도 `@/mocks/browser` import | 새 테스트 실패 — **1차 커밋(`vi.mock` 버전)은 5/5 통과**: Vitest 5에서 끌어올려진 팩토리가 `resetModules` 후 재실행되지 않아 import 횟수 단언이 무력했음 → `vi.doMock` 전환으로 해결 |
| browser 캐시 비우기 복원 | browser 실패 테스트 실패 |

### 차단 이슈

없음

### 권고

- 메모: worker를 켜기 전 단계 실패(`ServiceWorkerSource.from`)는 본래 재시도 가능하지만 현재는 재시도하지 않음 — dev 전용이고 원래 오류가 보이며 새로고침으로 복구되므로 현 설계로 충분

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)

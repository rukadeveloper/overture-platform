# PR #5 — chore(프로젝트 셋업) : zod 환경 변수 검증과 공용 fetcher, MSW 테스트 서버 구성

- 브랜치: feature/p0-env-fetcher → develop
- Phase: P0 (프로젝트 셋업) — 기능 3/4

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 5f5b5e67491c091f9926b195793d8b0d687904c6 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인, `.env.local` 없음)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (4 files, 28 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- fetcher: 본문 1회 읽기(`NOT_JSON` 심볼로 `"null"`/`"false"`와 구분), `ApiError`/`ApiSchemaError`/네트워크·abort 통과 분류, 호출자 헤더 보존, `signal` 전달, 204·빈 본문 `safeParse` 통일(PR 본문 근거 타당), `buildApiUrl` 슬래시 중복 없음
- env: `NEXT_PUBLIC_*` 키 리터럴(빌드 치환 가능), 비공개 env 없음, zod 4.6.7 `z.url({ protocol })` 동작 직접 확인
- MSW 3.0.8: `onUnhandledFrame: "error"`는 `console.error` + 요청 reject(네트워크로 안 나감), 테스트가 `[MSW]` 메시지로 `warn`과 구분, `resetHandlers`·`restoreMocks`로 격리, node 지시자 첫 줄
- 테스트: 계획 항목 전부 + 비JSON 200·네트워크 TypeError·호출자 헤더 추가, 단언이 동작을 고정
- 범위: 변경 9개 파일 모두 기능 3, 기능 4 파일 없음, 제품 엔드포인트 0개
- 보안: `.env.example`은 localhost 값만, `.gitignore` 예외 정상

### 차단 이슈

없음

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 | 처리 |
|---|---------|------|------|
| 1 | `src/lib/env.ts:12` | 운영에서 `NEXT_PUBLIC_API_BASE_URL` 누락 시 `localhost:8080`으로 조용히 요청 → mixed content로 전부 네트워크 오류 | P2(백엔드 계약·배포 환경 결정) 메모 |
| 2 | `src/lib/env.ts:12` | query·hash·인증 정보가 든 URL 통과 → `buildApiUrl` 깨짐, 인증 정보가 번들에 포함 | 기능 4에서 반영 |
| 3 | `src/lib/fetcher.ts:83-89` | `json`만 주고 method 생략 시 GET+body → TypeError가 네트워크 오류와 구분 안 되고 재시도 대상이 됨 | 기능 4에서 반영 |
| 4 | `src/lib/fetcher.ts:85` | 호출자 Content-Type(`application/merge-patch+json` 등)을 덮어씀 | 기능 4에서 반영 |
| 5 | 테스트 | 200+빈 본문+객체 스키마, 오류 응답 빈 본문(`body === ""`), 호출자 Accept 유지 고정 | 기능 4에서 반영 |
| 6 | 기능 4 메모 | `onUnhandledFrame: "error"`는 요청 reject일 뿐 — React Query가 오류를 잡으면 핸들러가 빠져도 테스트가 통과할 수 있음 → Providers 통합 테스트는 성공 데이터를 단언 | 기능 4 계획에 반영 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)

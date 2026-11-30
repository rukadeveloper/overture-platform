# PR #3 — chore(프로젝트 셋업) : Next.js 앱 골격과 Vitest 테스트 환경 구성

- 브랜치: feature/p0-nextjs-scaffold → develop
- Phase: P0 (프로젝트 셋업) — 기능 1/4

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 35ba4a659f649883c40244789b4a4958b9e0e994 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인 후 실행)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (1 file, 1 test passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- 범위: 변경 14개 파일 모두 계획 기능 1 파일 표 안. shadcn·env·fetcher·Query Provider·MSW 없음, `CLAUDE.md`·`.gitignore`·`.claude/` 불변, 무시 대상 파일 커밋 0건
- `agentRules: false`: Next 소스로 확인 — `AGENTS.md`의 관리 블록만 제거, `CLAUDE.md` 미참조
- 테스트: `globals` 미사용, setup에서 cleanup, include 불일치 시 exit 1(0개 통과 위험 없음), heading 단언으로 의미 있음
- ESLint: 무시 경로 추가 후에도 `src/` 위반(`no-explicit-any`, `no-img-element`, `alt-text`) 정상 검출
- 버전: next·react·react-dom·eslint-config-next 정확 고정, `@types/node` ^24, `.nvmrc` 24, lockfile integrity 누락 0건
- 보안·색상: `src/`에서 하드코딩 색상·`process.env`·`dangerouslySetInnerHTML` 0건

### 차단 이슈

없음

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `package.json:6` | `engines.node: "24.x"`는 24.0~24.14도 허용하지만 jsdom 31은 `^24.15.0` 이상 요구 → `">=24.15.0 <25"`로 좁히거나 하한 문서화 |
| 2 | `next.config.ts:5-6` | `cacheComponents`가 켜져 있어 이후 단계 작성 방식이 달라짐(동적 API는 Suspense/`use cache`, `runtime` export 불가, 뒤로 가기 시 이전 라우트 상태 유지) → P1·P2 전에 ARCHITECTURE 또는 fe-conventions에 기록 |
| 3 | `next.config.ts:7`, `eslint.config.mjs:16-18` | 계획의 "복사(내용 변경 없음)"과 다름(근거 있음) → 계획 0-4·파일 표, `@tailwindcss/turbopack`(postcss 없음) 사실을 이후 기능 계획에 반영 |
| 4 | `package.json:23-37` | tailwind 계열이 계획(`^`)과 달리 정확 고정 — 정책 표만 실제와 맞추기 |
| 5 | `src/app/(public)/page.test.tsx` | `<html lang="ko">`는 수동 확인 — P1 셸에서 테스트로 고정 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)
- lockfile에 Linux 플랫폼 optional 의존성 포함 확인 → 계획 「주의」의 Windows lockfile 문제 해당 없음

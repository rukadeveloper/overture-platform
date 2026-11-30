# PR #4 — chore(프로젝트 셋업) : shadcn 초기화와 CSS 변수 구조 구성

- 브랜치: feature/p0-shadcn-init → develop
- Phase: P0 (프로젝트 셋업) — 기능 2/4

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: e16a3216b8057ffa38bcf29e192a0083ad3f6180 -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인 후 실행)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (2 files, 4 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- 범위: 변경 8개 파일이 계획 기능 2 파일 표와 정확히 일치. 컴포넌트·env/fetcher/MSW/Query 없음, `layout.tsx`·`next.config.ts`·`tsconfig.json` 불변, postcss·AGENTS.md 없음
- 리더 결정 3개 타당
  - `shadcn` devDependencies: `shadcn/tailwind.css`는 빌드 시에만 사용, 빌드 필수 패키지(tailwindcss 등)도 이미 devDependencies라 새 실패 경로 없음
  - `cn` 0.5.2(shadcn-ui/cn, 의존성·install script 없음): `text-foreground`/`text-primary`, `bg-accent`/`bg-accent-cyan`, `dark:` variant 병합 정상
  - `--font-sans`/`--font-heading` 삭제: 빌드 CSS에서 시스템 폰트 스택으로 해석, 참조 0건
- P1 대비: DESIGN.md 1-1 이름 8개가 `:root`·`.dark` 모두에 존재, 클래스 방식 다크 모드, `prefers-color-scheme` 0건
- aliases ↔ tsconfig paths 정합, lockfile 루트 engines 일치(`>=24.15.0 <25`), 삭제·버전 변경 0·추가 246, tailwind 계열 4.3.3 한 벌, registry 외 resolved 0건
- 보안·색상: 비밀값 0건, `src/` 직접 색상 0건(globals.css oklch는 토큰 정의)

### 차단 이슈

없음

### 권고 (머지는 막지 않음 — P1 메모로 이관)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `globals.css:9-48, 127` | shadcn radix-nova 컴포넌트가 `font-heading`을 쓰는데 `--font-heading`이 없어 무효 → P1에서 Pretendard(`next/font/local`) 도입 시 `--font-sans`·`--font-heading`을 다시 연결 |
| 2 | `src/lib/utils.ts:1` | `cn("text-display","text-foreground")` → 글자 크기 클래스가 지워짐, `cn("rounded-md","rounded-pill")` → 충돌 미해결 → P1에서 `createCn({ extend })`로 font-size·radius 토큰 등록 + 테스트 고정 |
| 3 | `globals.css:41-47` | `@theme inline`의 `--radius-sm/md/lg`가 `calc(var(--radius)…)` → P1에서 `:root`가 아니라 `@theme` 줄을 직접 교체해야 DESIGN.md 값이 적용됨 |
| 4 | `utils.ts:1`, `globals.css` | 형식: 세미콜론, 4칸 들여쓰기·`@layer base` 중괄호 정렬, 파일 끝 줄바꿈 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)
- `package-lock.json` 줄 단위 리뷰: shadcn 위치·tailwind 고정·integrity·루트 engines만 확인

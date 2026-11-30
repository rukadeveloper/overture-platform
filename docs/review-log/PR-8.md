# PR #8 — feat(디자인 토큰) : DESIGN.md 색·타이포·반경·모션 토큰을 globals.css와 Tailwind에 반영

- 브랜치: feature/p1-design-tokens → develop
- Phase: P1 (디자인 시스템 & 앱 셸) — 기능 1/10

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 8c42fce9ad91f9d3a20cdeeedb20e65877f49e5d -->
<!-- LOCAL_VERIFY: PASS -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증 (PR head = 로컬 HEAD 확인)

| 명령 | 결과 |
|------|------|
| npm ci | ✓ |
| npm run tsc | ✓ |
| npm run test | ✓ (10 files, 97 tests passed) |
| npm run build | ✓ (`○ /`, `○ /_not-found` 정적) |

### 확인 사항

- Tailwind 4.3.3 실제 컴파일로 확인: `@theme` 값(`--text-*` 등)과 `@theme inline` 색(`var()` 참조)이 다크·라이트 전환에 올바름, 반경 리터럴, `shadow-card`/`shadow-glow`/`dark:shadow-none` 정상
- cascade: `:root` → `.dark` → `:root, .dark` 순서 유지, 겹치는 속성 없음, 하위 `.dark`에서 재해석 정상, 빌드에 `prefers-color-scheme` 0건
- `cn` 0.5.2 `createCn` 확장이 기본 그룹을 바꾸지 않음 — `text-display`/`text-center`·`font-bold`·`text-primary` 공존, `text-display`/`text-sm` 병합, 그림자·반경 병합 정상
- 테스트: 21개 이름 집합 비교(중복·누락 검출), 행당 16진수 2개 강제, globals.css 비토큰 줄 hex 검출, 대비 계산식(sRGB 0.04045) 정확
- 범위: 6개 파일, 폰트·kit·테마 스크립트 섞임 없음, PR #4 권고 2·3·4 반영

### 차단 이슈

없음

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 | 처리 |
|---|---------|------|------|
| 1 | `design-tokens.test.ts:188,184` | 팔레트 정규식 누락: `border-t-zinc-200`, `border-x-black`, `ring-offset-white`, `bg-(--color-zinc-900)`, `bg-[var(--color-zinc-900)]`, CSS 이름 색(`color: white`) | 기능 5(shadcn 추가) 전 보강 |
| 2 | `design-tokens.test.ts:198,446` | 예외가 줄 단위 — `--x: 1px; color: #fff;` 통과, `@theme`·`@layer base` 안의 새 `--이름: #hex`는 DESIGN과 대조 안 됨 | 기능 5 전 보강 |
| 3 | `globals.css:222-231` | reduced-motion에서 `animate-spin`·`pulse`가 1ms 뒤 멈춤, delay는 안 줄임 → LoadingState는 텍스트 + `role="status"`로도 알림 | 기능 7 |
| 4 | `globals.css:219` | `overflow-wrap: break-word`는 min-content를 줄이지 않음 → flex/grid에서 긴 URL 넘침 | 기능 9 셸 스냅샷에서 확인 |
| 5 | `globals.css:207,135` (DESIGN 3절) | **포커스 표시 대비가 WCAG 1.4.11(3:1) 미달** — `outline-ring/50` 1.68~2.10, `--glow-primary` 1.51~1.59, `ring-ring` 다크 surface 위 2.88 | 기능 5 kit 포커스 전, DESIGN 1-3에 비글자 대비 쌍 추가 |
| 6 | `globals.css:88-91` | `@theme inline` 반경은 CSS 변수로 출력 안 됨 → arbitrary `var(--radius-md)` 불가 | 기능 5 확인 |
| 7 | `utils.test.ts:18-49` | `text-display`/`text-center`, `shadow-card`/`dark:shadow-none`, `shadow-lg`/`shadow-glow` 케이스 고정 | 기능 5 |

### 제외한 항목

- Vercel 배포 관련: 없음 (체크 없음)
- 브라우저 시각 확인: SSR `dark` 클래스·빌드 CSS까지만 — 기능 3·4에서 확인

## 단계

- Phase: P{n} — {단계 이름} (`docs/architecture/ARCHITECTURE.md`)
- 종류: 기능(feature/p{n}-*) / 하네스·문서 정비(chore/harness-*, docs/*)
- 관련 요구사항: FR-{번호} (`docs/prd/PRD-A_합작소.md`)

## 무엇을 했나

-

## 완료 조건

ARCHITECTURE.md 해당 단계와 `_workspace/p{n}_architect_plan.md`의 완료 조건을 옮겨 적고 확인한다.

- [ ]
- [ ]

## 검증

- [ ] 커밋 전 `node .claude/hooks/verify.mjs` 통과 (tsc, test, build) — 하네스·문서만 바뀐 PR은 해당 없음
- [ ] `/review` 로컬 검증 (`npm ci`·`tsc`·`test`·`build`, PR head 기준) — 이 저장소는 GitHub Actions를 쓰지 않는다
- [ ] 서비스 안전 규칙 테스트 (반납자 비노출, 미성년 보호, 블랙리스트 금지, AI 기본 금지) — 해당 시

## 화면 변경

- 스냅샷: `docs/ui-structure/snapshots/…` (없으면 "없음")

## 리뷰

- 리뷰 기록: `docs/review-log/PR-{번호}.md` — `/review` 실행 후 PASS여야 머지할 수 있다.

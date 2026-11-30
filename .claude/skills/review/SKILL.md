---
name: review
description: 오버추어 PR을 기준으로 코드 리뷰를 수행하고 결과를 docs/review-log/PR-{번호}.md에 PASS/FAIL 판정과 함께 저장한다. "/review", PR 리뷰해줘, 리뷰 다시, 재리뷰 요청과 /pr-merge 진행 중에 사용한다. FAIL이면 머지가 막히고 구현 단계로 되돌아간다. Vercel 배포 관련 오류는 판정에서 제외한다. PR 없이 로컬 변경만 볼 때는 내장 code-review를 쓴다.
---

# /review — PR 기준 리뷰와 기록

판정은 리뷰 기록 파일의 `REVIEW_STATUS`로 남고, 머지 Hook이 그 값을 읽는다. 기록이 정확해야 잘못된 머지를 막을 수 있다.

## 절차

1. **대상 PR 확정** — 인자로 받은 번호, 없으면 현재 브랜치의 PR:
   ```bash
   gh pr view {번호} --json number,title,baseRefName,headRefName,headRefOid,files
   gh pr diff {번호}
   ```
   PR이 없으면 리뷰하지 말고 `/pr-merge`로 PR부터 만들라고 보고한다.
2. **리뷰 실행** — `code-reviewer` 에이전트(`subagent_type: "code-reviewer"`)에 PR 번호, diff, 현재 단계(`phase.mjs status`)를 넘긴다. 리뷰어는 읽기 전용이며 판정 근거를 파일:줄로 돌려준다. 같은 PR의 이전 기록이 있으면 함께 넘겨 이전 차단 이슈가 고쳐졌는지 먼저 확인하게 한다.
3. **로컬 검증** — 이 저장소는 GitHub Actions를 쓰지 않으므로 서버 검증 대신 리뷰 때 직접 검증한다. PR head가 체크아웃된 상태에서, 커밋되지 않은 변경이 없는지(`git status`) 확인한 뒤 실행한다.
   ```bash
   npm ci          # package-lock.json 기준으로 의존성을 맞춘다 (lockfile이 없으면 그 자체가 차단 이슈)
   npm run tsc
   npm run test
   npm run build
   ```
   - `package.json`이 없으면(P0 이전, 문서·하네스만 있는 PR) "해당 없음"으로 기록한다.
   - 하나라도 실패하면 차단 이슈다. 실패한 명령과 오류 요약을 기록한다.
   - 결과는 기록 파일에 `<!-- LOCAL_VERIFY: PASS | FAIL | N/A -->`로 남긴다.
4. **외부 체크 확인** — `gh pr checks {번호}`. 외부 서비스가 붙은 경우에만 체크가 나온다. 이름에 `vercel`이 들어간 체크의 실패는 **기록만 하고 판정에서 제외**한다(docs/harness/RULES.md 6절). 그 외 체크 실패는 차단 이슈다. 체크가 없으면 "없음"으로 기록한다.
5. **판정**
   - **FAIL:** 차단 이슈가 1건 이상(로컬 검증 실패 포함). 차단 기준은 아래 표.
   - **PASS:** 차단 이슈 0건이고 로컬 검증이 PASS 또는 N/A. 권고 사항은 머지를 막지 않는다.
6. **기록** — `docs/review-log/PR-{번호}.md`에 회차를 추가한다. 형식은 `docs/review-log/README.md`를 따르고, 회차마다 아래 세 줄을 반드시 넣는다.
   ```
   <!-- REVIEWED_SHA: {headRefOid 전체} -->
   <!-- LOCAL_VERIFY: PASS -->
   <!-- REVIEW_STATUS: PASS -->
   ```
   이전 회차는 지우거나 고치지 않는다(사후 확인용).
7. **기록 커밋** — 리뷰 기록은 PR 브랜치에 커밋해 함께 머지되게 한다. 문서만 바뀌므로 검증 없이 커밋된다.
   ```bash
   git add docs/review-log/PR-{번호}.md
   git commit -m "docs(리뷰 기록) : PR #{번호} {회차}차 리뷰 {PASS|FAIL}"
   git push
   ```
8. **보고** — 판정, 로컬 검증 결과, 차단 이슈 목록, 다음 행동(PASS → 머지 가능 / FAIL → 구현 단계로 복귀)을 보고한다.

## 차단 기준 (FAIL 사유)

| 분류 | 예 |
|------|----|
| 정확성 | 런타임 오류, 잘못된 query key 무효화, zod 파싱 누락으로 타입과 실제 응답 불일치 |
| 규칙 위반 | `fe-conventions` 1~7절 위반: 서버 상태를 Zustand에 복사, 하드코딩 색상, 컴포넌트에서 fetch 직접 호출 |
| 서비스 안전 | 반납자 노출, 미성년 연락처 노출, 블랙리스트성 UI, AI 정책 기본값 변경 |
| 보안 | 비밀값 하드코딩, 클라이언트에 비공개 env 노출, `dangerouslySetInnerHTML` 미검증 사용 |
| 범위 | 현재 단계(ARCHITECTURE.md) 밖의 기능 추가 |
| 테스트 | 새 로직에 테스트 없음, 테스트 삭제·skip으로 통과 |
| 검증 | 로컬 검증(`npm ci`·`tsc`·`test`·`build`) 실패, lockfile 누락, Vercel 외 외부 체크 실패 |
| 하네스 약화 | `.claude/hooks`·`.claude/settings.json`·`.claude/skills` 변경이 규칙을 느슨하게 하거나 우회 경로를 만듦(검증 단계 삭제, 예외 확대). 이런 파일이 바뀐 PR은 우회 시나리오를 실제로 재현해 본다 |

**차단하지 않는 것:** 취향 차이, 이름 제안, 사소한 리팩터링 제안, Vercel 배포 체크 실패·미리보기 URL 오류.

## 재리뷰

같은 PR을 다시 리뷰하면 새 회차를 추가하고 `REVIEWED_SHA`를 새 head로 갱신한다. 리뷰 이후 `docs/review-log/` 밖의 파일이 바뀌면 머지 Hook이 재리뷰를 요구한다.

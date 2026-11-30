---
name: pr-merge
description: 커밋이 끝난 기능 브랜치를 push하고 develop 대상 PR을 만든 뒤 /review로 리뷰한다. 오류가 있으면 구현 단계로 돌아가 고치고 다시 리뷰하는 루프를 돌며, 오류가 없을 때만 develop에 머지한다. "/pr-merge", PR 올려줘, 머지해줘, 리뷰 반영 후 다시 머지 요청에 사용한다. main/master로의 머지는 Hook이 막는다.
---

# /pr-merge — PR, 리뷰 루프, develop 머지

```
push → PR(base develop) → /review ─ PASS ─→ gh pr merge → develop 동기화 → 단계 점검
                              └─ FAIL ─→ 구현 단계로 복귀 → /commit → push → /review (최대 3회)
```

## 절차

1. **사전 확인** — 현재 브랜치가 `feature/p{n}-*` 또는 정비 브랜치(`chore/harness-*`, `docs/*`)이고 커밋되지 않은 변경이 없는지(`git status`) 확인한다. 커밋 전이면 `/commit`부터 한다.
2. **push** — `git push -u origin HEAD`. 원격이 없으면 멈추고 사용자에게 원격 저장소 연결을 요청한다.
3. **PR 생성** — 이미 있으면 건너뛴다. base는 반드시 develop(Hook이 확인):
   ```bash
   gh pr create --base develop --title "feat(기능) : 내용" --body "<본문>"
   ```
   본문은 `.github/pull_request_template.md` 형식을 채운다: 단계(P{n}), 구현 내용, ARCHITECTURE.md 완료 조건 체크리스트, 검증 결과, 화면 변경 시 스냅샷 경로. `--body-file`로 템플릿을 채운 임시 파일을 넘기면 줄바꿈이 깨지지 않는다.
   이 저장소는 GitHub Actions를 쓰지 않는다. PR 단계의 검증(`npm ci`·`tsc`·`test`·`build`)은 `/review`가 PR head에서 직접 실행한다.
4. **리뷰** — `/review {PR 번호}` 스킬을 실행한다.
5. **FAIL이면 이전 단계로 복귀** — 머지를 시도하지 않는다.
   - 차단 이슈를 구현 담당(`fe-implementer` 또는 `ui-builder`)에게 넘겨 수정한다.
   - `/commit`으로 다시 검증·커밋 → `git push` → 4번으로.
   - 리뷰 루프가 **3회** FAIL이면 멈추고 사용자에게 남은 이슈와 선택지(범위 축소, 설계 변경, 이슈 보류)를 보고한다. 같은 이슈를 고치지 못한 채 반복하면 비용만 쓰기 때문이다.
   - Vercel 배포 체크 실패만 남았다면 FAIL 사유가 아니다(리뷰 기록에 제외 사실이 남는다).
6. **머지** — 리뷰(로컬 검증 포함)가 PASS일 때:
   ```bash
   gh pr merge {번호} --squash --delete-branch
   ```
   Hook이 base(develop), 최신 리뷰 PASS, 리뷰 이후 코드 변경 여부, 정비 PR의 변경 범위, (외부 서비스가 붙어 있다면) Vercel 외 체크 실패를 다시 확인한다. 막히면 메시지대로 이전 단계로 돌아간다.
7. **동기화** — `git checkout develop && git pull --ff-only`.
8. **단계 점검** — 정비 브랜치 PR이었다면 단계와 무관하므로 건너뛰고 보고로 끝낸다. 기능 PR이면 이번 단계(ARCHITECTURE.md)의 기능이 모두 머지됐는지 확인한다.
   - 남은 기능이 있으면: 다음 기능을 `/commit` 절차로 시작한다(같은 단계 안에서는 새 승인 불필요).
   - 모두 끝났으면: `node .claude/hooks/phase.mjs complete` 실행 → 결과를 사용자에게 보고하고 **멈춘다**. 다음 단계는 사용자가 `#승인`을 입력해야 시작된다.

## 하지 않는 것

- main/master 대상 PR·머지, 로컬 `git merge`로 develop에 합치기
- 리뷰 없이 머지, `--admin` 등 보호 규칙 우회 옵션 사용
- 리뷰 FAIL 상태에서 기록을 고쳐 PASS로 바꾸기 — 재리뷰로만 판정을 바꾼다

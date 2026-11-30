# PR #1 — chore(하네스 정비) : 정비 브랜치 규칙, CI 검증, PR 템플릿 추가

- 브랜치: chore/harness-ci-maintenance → develop
- Phase: 해당 없음 (하네스 정비 PR, 현재 단계 P0 pending)

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: dce7b8d20e5b1c655e60f63fdcaef80b4ef1f22f -->
<!-- REVIEW_STATUS: FAIL -->

### 차단 이슈 (FAIL 사유)

| # | 파일:줄 | 분류 | 내용 | 수정 방향 |
|---|---------|------|------|-----------|
| 1 | `.claude/hooks/guard-bash.mjs:102-110` | 규칙 우회 | 정비 브랜치의 코드 커밋 차단이 스테이징 영역만 본다. `git commit -m "…" src/app.ts`, `-i`, `--only` 경로 커밋이 통과해 승인 대기 중 코드 커밋이 가능하다 (리뷰어가 임시 저장소에서 재현). 정비 브랜치로 로컬 merge·cherry-pick으로 코드를 들여오는 것도 막히지 않는다 | 커밋 명령의 경로 인자·`-i`·`-o`·`--pathspec-from-file` 차단(모든 브랜치), `gh pr merge`에서 정비 브랜치 PR의 변경 파일이 모두 하네스 경로인지 확인 |
| 2 | `CLAUDE.md:93` | 정확성 | 변경 이력에 GitHub 브랜치 보호·기본 브랜치 develop 설정이 적혀 있으나 실제로는 미설정 (main·develop 보호 404, default_branch main). 또 `git push origin HEAD:refs/heads/main`, `+main`이 push 정규식에 걸리지 않는다 | GitHub 설정을 실제로 적용하거나 기록을 고친다. push 정규식 보강 |
| 3 | CI `verify (tsc, test, build)` | CI | 작업 미시작: "The job was not started because your account is locked due to a billing issue." 코드 결함은 아니지만 Vercel 외 체크 실패라 규칙상 차단 | 사용자가 GitHub 결제 문제 해결 후 재실행 (재시도로 해결 불가) |

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `guard-bash.mjs:86` | `bootstrap = !hasCommits()`는 `git checkout --orphan` 뒤 다시 열린다 → `git rev-list --all` 기준으로 바꾸고 orphan 차단 |
| 2 | `guard-bash.mjs:57` | `checkout -qb`, `-B`, `git branch <이름>`이 브랜치 생성 검사에 안 걸린다 |
| 3 | `lib.mjs:55` | `_workspace` 접두어에 `/`가 없어 `_workspaceX/`도 하네스 경로로 처리된다 |
| 4 | `lib.mjs:54`, `guard-edit.mjs` | `.github/` 편집 예외 — review 스킬에 CI 워크플로 변경 확인 항목 추가 권장 |
| 5 | `guard-bash.mjs:107-112` | 기능 브랜치에서도 `.claude/`·`.github/`만 바뀐 커밋이 검증 없이 통과 → 기능 브랜치는 `docs/`만 생략 |
| 6 | `guard-edit.mjs` | 정비 브랜치에서는 단계와 무관하게 코드 편집을 막아 빨리 실패시키기 |
| 7 | `commit/SKILL.md:13, 20` | 조건 표·절차 1이 정비 브랜치 예외와 어긋남 |
| 8 | `ci.yml:31-36` | P0 이후 package.json이 사라지면 조용히 통과 → `src/`가 있는데 package.json이 없으면 실패 |
| 9 | `ci.yml:42, 46` | `npm ci`·캐시는 lockfile 필요 → P0 계획에 lockfile 커밋 명시 |
| 10 | `ci.yml:41` | Node 버전 하드코딩 → `.nvmrc` + `node-version-file` |
| 11 | `ci.yml:25, 38` | 액션 SHA 고정, `persist-credentials: false` |
| 12 | `.gitattributes` | pdf·zip·폰트 등 바이너리 확장자 추가 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음
- 단계 범위 규칙: 앱 코드가 없는 하네스 정비 PR이라 적용하지 않음

## 리뷰 2 — 2026-11-30

<!-- REVIEWED_SHA: 69941b6d94f22c0edb51e529ff7bfda4ac840582 -->
<!-- REVIEW_STATUS: FAIL -->

### 이전 차단 이슈 해결 여부

| # | 상태 | 근거 |
|---|------|------|
| 1 경로 지정 커밋 | 일부 해결 | 보고된 6가지 형태는 차단. 약어 옵션·xargs 우회 잔존 (아래 2) |
| 2 GitHub 설정·push 정규식 | 해결 | `gh api`로 확인: 기본 브랜치 develop, main·develop 보호(PR 필수, enforce_admins, 강제 push·삭제 금지), develop 필수 체크 `verify (tsc, test, build)`. `HEAD:refs/heads/main`·`+main`·`--all` 등 차단 |
| 3 CI 결제 잠금 | 미해결 | 69941b6에서도 "account is locked due to a billing issue" |

### 차단 이슈 (FAIL 사유)

| # | 파일:줄 | 분류 | 내용 | 수정 방향 |
|---|---------|------|------|-----------|
| 1 | `guard-bash.mjs:59-67, 126-129` | 하네스 약화(퇴행) | 토큰 기반 `parseGit`이 정확히 `git` 토큰만 인식해 `bash -c '…'`, `powershell -Command "…"`, `(git …)`, `$(git …)`, `eval`, `cmd /c`, 백틱, `xargs git`으로 감싼 git 명령의 규칙 1~5절을 모두 건너뜀. 1차 버전은 차단했음. pending 상태 정비 브랜치에서 `bash -c 'git commit … src/app.ts'`로 코드 커밋 실증 | 해석하지 못한 git 명령은 차단(fail-closed), `git.exe` 인식 |
| 2 | `guard-bash.mjs:105` | 규칙 우회 | git 긴 옵션 약어(`--pathspec-from=…`)와 xargs가 경로 지정 커밋 검사를 우회 | commit 옵션 허용 목록 방식 |
| 3 | CI | CI | 결제 잠금으로 미실행 (리뷰 1과 동일) | 사용자 결제 해결 |

### 권고

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `guard-bash.mjs:74-81` | `checkout -bNAME`, `switch -cNAME`, `switch --create=NAME` 붙여 쓰기 형태와 `git update-ref refs/heads/…` 미검사 |
| 2 | `guard-bash.mjs:214-219` | `refs/heads/*:refs/heads/*`, 맨 `:` refspec push 통과 (원격 보호가 막음) |
| 3 | `guard-bash.mjs:213,218` | develop 대상 `--force-with-lease` 미차단 |
| 4 | `guard-bash.mjs:64,157` | `git -C <다른 작업 트리>`·`worktree add <dir> develop`으로 보호 브랜치 커밋 가능 |
| 5 | `guard-bash.mjs:61` | `git -c alias.ci=commit ci`, 설정된 alias로 검사 우회 |
| 6 | `guard-bash.mjs:253` | `gh pr merge <URL|브랜치>` 시 다른 PR을 검사, `gh api …/pulls/N/merge -X PUT`으로 머지 Hook 우회 |
| 7 | `ci.yml:25,49` | 액션 SHA 고정 미반영 |

### 제외한 항목

- CI 결제 잠금: 차단 이슈 3으로 기록 (Vercel 아님)
- 단계 범위 규칙: 하네스 정비 PR이라 적용하지 않음

## 리뷰 3 — 2026-11-30

<!-- REVIEWED_SHA: 6bd51f38bacc7b4f588b30bbc5d12833ce32d08e -->
<!-- REVIEW_STATUS: FAIL -->

> 코드 차단 이슈 0건. FAIL 사유는 CI 결제 잠금 하나뿐이다. 결제 문제가 해결되어 CI가 통과하면 재리뷰(4회차)로 PASS를 기록하고 머지한다.

### 이전 차단 이슈 해결 여부

| # | 상태 | 근거 |
|---|------|------|
| 2-1 감싼 git 명령 퇴행 | 해결 | `bash -c`, `sh -c`, `pwsh -c`, `powershell -Command`, `cmd /c`, `eval`, `Invoke-Expression`, 괄호, `$(…)`, 백틱, `xargs git`, `git.exe`, `-c alias` 모두 차단 (리뷰어 재현) |
| 2-2 commit 옵션 약어·xargs | 해결 | 허용 목록 방식으로 `--pathspec-from=`, `-i`, `--only`, 붙여 쓰기 차단 |
| 2-3 CI 결제 잠금 | 미해결 | run 46378380052 (6bd51f3): "account is locked due to a billing issue" |
| 2차 권고 1·2·3·7 | 해결 | 붙여 쓰기 브랜치 생성, update-ref, 와일드카드·matching refspec, force-with-lease, 액션 SHA 고정 (v4 태그 커밋과 일치 확인) |
| 2차 권고 4·5·6 | 일부 | `-C`·worktree·`-c alias`·설정 alias·`gh api` REST 머지 차단. 잔여는 아래 권고 |

### 차단 이슈 (FAIL 사유)

| # | 파일:줄 | 분류 | 내용 | 수정 방향 |
|---|---------|------|------|-----------|
| 1 | CI `verify (tsc, test, build)` | CI | 결제 잠금으로 작업 미시작. 코드 결함 아님 | 사용자 GitHub 결제 해결 → CI 재실행 |

### 권고 (머지는 막지 않음 — 리뷰어 재현 기반, 다음 정비 PR 후보)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `guard-bash.mjs:153, 159-161` | **과잉 차단(사용성):** fail-closed 정규식이 git이 아닌 명령의 인자 텍스트까지 본다 — `grep "git commit"`, `gh pr create --title "… git push …"`, `--body`에 git 문구 등이 막힘. 래퍼 명령 위치·`$(`·백틱·`(` 안의 git으로 좁히고 따옴표 안 문자열은 제외. `git commit --amend --no-edit`은 허용 목록에 있으나 `-m` 필수에 막힘 → 정리 |
| 2 | `guard-bash.mjs:86, 307, 315` | **우선순위 높음(기존 문제):** `gh pr -R <repo> merge 1`처럼 플래그를 하위 명령 앞에 두면 머지 게이트 전체 우회. main 보호는 승인 0건·필수 체크 없음이라 원격도 못 막음 → `pr` 다음 첫 비플래그 토큰으로 하위 명령 판별, main 필수 체크 추가 검토 |
| 3 | `guard-bash.mjs:172-176` | `--config-env=alias.*`, `GIT_CONFIG_*` 환경 변수로 만든 alias 통과 → `KNOWN_SUBS`에 없는 하위 명령은 무조건 차단 |
| 4 | `guard-bash.mjs:35, 53` | 작은따옴표 안 `\'`를 이스케이프로 처리해 bash와 해석이 어긋남 → 작은따옴표 안에서는 백슬래시 무시 |
| 5 | 텍스트 검사 한계 | `X=git && $X commit`, `g\it`, 따옴표 없는 변수 단어 분리, `rebase --exec`, `core.pager`, `GIT_DIR=`, `cd <다른 clone>` — 첫 토큰 `$`·백슬래시, `GIT_DIR`/`GIT_WORK_TREE`/`GIT_INDEX_FILE`/`GIT_CONFIG_*` 할당 차단 등 최소 보강 |
| 6 | `guard-bash.mjs:289, 148` | develop 비강제 push(`HEAD:refs/heads/develop`)는 원격 보호가 최종 방어선 → Hook에서도 차단 권장. `gh api graphql` 머지, 변수 PR 번호, `gh` alias 통과 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음
- 단계 범위 규칙: 하네스 정비 PR이라 적용하지 않음

## 리뷰 4 — 2026-11-30

<!-- REVIEWED_SHA: 1673a90ccc67091335c34536503973c5c05bda15 -->
<!-- LOCAL_VERIFY: N/A -->
<!-- REVIEW_STATUS: PASS -->

> 사용자 결정으로 GitHub Actions를 쓰지 않게 되어 `ci.yml`을 삭제하고, PR 검증을 `/review`의 로컬 검증으로 옮겼다. 3차의 유일한 FAIL 사유(CI 결제 잠금)가 해소되었다.

### 로컬 검증

| 명령 | 결과 |
|------|------|
| npm ci / tsc / test / build | 해당 없음 — `package.json` 없음 (P0 이전, 하네스·문서만 바뀐 PR) |

### 이전 차단 이슈 해결 여부

| 회차-# | 상태 | 근거 |
|--------|------|------|
| 3-1 CI 결제 잠금 | 해소 (사용자 결정) | `ci.yml` 삭제, develop 필수 체크 해제, 저장소 Actions 비활성화 — 리뷰어가 `gh api`로 확인. 검증은 `/review` 로컬 검증 + 커밋 단계 `verify.mjs` |
| 1-1, 1-2, 2-1, 2-2 | 해결 유지 | 3차 이후 Hook 변경 없음 (`git diff 6bd51f3..HEAD -- .claude/hooks` 0바이트) |

### 확인 사항

- GitHub 설정: develop·main 필수 체크 없음, PR 필수(승인 0), enforce_admins, 강제 push·삭제 금지 유지, 기본 브랜치 develop, Actions 비활성
- 체크가 없을 때 머지 Hook은 `gh pr checks` 실패(null)를 건너뛰어 오동작하지 않음
- 검증 책임 이전이 스킬·에이전트·문서 간에 일치함 → 하네스 약화 아님

### 차단 이슈

없음

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | PR #1 제목·본문 | 아직 "CI 검증 추가"로 남아 squash 커밋 제목이 됨 → 머지 전 `gh pr edit`로 수정 (head 불변, 재리뷰 불필요) |
| 2 | `review/SKILL.md:19` | PR head 체크아웃을 보장하는 명령 없음 → `gh pr checkout {번호}`와 `git rev-parse HEAD` = `headRefOid` 확인 추가 |
| 3 | `review/SKILL.md:19-28` | 로컬 검증은 develop과 합친 결과가 아님 → `git merge-base --is-ancestor origin/develop HEAD` 실패 시 rebase 요구 |
| 4 | `guard-bash.mjs:337-340` | 머지 Hook이 `LOCAL_VERIFY`를 읽지 않음 → 마지막 회차 `LOCAL_VERIFY`가 PASS(`package.json` 없을 때만 N/A)인지 확인 |
| 5 | `review/SKILL.md:59` | 하네스 약화 대상에서 `.github/` 전체가 빠짐 → `.github/`와 저장소 설정 변경을 대상에 유지 |
| 6 | `guard-bash.mjs:14, 314, 365-366`, `.gitattributes:1` | "CI" 문구를 "외부 체크"로 정리 |

권고 2~6과 3차 권고 1~6은 다음 정비 PR 후보로 둔다.

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 자체가 없음)
- 단계 범위 규칙: 하네스 정비 PR이라 적용하지 않음 (변경 파일 모두 하네스 경로)
- `CLAUDE.md` 변경 이력의 과거 CI 언급: 이력 행이라 제외

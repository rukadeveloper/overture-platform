# 오버추어(Overture) 프로젝트 규칙 — 전체본

> `CLAUDE.md`는 200자 이내 요약만 둔다(사용자 결정, 2026-11-30). 아래 1~7절은 사용자가 작성한 원문(원래 제목: `# 오버추어(Overture) - 서브컬쳐 합작 모집 플랫폼`), 8절은 하네스 설정이다. 하네스를 바꾸면 변경 이력은 `CLAUDE.md`가 아니라 9절 표에 행으로 추가한다.

## 1. 프로젝트 개요

오버추어(Overture)는 서브컬쳐 합작 모집 플랫폼으로써, 합작 모집할 때, 팀원들의 잠수들을 방지하고 
올바른 최종 결과물을 도출해내기 위한 생긴 플랫폼이다. 방송인들의 경우, OBS를 연동한 방송 플랫폼도 제공한다.

## 2. 기술 스택(FE)

- Framework : Next.js

- Language : Typescript

- Caching & Data Fetching : TanStack React Query

- State Management : Zustand

- Type Checking : zod

- Style : TailwindCSS

- UI Component : Component Gallery (https://component.gallery), Shadcn UI

## 3. 명령어

- 개발 환경 실행 : npm run dev

- 빌드 실행 : npm run build

- 타입 체크 : npm run tsc

- 테스트 : npm run test

## 4. 코딩 컨벤션 (규칙)

- UI는 Component Gallery와 Shadcn UI를 혼용해서 사용할 것.

- 커밋 메시지는 한국어로 `feat(구현 기능) : 내용` 형식으로 작성할 것.

- API 키는 절대 하드코딩하지 말고, .env.local에 저장할 것.

- .env.local은 Git에 절대 등록하지 말 것 (Hooks로 추가한다.)

- 반드시 기능별로 Git Branch를 새로 파서 작업한다.

## 5. Skills

- /commit : 브랜치를 파고, 기능을 완성한 후 커밋하기까지의 과정이며, 반드시 테스트 및 검증 과정이 거쳐야 커밋된다. (안될 경우 Hooks가 막는다.)

- /pr-merge : 커밋이 성공했을 경우, PR을 등록하고, /review를 통해 리뷰를 확인하고, 오류가 없어야 머지한다. 리뷰에서 오류 발생시 루프하여 오류 수정

- /review : PR 기준 코드를 리뷰하여, docs/review-log에 PR 별로 저장한다.

- /ui-kit : UI를 구현하는 스킬이다.

## 6. Hooks

- 다음에 해당하는 Hooks를 구현하라.

- 브랜치를 파지 않고, main 혹은 master에서 작업하려고 하면 무조건 막는다.

- /pr-merge에서 develop이 아니라 main에 merge 하려고 하면 오류를 일으킨다.

- /review에서 리뷰 내 오류가 발생하면 반드시 merge 단계가 아니라 이전 단계로 밀어내야 하며, 이 때 vercel 배포 관련 오류는 무시한다.

- docs/architecture/ARCHITECTURE.md의 과정에 따라 끊어서 작업해야 하며, 물어보지 않고 바로 다음 작업으로 넘어가려고 하면 안된다.

## 7. Reference Indexing

- 아키텍처 참고 : docs/architecture/ARCHITECTURE.md

- 디자인 토큰 : docs/design/DESIGN.md

- UI 구성 : docs/ui-structure/UI.md (스냅샷을 html 형태로 보여준다.)

- 디자인 참고 사항 : docs/design-ref/REFERENCE.md (직접 서브 컬쳐 관련 홈페이지 등을 참고하는 MD이다.)

## 8. 하네스: 오버추어 FE 개발

**목표:** ARCHITECTURE.md의 단계를 하나씩 사용자 승인을 받아 설계 → 기능 브랜치 구현 → 검증 → 커밋 → PR 리뷰 → develop 머지까지 진행한다.

**호출 조건:** 오버추어 기능 구현·화면 개발·단계 진행·재작업 요청을 받으면 `overture-dev` 스킬을 사용한다. 커밋·PR·리뷰·UI만 단독 요청하면 `commit`, `pr-merge`, `review`, `ui-kit` 스킬을 쓴다. 단순 질문에는 직접 답해도 된다.

**단계 승인:** 사용자가 프롬프트에 `#승인`(대기 단계 시작), `#재작업`(직전 단계 다시 열기), `#단계`(현재 상태)를 입력한다.

## 9. 하네스 변경 이력

| 날짜 | 변경 내용 | 대상 | 사유 |
| --- | --- | --- | --- |
| 2026-11-30 | Harness v2로 처음 구성 (에이전트 5, 스킬 6, Hook 3종, 참조 문서 4) | 전체 | CLAUDE.md 5~7절 규칙 구현 |
| 2026-11-30 | 루트 `.gitignore` 추가, `.gitignore`를 브랜치 규칙 예외로 두고 `.env`·`.env.*` 무시 규칙 삭제를 차단 | `.gitignore`, `hooks/lib.mjs`, `hooks/guard-edit.mjs` | ".env.local은 Git 등록 금지 (Hooks로 추가)" 규칙 |
| 2026-11-30 | 저장소 첫 커밋과 원격 main 최초 push만 main 규칙의 예외로 허용 | `hooks/guard-bash.mjs` | 첫 push가 "src refspec main does not match any"로 실패, 초기화 경로 부재 |
| 2026-11-30 | 하네스·문서 정비 브랜치(`chore/harness-*`, `docs/*`) 추가: 단계 승인 없이 생성, 코드 파일 커밋 차단, 검증 생략 | `hooks/lib.mjs`, `hooks/guard-bash.mjs`, `commit`·`pr-merge`·`overture-dev` 스킬 | main 보호 이후 하네스·문서 수정을 올릴 경로가 없음 |
| 2026-11-30 | CI(`verify (tsc, test, build)`), PR 템플릿, `.gitattributes` 추가, GitHub main·develop 브랜치 보호(PR 필수, 관리자 포함, 강제 push·삭제 금지, develop은 CI 필수)와 기본 브랜치 develop 설정 | `.github/`, `.gitattributes`, GitHub 저장소 설정 | 머지 Hook과 `/review`가 확인할 CI 체크 부재, 로컬 Hook을 거치지 않는 경로 차단 |
| 2026-11-30 | PR #1 리뷰 반영: 경로 지정 커밋(`-i`, `--only`, pathspec)·orphan·브랜치 생성 변형·`HEAD:refs/heads/main`/`+main`/`--all` push·`--admin` 머지 차단, 정비 PR 머지 시 변경 파일 재확인, 첫 커밋 예외를 "저장소 전체 무커밋"으로 축소, 기능 브랜치 검증 생략은 `docs/`만 | `hooks/guard-bash.mjs`, `hooks/guard-edit.mjs`, `hooks/lib.mjs`, `commit`·`review` 스킬, `ci.yml` | 리뷰어가 재현한 하네스 우회 경로 |
| 2026-11-30 | PR #1 2차 리뷰 반영: 해석 못 한 git 변경 명령 차단(fail-closed: `bash -c`·`eval`·`$(…)`·괄호·xargs 등), commit 옵션 허용 목록(약어 우회 차단), 붙여 쓰기 브랜치 생성·`update-ref`·`worktree add`·`-C`·alias·와일드카드 refspec·`--force-with-lease`·`gh api` 머지 차단, CI 액션 SHA 고정 | `hooks/guard-bash.mjs`, `ci.yml` | 토큰 기반 재작성으로 생긴 퇴행과 남은 우회 경로 |
| 2026-11-30 | GitHub Actions 미사용으로 전환: `ci.yml` 삭제, develop 필수 체크 해제(PR 필수·강제 push·삭제 금지는 유지), PR 단계 검증을 `/review`의 로컬 검증(`npm ci`·`tsc`·`test`·`build`, `LOCAL_VERIFY` 기록)으로 대체 | `.github/`, `review`·`pr-merge`·`commit` 스킬, `code-reviewer`, `docs/review-log/README.md`, GitHub 저장소 설정 | 사용자 결정 (GitHub 계정 결제 잠금으로 Actions 실행 불가) |
| 2026-11-30 | 에이전트 정의 `model:` 줄의 인라인 주석을 본문(`> 모델: …`)으로 이동 | `.claude/agents/*.md` 5개 | fe-implementer 실행 시 주석까지 모델 이름으로 전달되어 `model_not_found`(404) |
| 2026-11-30 | `CLAUDE.md`를 200자 이내 요약으로 줄이고 전체 규칙·하네스 설정·변경 이력을 `docs/harness/RULES.md`로 이동 | `CLAUDE.md`, `docs/harness/RULES.md`, `hooks/guard-edit.mjs`·`hooks/lib.mjs` 안내 문구, `review` 스킬 | 사용자 요청 ("CLAUDE.md는 200자 이내로 작성") |

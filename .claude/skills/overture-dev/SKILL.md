---
name: overture-dev
description: 오버추어 프런트엔드 개발 하네스의 오케스트레이터. ARCHITECTURE.md의 단계(P0~)를 하나씩 승인받아 설계 → 기능 브랜치 구현 → QA → /commit → /pr-merge(/review 루프) → 단계 완료 보고까지 에이전트 팀으로 진행한다. "구현 시작", "다음 단계 진행", "P3 해줘", 기능 개발, 화면 구현, 이번 단계 다시, 재실행, 수정, 보완, 리뷰 반영, 이전 결과를 바탕으로 개선 등 오버추어 코드 작업 요청에 사용한다. 기획 문서(PRD·PPT) 작성, 단순 질문, 커밋·리뷰만 단독 요청한 경우에는 해당 스킬(commit, review, pr-merge)이나 직접 답변을 쓴다.
---

# overture-dev — 단계별 개발 오케스트레이터

메인 세션이 리더다. 리더는 단계 게이트를 지키고, 작업을 배분하고, 결과를 모아 사용자에게 보고한다. 코드는 직접 쓰기보다 에이전트에 맡긴다.

## 팀

| 에이전트 (`.claude/agents/`) | 역할 | 모델 | 실행 방식 |
|------------------------------|------|------|-----------|
| `fe-architect` | 단계 범위를 기능 단위 작업 계획으로 분해 | opus | 서브에이전트 (단발) |
| `fe-implementer` | 도메인 로직·훅·스키마·라우트 구현 | opus | 지속형 (`impl`) |
| `ui-builder` | ui-kit 스킬로 화면·kit 컴포넌트 구현 | opus | 지속형 (`ui`) |
| `qa-verifier` | 모듈 완성마다 검증·경계면 대조 | sonnet | 지속형 (`qa`) |
| `code-reviewer` | PR 리뷰 (review 스킬이 호출) | opus | 서브에이전트 (단발) |

## 0단계: 상황 판단 (매번 먼저)

1. `node .claude/hooks/phase.mjs status`로 단계와 상태를 확인한다.
2. **pending** → 작업하지 않는다. 이번 단계의 범위(ARCHITECTURE.md)와 예상 기능 목록을 요약하고 "진행하려면 `#승인`을 입력해 주세요"라고 묻고 끝낸다.
3. **in_progress** → `_workspace/`를 확인한다.
   - `_workspace/p{n}_architect_plan.md`가 없으면: 1단계부터 처음 실행.
   - 계획이 있고 사용자가 일부 수정·보완을 요청했으면: 해당 기능만 2단계부터 다시 실행.
   - 계획이 있고 범위 자체를 바꾸라는 요청이면: 기존 `_workspace/`를 `_workspace_{YYYYMMDD-HHmm}/`로 옮기고 1단계부터.
   - 열린 PR이 있으면(`gh pr list --base develop --author @me`): 그 PR의 `/pr-merge` 루프부터 이어서 한다.

## 1단계: 설계 — 서브에이전트

**실행 모드:** 서브에이전트 위임

`Agent(subagent_type: "fe-architect")`에 단계 번호, ARCHITECTURE.md 해당 절, 관련 PRD-A FR, 이전 단계 계획 파일 경로를 넘긴다. 결과는 `_workspace/p{n}_architect_plan.md`:
- 기능 목록(기능마다 브랜치명 `feature/p{n}-{slug}`, 담당 impl/ui, 완료 조건, 테스트 항목)
- 기능 간 의존 순서
- API 계약 가정(zod 스키마 초안, MSW 응답 예시)
- 결정 필요 항목

결정 필요 항목이 있으면 구현 전에 사용자에게 묻는다.

## 2단계: 기능 구현 — 지속형 에이전트

**실행 모드:** 지속형 에이전트 협업 (생성·검증 쌍)

계획의 기능을 의존 순서대로 **하나씩** 처리한다(기능 하나 = 브랜치 하나 = PR 하나).

1. 리더가 `/commit` 스킬 2번 절차로 기능 브랜치를 만든다.
2. 필요한 에이전트만 이름을 붙여 실행한다(이미 실행 중이면 `SendMessage`로 다음 기능을 지시).
   - `Agent(name: "impl", subagent_type: "fe-implementer", prompt: 기능 정의 + 계획 경로)`
   - 화면이 있는 기능: `Agent(name: "ui", subagent_type: "ui-builder", ...)`
   - `Agent(name: "qa", subagent_type: "qa-verifier", ...)`
3. 기능의 작업을 만들고 의존 관계를 건다: 스키마·훅(impl) → 화면(ui) → 검증(qa). `TaskCreate`가 있으면 공유 작업 목록을 쓰고, 없으면 `_workspace/p{n}_tasks.md`에 체크리스트(작업, 담당, 의존, 상태)로 만든다.
4. impl·ui는 모듈 하나를 마칠 때마다 `qa`에게 `SendMessage`로 검증을 요청한다. qa는 즉시 검증하고 결과를 `_workspace/p{n}_qa_{feature}.md`에 남긴 뒤 작성자에게 직접 피드백한다. 전체가 끝난 뒤 한 번에 검사하지 않는다.
5. qa가 "기능 통과"를 보고하면 3단계로.

## 3단계: 커밋·PR·리뷰·머지

**실행 모드:** 리더가 스킬 실행 (리뷰는 서브에이전트)

1. `/commit` 스킬 4~7번(스테이징 → `verify.mjs` → 커밋).
2. `/pr-merge` 스킬 전체. FAIL이면 차단 이슈를 `SendMessage`로 impl 또는 ui에 넘기고 2-4로 돌아간다(최대 3회).
3. 머지되면 계획의 다음 기능으로 → 2단계.

## 4단계: 단계 완료와 멈춤

1. 계획의 모든 기능이 develop에 머지됐는지 확인한다.
2. `docs/ui-structure/UI.md` 상태 열이 갱신됐는지 확인한다.
3. `node .claude/hooks/phase.mjs complete`
4. 사용자에게 보고하고 **멈춘다**: 머지된 PR 목록, 남은 결정 항목, 다음 단계 범위 요약, "다음 단계를 진행하려면 `#승인`".
5. 지속형 에이전트는 단계가 끝나면 더 지시하지 않는다(다음 단계에서 새로 실행해 맥락을 깨끗하게 시작).

## 데이터 전달

| 경로 | 쓰는 쪽 | 읽는 쪽 |
|------|---------|---------|
| `_workspace/p{n}_architect_plan.md` | fe-architect | 리더, impl, ui, qa |
| `_workspace/p{n}_ui_{feature}.md` (패턴 조사 메모) | ui | qa, code-reviewer |
| `_workspace/p{n}_qa_{feature}.md` | qa | 리더, impl, ui |
| `docs/review-log/PR-{번호}.md` | review 스킬 | 리더, 머지 Hook |
| `SendMessage` | impl·ui ↔ qa, 리더 → 전원 | |
| `TaskCreate`/`TaskUpdate` 또는 `_workspace/p{n}_tasks.md` | 리더(생성), 각자(완료 표시) | 전원 |

`_workspace/`는 Git에 올리지 않는다(P0에서 `.gitignore`에 추가). 사후 확인을 위해 지우지 않는다.

## 오류 처리

- **Hook에 막힘:** 메시지가 지시하는 이전 단계로 돌아간다. Hook을 고치거나 우회 명령을 찾지 않는다. Hook 자체가 잘못됐다고 판단되면 멈추고 사용자에게 보고한다.
- **검증 실패:** qa 보고를 작성자에게 넘겨 수정. 같은 원인으로 3회 실패하면 멈추고 사용자에게 보고.
- **에이전트 무응답:** `SendMessage`로 상태를 묻고 다시 지시한다. 그래도 안 되면 같은 유형을 새 이름(`impl-2`)으로 실행하고 계획·qa 기록 경로를 넘긴다.
- **재시도해도 같은 실패**(사용량 한도, gh 인증 만료, 권한 거부, 원격 저장소 없음): 재시도하지 않는다. 어디까지 진행됐는지 파일로 확인해 `_workspace/p{n}_blocked.md`에 적고 사용자에게 보고한다. 사용량 한도면 풀리는 시각도 알린다.
- **범위 밖 요구 발견:** 구현하지 않는다. ARCHITECTURE.md 「변경 요청」 표에 적고 사용자에게 묻는다.
- **하네스·문서 수정이 필요할 때:** 기능 브랜치에 섞지 않는다. `chore/harness-*` 또는 `docs/*` 정비 브랜치를 develop에서 따로 만들어 PR로 올린다(`commit` 스킬 「하네스·문서 정비 브랜치」).
- 멈춘 에이전트의 빈 곳을 리더가 메울 때는 직접 확인한 사실만 반영하고, 에이전트의 판단을 추측해 채우지 않는다.

## 테스트 시나리오

**정상 흐름 — P5 구간 배정 보드**
1. `#단계` → P5 pending. 리더가 범위를 요약하고 승인 요청.
2. 사용자 `#승인` → in_progress.
3. fe-architect가 기능 3개(파형 타임라인, 구간 편집, 배정 방식) 계획.
4. `feature/p5-waveform-timeline` 생성 → impl(스키마·훅) → ui(보드 화면) → qa 모듈별 검증 통과.
5. `/commit`(verify 통과) → `/pr-merge` → `/review` PASS → develop 머지. 나머지 2개 기능 반복.
6. `phase.mjs complete` → P6 pending. 리더가 보고하고 멈춤.

**오류 흐름 — 리뷰 FAIL**
1. `/review`가 "주최자 화면에 반납자 닉네임 노출"로 FAIL 기록.
2. `gh pr merge` 시도 시 Hook이 막음 → 리더가 차단 이슈를 impl에 전달.
3. impl 수정 + 반납자 비노출 테스트 추가 → qa 통과 → `/commit` → push → `/review` 2차 PASS → 머지.

**오류 흐름 — 승인 없이 진행 시도**
1. P5 완료 직후 리더가 P6 브랜치를 만들려 함 → Hook이 pending 메시지로 막음.
2. 리더는 P6 범위를 요약해 사용자에게 묻고 멈춤.

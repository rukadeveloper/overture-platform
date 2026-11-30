---
name: commit
description: 기능 브랜치를 만들고, 기능 구현을 마친 뒤 테스트·검증을 통과시켜 한국어 형식(feat(구현 기능) : 내용)으로 커밋한다. "/commit", 커밋해줘, 기능 저장, 작업 마무리 요청에 사용한다. 검증을 통과하지 못하면 Hook이 커밋을 막는다. PR 생성·머지는 pr-merge 스킬을 쓴다.
---

# /commit — 브랜치부터 검증된 커밋까지

Hook(`.claude/hooks/guard-bash.mjs`)이 아래 조건을 강제한다. 우회하지 말고 막히면 메시지의 지시대로 고친다.

| 조건 | 막는 것 |
|------|---------|
| 보호 브랜치 | main·master·develop에서 커밋 |
| 단계 승인 | 사용자 `#승인` 전의 단계에서 브랜치 생성·커밋 |
| 검증 기록 | `verify.mjs` 통과 기록이 지금 스테이징된 내용과 다를 때 |
| 메시지 형식 | `타입(기능) : 내용` 형식이 아닐 때 |
| 비밀값 | `.env` 파일 스테이징, `git commit -a` |

## 절차

1. **단계 확인** — `node .claude/hooks/phase.mjs status`. 상태가 `pending`이면 멈추고 사용자에게 진행 여부를 묻는다(사용자가 `#승인` 입력).
2. **브랜치** — 이미 이번 기능의 브랜치에 있으면 건너뛴다. 아니면:
   ```bash
   git checkout develop && git pull --ff-only
   git checkout -b feature/p{단계}-{기능-kebab}
   ```
   브랜치는 기능 단위로 하나씩 만든다. 여러 기능을 한 브랜치에 섞지 않는다.
3. **구현 확인** — 이번 기능의 완료 조건(ARCHITECTURE.md 해당 단계)을 다시 읽고 빠진 것이 없는지 확인한다.
4. **스테이징** — 커밋할 파일을 경로로 지정해 `git add`. `git add -A`는 무엇이 들어가는지 `git status`로 먼저 확인한 경우에만 쓴다.
5. **검증** — 반드시 스테이징 이후에 실행한다(검증 기록이 스테이징된 트리 기준이기 때문).
   ```bash
   node .claude/hooks/verify.mjs
   ```
   `npm run tsc` → `npm run test` → `npm run build`. 실패하면 원인을 고치고 4번부터 다시 한다. 테스트를 지우거나 `skip`해서 통과시키지 않는다.
6. **커밋** — 검증 직후, 다른 파일을 건드리지 말고 바로 커밋한다. 명령을 `&&`로 add와 묶지 않는다(Hook이 커밋 시점의 스테이징을 검사한다).
   ```bash
   git commit -m "feat(구간 배정 보드) : 구간 분할과 병합 추가"
   ```
   - 타입: `feat` 기능, `fix` 버그, `refactor`, `style`, `docs`, `test`, `chore`, `perf`, `build`, `ci`
   - 괄호 안: 구현한 기능 이름(한국어). 콜론 앞뒤 공백 한 칸씩.
   - 내용: 무엇을 했는지 한국어 한 줄. 마침표 없이.
   - 커밋 메시지 끝에 사용자가 정한 공동 작성자 표기가 있으면 따른다.
7. **보고** — 브랜치명, 커밋 해시, 검증 결과(각 단계 소요 시간)를 보고하고, 다음은 `/pr-merge`임을 알린다.

## 하네스·문서 정비 브랜치

코드가 아닌 변경(`.claude/`, `docs/`, `CLAUDE.md`, `.github/`, `.gitignore`, `.gitattributes`)은 단계 승인과 무관하게 정비 브랜치에서 커밋한다. 하네스 자체를 고치거나(`harness:evolve`), PRD·참조 문서를 갱신할 때 쓴다.

```bash
git checkout develop && git pull --ff-only
git checkout -b chore/harness-{내용}   # 하네스 설정·Hook·스킬·CI
git checkout -b docs/{내용}            # 기획·참조 문서
```

- Hook이 이 브랜치에서 코드 파일 커밋을 막는다. 코드가 섞이면 빼고 기능 브랜치로 옮긴다.
- 검증(`verify.mjs`) 없이 커밋된다. 대신 PR·`/review`·CI는 기능 브랜치와 똑같이 거친다.
- 커밋 타입은 `chore`, `docs`, `ci`를 쓴다. 예) `ci(검증 워크플로) : develop PR 검증 추가`

## 예외

- **저장소 첫 커밋:** 커밋이 하나도 없는 저장소에서는 main에 첫 커밋을 할 수 있다(메시지 형식은 검사). 원격에 main이 없을 때의 최초 push도 허용된다. 그 뒤로 main 커밋·push는 막힌다. (이 저장소는 2026-11-30에 이미 초기화됨)
- **코드가 없는 커밋**(위 정비 경로만 스테이징): 기능 브랜치에서도 검증 기록 없이 커밋할 수 있다. 리뷰 기록 커밋이 여기에 해당한다.
- **package.json이 아직 없을 때**(P0 도중): 검증이 실패하므로, P0에서는 스크립트(`tsc`, `test`, `build`)부터 만든 뒤 첫 기능 커밋을 한다.

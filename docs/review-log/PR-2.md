# PR #2 — fix(에이전트 정의) : model 줄 인라인 주석 제거로 모델 이름 오류 해결

- 브랜치: chore/harness-agent-model-fix → develop
- Phase: 해당 없음 (하네스 정비 PR, 현재 단계 P0 in_progress)

## 리뷰 1 — 2026-11-30

<!-- REVIEWED_SHA: 14c44b9957bb757bca4ea4b10d5e7c53d3723d2e -->
<!-- LOCAL_VERIFY: N/A -->
<!-- REVIEW_STATUS: PASS -->

### 로컬 검증

| 명령 | 결과 |
|------|------|
| npm ci / tsc / test / build | 해당 없음 — `package.json` 없음 |

### 확인 사항

- 5개 정의 모두 frontmatter 유효, `model:` 값이 단어 하나(opus 4, sonnet 1 — 기존 값과 동일)
- 파일별 변경은 `model:` 줄 교체와 `> 모델:` 줄 추가뿐, name·description·tools 불변
- 줄바꿈 LF, BOM 없음, UTF-8 정상
- 하네스 약화 없음 (도구·권한·모델 등급 불변)

### 차단 이슈

없음

### 권고 (머지는 막지 않음)

| # | 파일:줄 | 내용 |
|---|---------|------|
| 1 | `.claude/agents/*.md:10` | 본문 `> 모델:` 줄과 frontmatter 값이 따로 관리되어 어긋날 수 있음 → 한 곳으로 정리 검토 |

### 제외한 항목

- Vercel 배포 관련 오류: 없음 (체크 없음)
- 단계 범위 규칙: 정비 PR이라 적용하지 않음

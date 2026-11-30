# review-log — PR별 코드 리뷰 기록

`/review` 스킬이 PR마다 `PR-{번호}.md` 파일을 만들고, 리뷰를 다시 할 때마다 같은 파일 아래에 회차를 추가한다.

## 파일 형식

```markdown
# PR #{번호} — {PR 제목}

- 브랜치: {head} → {base}
- Phase: P{n}

## 리뷰 {회차} — {YYYY-MM-DD HH:mm}

<!-- REVIEWED_SHA: {리뷰한 head 커밋 SHA 전체} -->
<!-- LOCAL_VERIFY: PASS | FAIL | N/A -->
<!-- REVIEW_STATUS: PASS | FAIL -->

### 로컬 검증 (GitHub Actions 미사용 — 리뷰 때 PR head에서 직접 실행)
| 명령 | 결과 |
| npm ci / npm run tsc / npm run test / npm run build | ✓ / ✗ (오류 요약) / 해당 없음 |

### 차단 이슈 (FAIL 사유)
| # | 파일:줄 | 분류 | 내용 | 수정 방향 |

### 권고 (머지는 막지 않음)
| # | 파일:줄 | 내용 |

### 제외한 항목
- Vercel 배포 관련 오류: {있으면 요약} — 규칙에 따라 판정에서 제외
```

- **머지 Hook이 읽는 값:** 파일의 **마지막** `REVIEW_STATUS`와 `REVIEWED_SHA`.
- `FAIL`이면 `/pr-merge`는 머지하지 않고 구현 단계로 되돌아간다. 로컬 검증 실패도 `FAIL`이다.
- 리뷰 기록 커밋(`docs/review-log/`만 바뀐 커밋)은 리뷰 대상 변경으로 보지 않는다.

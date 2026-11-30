/**
 * 컷(구간) 상태 — DESIGN 1-2 표의 코드 쪽 단일 기준.
 * P5 보드 스키마는 `z.enum(CUT_STATUSES)`로 이 목록을 그대로 쓴다.
 * 라벨은 `cut-status.test.ts`가 DESIGN.md 1-2 표의 라벨 열과 대조한다(문서만 바꾸면 테스트가 실패한다).
 */
export const CUT_STATUSES = [
  "open",
  "assigned",
  "rough",
  "lineart",
  "color",
  "done",
  "approved",
  "empty",
  "alert",
] as const;

export type CutStatus = (typeof CUT_STATUSES)[number];

export const CUT_STATUS_LABEL: Record<CutStatus, string> = {
  open: "모집 중",
  assigned: "배정됨",
  rough: "러프",
  lineart: "선화",
  color: "채색",
  done: "완성",
  approved: "검수 완료",
  empty: "빈 구간",
  alert: "규격 확인",
};

/**
 * 상태별 채움 색 클래스. Tailwind가 CSS를 만들도록 완성된 클래스 문자열만 둔다(`"bg-cut-" + status` 금지).
 * 컷 색은 채움 전용이다 — 이 색 위에 글자를 올리지 않는다(DESIGN 1-1 색 사용 규칙).
 */
export const CUT_STATUS_BG: { readonly [S in CutStatus]: `bg-cut-${S}` } = {
  open: "bg-cut-open",
  assigned: "bg-cut-assigned",
  rough: "bg-cut-rough",
  lineart: "bg-cut-lineart",
  color: "bg-cut-color",
  done: "bg-cut-done",
  approved: "bg-cut-approved",
  empty: "bg-cut-empty",
  alert: "bg-cut-alert",
};

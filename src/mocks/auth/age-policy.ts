/*
 * 출생연도 판정 — 결정 2 A안(2026-12-01 사용자 결정, 법률 검토 필요 항목)의 규칙이 들어가는 유일한 곳.
 * 서버(지금은 MSW 핸들러) 쪽 기준 구현이다. FE 앱 코드는 나이를 계산하지 않는다(fe-conventions 7절).
 *
 * diff = 기준일의 연도 − 출생연도 (생일을 모르므로 경계 해는 보수적으로 판정)
 *   출생연도 < 1900 또는 > 기준 연도 → invalid (422 INVALID_BIRTH_YEAR)
 *   diff ≤ 14 → under_min_age (403 UNDER_MIN_AGE) — diff 14는 생일 전이면 만 13세
 *   15 ~ 19   → ok, 미성년          — diff 19는 생일 전이면 만 18세
 *   ≥ 20      → ok, 성인
 */

/** 가입 제한 기준(만 14세 미만 불가). diff가 이 값 이하면 가입 불가 */
export const MIN_SIGNUP_AGE = 14;
/** 미성년 기준(만 19세 미만). diff가 이 값 이하면 미성년 */
export const ADULT_AGE = 19;
export const MIN_BIRTH_YEAR = 1900;

export type BirthYearJudgement =
  | { result: "invalid" } // < 1900 또는 기준 연도보다 큼, 정수가 아님
  | { result: "under_min_age" }
  | { result: "ok"; isMinor: boolean };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-MM-DD"(실제 있는 날짜)의 연도. 아니면 RangeError */
function yearOf(today: string): number {
  const match = typeof today === "string" ? DATE_PATTERN.exec(today) : null;
  if (match) {
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      year >= 1000 &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return year;
    }
  }
  throw new RangeError(`judgeBirthYear: today는 "YYYY-MM-DD" 날짜여야 합니다: ${JSON.stringify(today)}`);
}

/** today는 "YYYY-MM-DD"(서울). 렌더에서 부르지 않는다 — 핸들러가 요청을 처리할 때 기준일을 넘긴다 */
export function judgeBirthYear(birthYear: number, today: string): BirthYearJudgement {
  const year = yearOf(today);
  if (!Number.isInteger(birthYear) || birthYear < MIN_BIRTH_YEAR || birthYear > year) {
    return { result: "invalid" };
  }
  const diff = year - birthYear;
  if (diff <= MIN_SIGNUP_AGE) return { result: "under_min_age" };
  return { result: "ok", isMinor: diff <= ADULT_AGE };
}

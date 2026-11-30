/**
 * D-day 계산 — 시간대와 무관한 "달력 날짜" 기준의 순수 함수 모음.
 *
 * 현재 시각을 스스로 읽지 않는다(ARCHITECTURE 「Next.js 설정 제약」 4항).
 * 기준일(`today`)은 호출자가 넘기고, 서울 날짜가 필요하면 호출자가 가진 Date를 `todayInSeoul`에 넘긴다.
 */

const MS_PER_DAY = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * "YYYY-MM-DD"를 UTC 자정 기준 epoch 일수로 바꾼다.
 * 형식이 다르거나 존재하지 않는 날짜(예: "2026-02-30", "2026-13-01")면 RangeError.
 * Date.UTC는 0~99년을 1900년대로 해석하므로 0000~0099년도 RangeError가 된다(왕복 검사에서 걸러짐).
 */
function toEpochDay(value: string, name: string): number {
  const match = typeof value === "string" ? DATE_PATTERN.exec(value) : null;
  if (!match) {
    throw new RangeError(`${name}은(는) "YYYY-MM-DD" 형식이어야 합니다: ${JSON.stringify(value)}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const parsed = new Date(ms);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`${name}이(가) 존재하지 않는 날짜입니다: ${value}`);
  }
  return ms / MS_PER_DAY;
}

/** 정수가 아닌 값(소수·NaN·Infinity)이면 RangeError. */
function assertWholeDays(days: number, fn: string): void {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError(`${fn}: 일수는 정수여야 합니다: ${String(days)}`);
  }
}

/** "YYYY-MM-DD" 두 날짜의 차이(일). due가 today보다 뒤면 양수 */
export function daysUntil(dueDate: string, today: string): number {
  return toEpochDay(dueDate, "dueDate") - toEpochDay(today, "today");
}

/** 0 → "D-DAY", 3 → "D-3", -2 → "D+2". 정수가 아니면 RangeError */
export function formatDday(days: number): string {
  assertWholeDays(days, "formatDday");
  if (days === 0) return "D-DAY";
  return days > 0 ? `D-${days}` : `D+${-days}`;
}

export type DdayTone = "calm" | "soon" | "urgent" | "past";

/**
 * 남은 일수의 톤. <0 past, 0~3 urgent(FR-15 위험 구간), 4~7 soon(/explore "마감 7일"), ≥8 calm.
 * 정수가 아니면 RangeError
 */
export function ddayTone(days: number): DdayTone {
  assertWholeDays(days, "ddayTone");
  if (days < 0) return "past";
  if (days <= 3) return "urgent";
  if (days <= 7) return "soon";
  return "calm";
}

const SEOUL_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * 주어진 시각의 서울 날짜 "YYYY-MM-DD". 호출자(클라이언트 훅 등)가 기준일을 만들 때 쓴다.
 * 인자로 받은 Date만 쓴다. 유효하지 않은 Date면 RangeError.
 * 로케일별 구분자 변화에 기대지 않도록 formatToParts로 조립한다.
 */
export function todayInSeoul(now: Date): string {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new RangeError("todayInSeoul: 유효한 Date가 필요합니다");
  }
  const parts = SEOUL_DATE_FORMAT.formatToParts(now);
  const pick = (type: "year" | "month" | "day") =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year").padStart(4, "0")}-${pick("month")}-${pick("day")}`;
}

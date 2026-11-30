import { daysUntil, ddayTone, formatDday, type DdayTone } from "@/lib/dday";
import { cn } from "@/lib/utils";

export type DdayBadgeProps = {
  /** 마감일 "YYYY-MM-DD" */
  dueDate: string;
  /** 기준일 "YYYY-MM-DD" — 필수. 호출자가 `todayInSeoul(now)` 등으로 넘긴다(이 컴포넌트는 현재 시각을 읽지 않는다) */
  today: string;
  /** 앞말. 예: "마감", "공개" */
  label?: string;
  className?: string;
};

/**
 * 톤별 점 색(정적 맵). 강조색은 채움 전용이라 점에만 쓰고 글자에는 쓰지 않는다(DESIGN 1-1).
 * urgent = 마감 0~3일(FR-15 위험 구간), soon = 4~7일(/explore "마감 7일"), calm = 8일 이상, past = 지남.
 */
export const DDAY_TONE_DOT: Record<DdayTone, string> = {
  urgent: "bg-accent-pink",
  soon: "bg-accent-amber",
  calm: "bg-accent-cyan",
  past: "bg-cut-empty",
};

/** 톤을 글자로도 전한다(스크린리더 전용). 색만으로 급함을 알리지 않는다. */
export const DDAY_TONE_LABEL: Record<DdayTone, string> = {
  urgent: "급함",
  soon: "곧",
  calm: "여유",
  past: "지남",
};

/** past 글자는 `text-muted-foreground`(DESIGN 1-3 대비 쌍: muted-foreground / surface). 나머지는 기본 글자색 */
const TONE_TEXT: Record<DdayTone, string> = {
  urgent: "text-foreground",
  soon: "text-foreground",
  calm: "text-foreground",
  past: "text-muted-foreground",
};

/**
 * D-day 배지 — "톤 점 + 마감 D-3" 형태. 서버 컴포넌트이고 현재 시각을 스스로 읽지 않는다
 * (ARCHITECTURE 「Next.js 설정 제약」 4항, 기준일은 `today`로 받는다).
 * dueDate·today는 검증된 "YYYY-MM-DD"여야 한다 — 아니면 RangeError(배지에서 잡지 않고 오류 경계로 보낸다).
 */
export function DdayBadge({ dueDate, today, label, className }: DdayBadgeProps) {
  const days = daysUntil(dueDate, today);
  const tone = ddayTone(days);
  const text = label?.trim() ? `${label.trim()} ${formatDday(days)}` : formatDday(days);

  return (
    <span
      data-tone={tone}
      className={cn(
        "inline-flex h-6 max-w-full shrink-0 items-center gap-1.5 rounded-pill border border-border bg-surface px-2.5 text-caption whitespace-nowrap tabular-nums",
        TONE_TEXT[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-pill", DDAY_TONE_DOT[tone])} />
      <time dateTime={dueDate}>{text}</time>
      <span className="sr-only">, {DDAY_TONE_LABEL[tone]}</span>
    </span>
  );
}

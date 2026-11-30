import { cn } from "@/lib/utils";
import { CUT_STATUS_BG, CUT_STATUS_LABEL, type CutStatus } from "./cut-status";

export type StatusBadgeSize = "sm" | "md";

export type StatusBadgeProps = {
  status: CutStatus;
  /** 기본 `CUT_STATUS_LABEL[status]`. 비었거나 공백뿐이면 기본 라벨을 쓴다(라벨 없는 배지를 만들지 않는다). 앞뒤 공백은 지운다. */
  label?: string;
  /** 기본 md */
  size?: StatusBadgeSize;
  className?: string;
};

const SIZE_CLASS: Record<StatusBadgeSize, { badge: string; dot: string }> = {
  sm: { badge: "h-5 gap-1 px-2", dot: "size-1.5" },
  md: { badge: "h-6 gap-1.5 px-2.5", dot: "size-2" },
};

/**
 * 컷 상태 배지 — "색 점 + 기본 글자색 라벨"(DESIGN 1-1 색 사용 규칙, 1-2 색약 대응).
 * 컷 색 위에 글자를 올리지 않고, 의미는 라벨 글자로 전한다(점은 aria-hidden 꾸밈).
 */
export function StatusBadge({ status, label, size = "md", className }: StatusBadgeProps) {
  const text = label?.trim() || CUT_STATUS_LABEL[status];
  const sizeClass = SIZE_CLASS[size];

  return (
    <span
      data-status={status}
      data-size={size}
      className={cn(
        "inline-flex max-w-full shrink-0 items-center rounded-pill border border-border bg-surface text-caption whitespace-nowrap text-foreground",
        sizeClass.badge,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("shrink-0 rounded-pill", sizeClass.dot, CUT_STATUS_BG[status])}
      />
      {text}
    </span>
  );
}

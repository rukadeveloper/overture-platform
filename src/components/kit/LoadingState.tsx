import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type LoadingStateProps = {
  /** 기본 "불러오는 중이에요" */
  label?: string;
  /** 스켈레톤 줄 수. 기본 3, 1~8로 자른다(소수는 버림, NaN은 기본값) */
  rows?: number;
  className?: string;
};

export const LOADING_DEFAULT_LABEL = "불러오는 중이에요";
const DEFAULT_ROWS = 3;
const MAX_ROWS = 8;

/** 줄마다 폭을 바꿔 글줄처럼 보이게 한다(정적 클래스 맵) */
const ROW_WIDTHS = ["w-full", "w-11/12", "w-4/5", "w-2/3"] as const;

function clampRows(rows: number): number {
  if (Number.isNaN(rows)) return DEFAULT_ROWS;
  return Math.min(MAX_ROWS, Math.max(1, Math.trunc(rows)));
}

/**
 * 로딩 상태 — 스켈레톤 줄 + 상태 문구. 서버 컴포넌트.
 * - `role="status"`(aria-live polite)로 문구를 알린다. 스켈레톤은 aria-hidden 꾸밈이다.
 * - 문구는 평소 sr-only이고, 동작 줄이기(prefers-reduced-motion) 설정에서는 화면에도 보인다.
 *   전역 규칙이 animate-pulse를 1ms로 줄여 멈춘 회색 줄만 남으므로, 글자로 "불러오는 중"을 알린다.
 * - 스켈레톤 색은 `bg-border`: shadcn 기본 `bg-muted`(= surface)는 카드(bg-surface) 위에서 보이지 않는다.
 */
export function LoadingState({ label, rows = DEFAULT_ROWS, className }: LoadingStateProps) {
  const text = label?.trim() || LOADING_DEFAULT_LABEL;
  const count = clampRows(rows);

  return (
    <div role="status" aria-live="polite" className={cn("flex w-full min-w-0 flex-col gap-3", className)}>
      <span className="sr-only text-caption text-muted-foreground motion-reduce:not-sr-only">{text}</span>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton
          key={i}
          aria-hidden="true"
          data-loading-row=""
          className={cn("h-4 rounded-sm bg-border", ROW_WIDTHS[i % ROW_WIDTHS.length])}
        />
      ))}
    </div>
  );
}

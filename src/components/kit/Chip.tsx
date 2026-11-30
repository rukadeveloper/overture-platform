import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ChipTone = "neutral" | "cyan" | "pink" | "amber";
export type ChipSize = "sm" | "md";

export type ChipProps = {
  children: ReactNode;
  /** 기본 neutral. 왼쪽 점의 색만 바뀐다(점은 aria-hidden). 글자는 항상 text-foreground */
  tone?: ChipTone;
  /** 기본 md */
  size?: ChipSize;
  className?: string;
};

/**
 * 톤별 점 색. 강조색은 채움 전용이라 점에만 쓰고 글자에는 쓰지 않는다(DESIGN 1-1 색 사용 규칙).
 * ToggleChip도 같은 맵을 쓴다.
 */
export const CHIP_TONE_DOT: Record<ChipTone, string> = {
  neutral: "bg-muted-foreground",
  cyan: "bg-accent-cyan",
  pink: "bg-accent-pink",
  amber: "bg-accent-amber",
};

/** 칩 공통 모양: rounded-sm(6px) · 테두리 · 기본 글자색. ToggleChip도 쓴다. */
export const CHIP_BASE =
  "inline-flex max-w-full shrink-0 items-center rounded-sm border border-border bg-surface whitespace-nowrap text-foreground";

const SIZE_CLASS: Record<ChipSize, string> = {
  sm: "h-6 gap-1.5 px-2 text-caption",
  md: "h-8 gap-2 px-3 text-caption",
};

/** 정적 칩 — 장르·역할 태그 표시용. 포커스되지 않고 역할(role)도 없다. */
export function Chip({ children, tone = "neutral", size = "md", className }: ChipProps) {
  return (
    <span data-tone={tone} data-size={size} className={cn(CHIP_BASE, SIZE_CLASS[size], className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-pill", CHIP_TONE_DOT[tone])} />
      {children}
    </span>
  );
}

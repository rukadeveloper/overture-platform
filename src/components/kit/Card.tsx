import type { ComponentProps } from "react";
import {
  Card as UiCard,
  CardDescription as UiCardDescription,
  CardTitle as UiCardTitle,
} from "@/components/ui/card";
import { FOCUS_WITHIN_RING } from "@/components/kit/focus-ring";
import { cn } from "@/lib/utils";

export type CardVariant = "surface" | "raised" | "outline";

export type CardProps = ComponentProps<typeof UiCard> & {
  /** 기본 surface */
  variant?: CardVariant;
  /** 호버 배경 변화 + 안쪽 요소가 키보드 포커스를 받으면 카드 둘레에 포커스 윤곽선 */
  interactive?: boolean;
};

/** shadcn 기본(`bg-card ring-1 ring-foreground/10 rounded-xl`) 위에 덮어쓴다. */
const VARIANT_CLASS: Record<CardVariant, string> = {
  surface: "bg-card",
  raised: "bg-popover shadow-card dark:shadow-none",
  outline: "border border-border bg-transparent ring-0",
};

/** 호버 배경은 변형마다 원래 배경과 다른 표면으로 바꾼다(raised는 이미 surface-raised라 surface로). */
const INTERACTIVE_CLASS: Record<CardVariant, string> = {
  surface: "hover:bg-surface-raised",
  raised: "hover:bg-surface",
  outline: "hover:bg-surface",
};

/**
 * 오버추어 카드. shadcn Card 래퍼. 반경 rounded-md(12px), data-variant.
 * interactive 카드는 제목 안 링크에 `after:absolute after:inset-0`을 주면 카드 전체가 눌린다(카드는 relative).
 */
export function Card({ variant = "surface", interactive = false, className, ...props }: CardProps) {
  return (
    <UiCard
      data-variant={variant}
      data-interactive={interactive || undefined}
      className={cn(
        "rounded-md",
        VARIANT_CLASS[variant],
        interactive && [
          "relative motion-safe:transition-colors motion-safe:duration-(--dur-fast) motion-safe:ease-out",
          INTERACTIVE_CLASS[variant],
          FOCUS_WITHIN_RING,
        ],
        className,
      )}
      {...props}
    />
  );
}

/** 카드 제목: DESIGN text-heading(18/26, 700). */
export function CardTitle({ className, ...props }: ComponentProps<typeof UiCardTitle>) {
  return <UiCardTitle className={cn("text-heading font-bold", className)} {...props} />;
}

/** 카드 설명: text-body + muted-foreground(1-3 대비 쌍). */
export function CardDescription({ className, ...props }: ComponentProps<typeof UiCardDescription>) {
  return <UiCardDescription className={cn("text-body", className)} {...props} />;
}

export { CardAction, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

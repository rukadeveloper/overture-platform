"use client";

import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CHIP_BASE, CHIP_TONE_DOT, type ChipSize, type ChipTone } from "@/components/kit/Chip";
import { FOCUS_RING } from "@/components/kit/focus-ring";
import { Toggle as UiToggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

export type ToggleChipProps = {
  children: ReactNode;
  /** 제어형 */
  pressed?: boolean;
  /** 비제어형 */
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** 기본 neutral */
  tone?: ChipTone;
  /** 기본 md. sm 32px · md 40px(모바일 터치) */
  size?: ChipSize;
  disabled?: boolean;
  className?: string;
};

const SIZE_CLASS: Record<ChipSize, string> = {
  sm: "h-8 min-w-0 gap-1.5 px-2.5 text-caption",
  md: "h-10 min-w-0 gap-2 px-3 text-body",
};

/**
 * 선택 상태는 색만으로 구분하지 않는다(DESIGN 1-3): 배경 surface-raised + 테두리 foreground + 체크 아이콘.
 * shadcn Toggle은 aria-pressed와 data-state를 함께 바꾸므로 두 선택자 모두 덮어쓴다.
 * primary는 버튼 배경 전용이라 선택 테두리에 쓰지 않는다.
 */
const STATE_CLASS =
  "hover:bg-surface-raised hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-surface-raised data-[state=on]:bg-surface-raised";

/** 선택형 칩 — 필터용. shadcn Toggle(Radix) 래퍼. 키보드 Space·Enter로 토글, aria-pressed가 따라 바뀐다. */
export function ToggleChip({
  children,
  pressed,
  defaultPressed,
  onPressedChange,
  tone = "neutral",
  size = "md",
  disabled,
  className,
}: ToggleChipProps) {
  return (
    <UiToggle
      pressed={pressed}
      defaultPressed={defaultPressed}
      onPressedChange={onPressedChange}
      disabled={disabled}
      data-tone={tone}
      data-size={size}
      className={cn(CHIP_BASE, "font-medium", STATE_CLASS, SIZE_CLASS[size], FOCUS_RING, className)}
    >
      {/* 점과 체크 아이콘이 같은 자리를 써서 선택해도 폭이 바뀌지 않는다 */}
      <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
        <span
          className={cn(
            "size-2 rounded-pill group-data-[state=on]/toggle:hidden",
            CHIP_TONE_DOT[tone],
          )}
        />
        <CheckIcon
          data-icon="check"
          className="hidden size-4 group-data-[state=on]/toggle:block"
        />
      </span>
      {children}
    </UiToggle>
  );
}

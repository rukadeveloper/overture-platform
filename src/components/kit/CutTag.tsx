import { cn } from "@/lib/utils";

/**
 * 컷 번호 라벨. 두 자리까지 0으로 채운다: 3 → "CUT 03", 12 → "CUT 12", 120 → "CUT 120".
 * 1 이상의 정수가 아니면 RangeError(컷 번호는 1부터 센다).
 */
export function formatCutLabel(index: number): string {
  if (!Number.isInteger(index) || index < 1) {
    throw new RangeError(`컷 번호는 1 이상의 정수여야 해요: ${index}`);
  }
  return `CUT ${String(index).padStart(2, "0")}`;
}

export type CutTagProps = {
  /** 1부터 시작하는 컷(구간) 번호 */
  index: number;
  className?: string;
};

/** `CUT nn` 태그 — 섹션·구간 번호 표시용 알약 모양(DESIGN 5절). 글자는 기본 글자색. */
export function CutTag({ index, className }: CutTagProps) {
  return (
    <span
      data-index={index}
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-pill border border-border px-2 text-tag whitespace-nowrap text-foreground uppercase tabular-nums",
        className,
      )}
    >
      {formatCutLabel(index)}
    </span>
  );
}

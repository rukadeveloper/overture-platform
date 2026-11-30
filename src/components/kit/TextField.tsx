import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "./focus-ring";

export type TextFieldProps = Omit<
  ComponentProps<"input">,
  "id" | "className" | "aria-invalid" | "aria-describedby" | "children"
> & {
  /** 라벨 연결. 설명 id = `${id}-description`, 오류 id = `${id}-error` */
  id: string;
  label: string;
  description?: string;
  /** 있으면 aria-invalid="true" + 오류 문구(text-destructive) + aria-describedby에 오류 id를 먼저 */
  error?: string;
  /** 바깥 래퍼 */
  className?: string;
  inputClassName?: string;
};

/**
 * 입력란 모양 — shadcn Input 위에 덮어쓴다.
 * - 글자 16px `text-field`(iOS Safari는 16px 미만 입력란을 포커스 때 확대한다). shadcn `md:text-sm`도 덮는다.
 * - 테두리 `border-muted-foreground`: `--border`·`--input`은 다크에서 3:1 미달(DESIGN 1-3 「글자 외 요소」).
 * - 오류: 테두리만 `border-destructive`. shadcn의 반투명 오류 링(`ring-destructive/20`)은 끈다(대비 미달).
 * - 포커스: kit 공통 불투명 윤곽선(FOCUS_RING). 배경은 투명(카드·페이지 표면 색을 그대로 — `dark:bg-input/30` 끔).
 */
const INPUT_CLASS = cn(
  "h-12 rounded-sm border-muted-foreground bg-transparent px-3 text-field text-foreground md:text-field dark:bg-transparent",
  "placeholder:text-muted-foreground",
  "aria-invalid:border-destructive aria-invalid:ring-0 dark:aria-invalid:border-destructive dark:aria-invalid:ring-0",
  FOCUS_RING,
);

/**
 * 라벨·설명·오류가 묶인 입력(P2 계획 0-8 폼 규칙). 훅이 없어 서버 컴포넌트에서도 그릴 수 있다.
 * - `<label for>`로 입력과 연결. 오류가 있으면 `aria-invalid="true"`, `aria-describedby`는 오류 → 설명 순서.
 * - controlled(`value` + `onChange`)·uncontrolled(`defaultValue`) 모두 받는다.
 *   `onChange` 없이 `value`만 넘기면(미리보기 등) React 경고가 나므로 `readOnly`를 함께 넘긴다.
 * - 오류 문구는 탓하지 않는 말로 쓴다("숫자 4자리로 입력해 주세요").
 */
export function TextField({
  id,
  label,
  description,
  error,
  className,
  inputClassName,
  disabled,
  ...props
}: TextFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <div
      data-invalid={error ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
      className={cn("group flex w-full min-w-0 flex-col gap-1.5", className)}
    >
      <Label htmlFor={id} className="text-body leading-6 font-semibold text-foreground">
        {label}
      </Label>
      {description ? (
        <p id={descriptionId} className="text-caption text-muted-foreground">
          {description}
        </p>
      ) : null}
      <Input
        id={id}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(INPUT_CLASS, inputClassName)}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-caption font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

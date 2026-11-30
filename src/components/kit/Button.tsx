import { LoaderCircleIcon } from "lucide-react";
import type { ComponentProps, MouseEvent } from "react";
import { Button as UiButton } from "@/components/ui/button";
import { FOCUS_RING } from "@/components/kit/focus-ring";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

type UiButtonProps = ComponentProps<typeof UiButton>;

type BaseButtonProps = Omit<UiButtonProps, "variant" | "size" | "asChild"> & {
  /** 기본 primary. shadcn의 link 변형은 노출하지 않는다(primary는 버튼 배경 전용 — DESIGN 1-1). */
  variant?: ButtonVariant;
  /** 기본 md. sm 32px · md 40px · lg 48px · icon 40px 정사각형 */
  size?: ButtonSize;
};

export type ButtonProps =
  | (BaseButtonProps & { asChild?: false; loading?: boolean })
  /**
   * asChild(Link·a 등)에서는 loading을 쓸 수 없다(자식 하나만 받으므로 회전 아이콘을 넣을 수 없다).
   * disabled도 받지 않는다: 링크에는 disabled 속성이 없어 계속 눌린다(PR #12 권고 2).
   * 갈 수 없는 링크는 링크로 그리지 말고 버튼(asChild 없이 disabled)이나 글자로 바꾼다.
   */
  | (Omit<BaseButtonProps, "disabled"> & { asChild: true; loading?: never; disabled?: never });

/** kit 이름 → shadcn(radix-nova) 이름. 설치본에서 확인: default·outline·secondary·ghost·destructive·link */
const UI_VARIANT = {
  primary: "default",
  secondary: "secondary",
  outline: "outline",
  ghost: "ghost",
  destructive: "destructive",
} as const satisfies Record<ButtonVariant, UiButtonProps["variant"]>;

/** 설치본 size: default·xs·sm·lg·icon·icon-xs·icon-sm·icon-lg. 높이는 아래 SIZE_CLASS가 덮어쓴다. */
const UI_SIZE = {
  sm: "sm",
  md: "default",
  lg: "lg",
  icon: "icon",
} as const satisfies Record<ButtonSize, UiButtonProps["size"]>;

const BASE_CLASS = cn("rounded-md text-body font-semibold aria-disabled:cursor-not-allowed", FOCUS_RING);

/**
 * shadcn 변형 위에 덮어쓰는 것만 적는다.
 * - primary: shadcn 호버 `bg-primary/80`은 라이트에서 흰 글자 대비가 3.5:1로 떨어진다 → 배경은 그대로 두고 장식 글로만 켠다.
 * - secondary: 라이트 secondary 배경(surface)이 카드(surface) 위에서 사라지므로 테두리를 더한다.
 * - outline: 카드 위에서도 표면 색을 따르도록 배경을 투명하게.
 * - destructive: shadcn의 옅은 빨강 배경(`bg-destructive/10~30`) 위 빨간 글자는 3.1~4.5:1로 미달 →
 *   투명 배경 + 빨간 테두리·글자(1-3 쌍: destructive/background·surface), 호버는 surface(muted).
 *   주의: 다크 surface-raised(모달·팝오버) 위에서는 약 4.05:1로 미달이라 모달 안에 두지 않는다(DESIGN 1-3 주의).
 */
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "hover:bg-primary hover:shadow-glow",
  secondary: "border-border",
  outline: "bg-transparent dark:bg-transparent",
  ghost: "",
  destructive:
    "border-destructive bg-transparent text-destructive hover:bg-muted focus-visible:border-destructive dark:bg-transparent dark:hover:bg-muted",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3",
  md: "h-10 gap-2 px-4",
  lg: "h-12 gap-2 px-5",
  icon: "size-10",
};

/**
 * 오버추어 버튼. shadcn Button 래퍼.
 * - asChild가 아니면 type 기본값은 "button"(폼 안에서 의도치 않은 제출 방지).
 * - loading: `aria-disabled="true"` + `aria-busy="true"` + 앞에 회전 아이콘(aria-hidden). 라벨은 그대로 둔다.
 *   진짜 `disabled`를 쓰지 않아 포커스가 버튼에 남는다(제출 중 포커스가 사라지지 않게 — PR #12 권고 6, P2 계획 0-8).
 *   클릭(키보드 Enter·Space 포함)은 `preventDefault()`로 막아 onClick도, submit 버튼이면 폼 제출도 일어나지 않는다.
 *   막는 핸들러는 onClick이 있거나 type="submit"일 때만 붙인다 — 서버 컴포넌트가 그리는 견본(`<Button loading>`)에는
 *   함수 prop을 만들지 않는다(서버 컴포넌트는 DOM 요소에 함수를 넘길 수 없다). 폼은 클라이언트 컴포넌트에서 쓴다.
 * - disabled: 기존대로 진짜 disabled(포커스 불가).
 * - data-variant·data-size는 kit 이름으로 나간다(테스트는 클래스 대신 이 속성을 단언한다).
 */
export function Button({
  variant = "primary",
  size = "md",
  className,
  asChild = false,
  loading = false,
  type,
  disabled,
  children,
  onClick,
  ...props
}: ButtonProps) {
  const shared = {
    variant: UI_VARIANT[variant],
    size: UI_SIZE[size],
    "data-variant": variant,
    "data-size": size,
    className: cn(BASE_CLASS, VARIANT_CLASS[variant], SIZE_CLASS[size], className),
  };

  if (asChild) {
    // 타입이 disabled를 막지만, 타입을 우회해 들어와도 링크에 disabled를 넘기지 않는다.
    return (
      <UiButton asChild type={type} onClick={onClick} {...shared} {...props}>
        {children}
      </UiButton>
    );
  }

  const resolvedType = type ?? "button";
  const blockClick =
    loading && (onClick !== undefined || resolvedType === "submit")
      ? (event: MouseEvent<HTMLButtonElement>) => event.preventDefault()
      : undefined;

  return (
    <UiButton
      type={resolvedType}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      onClick={loading ? blockClick : onClick}
      {...shared}
      {...props}
    >
      {loading ? <LoaderCircleIcon aria-hidden="true" className="animate-spin" /> : null}
      {children}
    </UiButton>
  );
}

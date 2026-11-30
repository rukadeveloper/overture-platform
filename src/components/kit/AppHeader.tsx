import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { Logo } from "./Logo";
import { SHELL_GUTTER } from "./shell-layout";
import { ThemeToggle } from "./ThemeToggle";

export type AppHeaderVariant = "public" | "app" | "auth";

export type AppHeaderProps = { variant: AppHeaderVariant; className?: string };

/** 로고 링크가 가는 곳: 공개·가입 셸은 소개(`/`), 앱 셸은 내 홈(`/home`) */
const LOGO_HREF: Record<AppHeaderVariant, "/" | "/home"> = { public: "/", app: "/home", auth: "/" };

/**
 * 상단 헤더 — 서버 컴포넌트(ThemeToggle만 클라이언트).
 * - public: 로고 · (lg+) 둘러보기 · 테마 · 로그인. app: 로고 · 테마(주 메뉴는 AppNav가 맡는다).
 * - auth(로그인·가입 중, P2 기능 6): 로고(→`/`) · 테마만. 가입 중에는 "둘러보기·로그인" 같은 이탈 링크를 두지 않는다.
 * - "로그인"·"둘러보기"는 아직 화면이 없지만 숨기지 않는다(셸 구조 확인용, 해당 단계에서 이어진다).
 * - 반투명 배경 `bg-background/90`은 토큰 + 투명도 수정자다(스크롤 시 아래 내용이 비치지 않을 정도).
 */
export function AppHeader({ variant, className }: AppHeaderProps) {
  return (
    <header
      data-variant={variant}
      className={cn("sticky top-0 z-30 h-14 border-b border-border bg-background/90 backdrop-blur", className)}
    >
      <div className={cn("mx-auto flex h-full w-full max-w-6xl min-w-0 items-center gap-2", SHELL_GUTTER)}>
        <Link href={LOGO_HREF[variant]} className="mr-auto min-w-0 rounded-sm">
          <Logo />
        </Link>
        {variant === "public" ? (
          <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex">
            <Link href="/explore">둘러보기</Link>
          </Button>
        ) : null}
        <ThemeToggle />
        {variant === "public" ? (
          <Button asChild variant="secondary" size="sm">
            <Link href="/login">로그인</Link>
          </Button>
        ) : null}
      </div>
    </header>
  );
}

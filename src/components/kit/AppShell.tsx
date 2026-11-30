import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AppHeader } from "./AppHeader";
import { AppNav } from "./AppNav";
import { SHELL_GUTTER } from "./shell-layout";

/**
 * "본문으로 건너뛰기" — 페이지의 첫 포커스 요소. 평소 sr-only, 키보드 포커스를 받으면 왼쪽 위에 보인다.
 * 공개 셸((public) 레이아웃)도 같은 링크를 쓴다.
 */
export function SkipToMain() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-surface-raised focus:px-4 focus:py-2 focus:text-body focus:text-foreground"
    >
      본문으로 건너뛰기
    </a>
  );
}

/** 본문 영역 공통 클래스. 360px에서 긴 문자열이 넘치지 않도록 flex 자식에 min-w-0(PR #8 메모). */
export const MAIN_CLASS = "min-w-0 flex-1 outline-none";

export type AppShellProps = { children: ReactNode };

/**
 * 로그인 뒤 앱 셸 — 건너뛰기 링크 + 헤더(app) + 주 메뉴(AppNav) + `<main id="main">`.
 * 모바일은 하단 탭 높이(64px) + 안전 영역 + 여유만큼 본문 아래 여백을 둬 마지막 내용이 탭에 가리지 않는다.
 * `<main tabIndex={-1}>`은 건너뛰기 링크가 포커스를 옮길 수 있게 하고, 본문 전체에 윤곽선은 그리지 않는다.
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <SkipToMain />
      <AppHeader variant="app" />
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-1">
        <AppNav />
        <main
          id="main"
          tabIndex={-1}
          className={cn(
            MAIN_CLASS,
            SHELL_GUTTER,
            "pt-6 pb-[calc(4rem+env(safe-area-inset-bottom)+1.5rem)] lg:pt-8 lg:pb-12",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { AppHeader } from "@/components/kit/AppHeader";
import { MAIN_CLASS, SkipToMain } from "@/components/kit/AppShell";
import { SHELL_GUTTER } from "@/components/kit/shell-layout";
import { cn } from "@/lib/utils";

/** 공개 화면 공통 셸 — 건너뛰기 링크 + 헤더(public) + 본문. 주 메뉴(하단 탭)는 없다. */
export default function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <SkipToMain />
      <AppHeader variant="public" />
      <main
        id="main"
        tabIndex={-1}
        className={cn(MAIN_CLASS, SHELL_GUTTER, "mx-auto w-full max-w-6xl pt-10 pb-16 lg:pt-16")}
      >
        {children}
      </main>
    </div>
  );
}

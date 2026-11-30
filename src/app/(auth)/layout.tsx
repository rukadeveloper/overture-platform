import type { ReactNode } from "react";
import { AppHeader } from "@/components/kit/AppHeader";
import { MAIN_CLASS, SkipToMain } from "@/components/kit/AppShell";
import { SHELL_GUTTER } from "@/components/kit/shell-layout";
import { cn } from "@/lib/utils";

/**
 * 로그인·가입 셸(P2 계획 0-6) — 건너뛰기 링크 + 헤더(auth: 로고·테마만) + 가운데 좁은 본문. 주 메뉴는 없다.
 * 가입 중 사용자에게 이탈 링크(둘러보기·로그인)를 두지 않는다. 세션·쿼리·쿠키를 읽지 않아 정적이다.
 */
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <SkipToMain />
      <AppHeader variant="auth" />
      <main
        id="main"
        tabIndex={-1}
        className={cn(MAIN_CLASS, SHELL_GUTTER, "mx-auto w-full max-w-sm pt-10 pb-16")}
      >
        {children}
      </main>
    </div>
  );
}

import Link from "next/link";
import { AppHeader } from "@/components/kit/AppHeader";
import { MAIN_CLASS, SkipToMain } from "@/components/kit/AppShell";
import { Button } from "@/components/kit/Button";
import { EmptyState } from "@/components/kit/EmptyState";
import { SHELL_GUTTER } from "@/components/kit/shell-layout";
import { cn } from "@/lib/utils";

/**
 * 찾을 수 없음(404) — 없는 주소와 `notFound()` 호출이 모두 여기로 온다.
 * root `not-found`는 그룹 레이아웃 밖이라 셸이 없으므로 공개 셸(건너뛰기 링크 + 공개 헤더 + 본문)을 직접 그린다.
 * root layout 안에서 렌더되므로 Pretendard 변수·테마 스크립트는 그대로 적용된다(PR #9 이월 확인).
 */
export default function NotFound() {
  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <SkipToMain />
      <AppHeader variant="public" />
      <main id="main" tabIndex={-1} className={cn(MAIN_CLASS, SHELL_GUTTER, "mx-auto w-full max-w-6xl pt-10 pb-16 lg:pt-16")}>
        <EmptyState
          headingLevel={1}
          title="찾는 화면이 없어요"
          description="주소가 바뀌었거나 아직 준비 중인 화면이에요."
          action={
            <Button asChild>
              <Link href="/">홈으로</Link>
            </Button>
          }
        />
      </main>
    </div>
  );
}

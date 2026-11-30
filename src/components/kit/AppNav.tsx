"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { APP_NAV_ITEMS, isNavItemActive, type NavItem } from "./nav-items";

export type AppNavProps = {
  /** 기본 APP_NAV_ITEMS */
  items?: readonly NavItem[];
  className?: string;
};

/**
 * 주 메뉴 — 모바일(<lg) 하단 고정 탭, 데스크톱(lg+) 왼쪽 세로 사이드. **DOM에 하나만** 그리고 반응형 클래스로
 * 모양만 바꾼다(랜드마크 중복 없음).
 * - 활성 항목: `aria-current="page"` + 굵은 라벨 + 굵은 아이콘 선 + 표시 막대(모바일 위·데스크톱 왼쪽) — 색만으로 구분하지 않는다.
 * - 터치 영역: 모바일 탭 높이 64px(h-16) × 폭 1/4, 데스크톱 항목 높이 40px.
 * - iOS 홈 표시줄: `pb-[env(safe-area-inset-bottom)]`(root layout의 viewport-fit=cover와 함께).
 */
export function AppNav({ items = APP_NAV_ITEMS, className }: AppNavProps) {
  const pathname = usePathname() ?? "";

  return (
    <nav
      aria-label="주 메뉴"
      className={cn(
        // 모바일: 하단 고정 탭
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur",
        // 데스크톱: 헤더(h-14) 아래에 붙는 세로 사이드
        "lg:sticky lg:top-14 lg:z-auto lg:h-[calc(100dvh-3.5rem)] lg:w-56 lg:shrink-0 lg:self-start lg:border-t-0 lg:border-r lg:bg-transparent lg:px-0 lg:pb-0 lg:backdrop-blur-none",
        className,
      )}
    >
      <ul className="grid h-16 grid-cols-4 lg:flex lg:h-auto lg:flex-col lg:gap-1 lg:px-3 lg:py-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isNavItemActive(href, pathname);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                data-active={active || undefined}
                className={cn(
                  "relative flex h-full min-w-0 flex-col items-center justify-center gap-1 px-1 text-caption text-muted-foreground transition-colors duration-(--dur-fast) ease-out hover:bg-surface hover:text-foreground",
                  "lg:h-10 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-body",
                  // 모바일 하단 탭은 화면 아래 끝·옆 탭에 붙어 있어 포커스 선을 안쪽으로 그린다(데스크톱은 전역 규칙대로 바깥 2px)
                  "focus-visible:-outline-offset-2 lg:focus-visible:outline-offset-2",
                  // 활성 표시 막대: 모바일 위쪽 가로, 데스크톱 왼쪽 세로
                  "before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-pill before:bg-transparent",
                  "lg:before:inset-x-auto lg:before:inset-y-2 lg:before:left-0 lg:before:h-auto lg:before:w-0.5",
                  active && "font-bold text-foreground before:bg-foreground lg:bg-surface",
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={active ? 2.5 : 2} />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

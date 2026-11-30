import { ClapperboardIcon, CompassIcon, HouseIcon, PlusIcon, type LucideIcon } from "lucide-react";

export type NavItem = { href: `/${string}`; label: string; icon: LucideIcon };

/**
 * 앱 셸 주 메뉴(하단 탭·사이드 내비 공통). UI.md 3절 내비 구조와 2절 라우트 표에 있는 경로만 쓴다
 * (`nav-items.test.ts`가 2절 표와 대조한다 — 지어낸 라우트 방지). 아직 화면이 없는 경로는 not-found로 간다(P1 기능 10).
 */
export const APP_NAV_ITEMS: readonly NavItem[] = [
  { href: "/home", label: "홈", icon: HouseIcon },
  { href: "/explore", label: "둘러보기", icon: CompassIcon },
  { href: "/collabs/new", label: "개설하기", icon: PlusIcon },
  { href: "/me/collabs", label: "내 합작", icon: ClapperboardIcon },
];

/** pathname이 href와 같거나 `href + "/"`로 시작하면 활성(하위 경로 포함, `/homework`는 `/home`이 아님) */
export function isNavItemActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

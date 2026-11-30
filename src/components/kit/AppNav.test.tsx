import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppNav } from "./AppNav";

const pathname = vi.hoisted(() => ({ current: "/home" }));

vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

beforeEach(() => {
  pathname.current = "/home";
});

describe("kit AppNav", () => {
  it('"주 메뉴" 내비 하나에 링크 4개(이름·href), "홈"만 aria-current="page"', () => {
    render(<AppNav />);

    const nav = screen.getByRole("navigation", { name: "주 메뉴" });
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["홈", "/home"],
      ["둘러보기", "/explore"],
      ["개설하기", "/collabs/new"],
      ["내 합작", "/me/collabs"],
    ]);
    expect(links.filter((l) => l.getAttribute("aria-current") === "page")).toEqual([
      within(nav).getByRole("link", { name: "홈" }),
    ]);
  });

  it('하위 경로 /collabs/new/x → "개설하기"가 활성', () => {
    pathname.current = "/collabs/new/x";
    render(<AppNav />);

    expect(screen.getByRole("link", { name: "개설하기" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "홈" })).not.toHaveAttribute("aria-current");
  });

  it("활성 항목은 색 외에도 굵은 라벨·표시 막대로 구분된다", () => {
    render(<AppNav />);

    const active = screen.getByRole("link", { name: "홈" });
    const idle = screen.getByRole("link", { name: "둘러보기" });
    expect(active).toHaveClass("font-bold", "before:bg-foreground");
    expect(idle).not.toHaveClass("font-bold");
    expect(idle).toHaveClass("text-muted-foreground");
  });

  it("아이콘은 aria-hidden이라 링크 이름은 라벨 글자뿐이다", () => {
    render(<AppNav />);

    for (const link of screen.getAllByRole("link")) {
      expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("모바일 하단 고정 탭 → lg에서 세로 사이드(같은 요소의 반응형 클래스)", () => {
    render(<AppNav />);

    const nav = screen.getByRole("navigation", { name: "주 메뉴" });
    expect(nav).toHaveClass("fixed", "bottom-0", "lg:sticky", "lg:w-56");
    expect(nav.querySelector("ul")).toHaveClass("grid-cols-4", "h-16", "lg:flex-col");
  });

  it("모바일 탭 링크의 포커스 선은 안쪽(-outline-offset-2), 데스크톱은 바깥 2px", () => {
    render(<AppNav />);

    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveClass("focus-visible:-outline-offset-2", "lg:focus-visible:outline-offset-2");
    }
  });

  it("모바일 하단 탭은 좌우 안전 영역만큼 띄우고 데스크톱에서는 0", () => {
    render(<AppNav />);

    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toHaveClass(
      "pl-[env(safe-area-inset-left)]",
      "pr-[env(safe-area-inset-right)]",
      "pb-[env(safe-area-inset-bottom)]",
      "lg:px-0",
    );
  });

  it("어느 항목에도 맞지 않는 경로면 활성 항목이 없다", () => {
    pathname.current = "/dev/kit";
    render(<AppNav />);

    expect(screen.getAllByRole("link").some((l) => l.hasAttribute("aria-current"))).toBe(false);
  });
});

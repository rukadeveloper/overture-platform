import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppHeader } from "./AppHeader";
import { SHELL_GUTTER } from "./shell-layout";

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

describe("kit AppHeader", () => {
  it('public → banner, 로고 링크 "/", 둘러보기 "/explore", 로그인 "/login", 테마 토글', () => {
    render(<AppHeader variant="public" />);

    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: "오버추어" })).toHaveAttribute("href", "/");
    expect(within(banner).getByRole("link", { name: "둘러보기" })).toHaveAttribute("href", "/explore");
    expect(within(banner).getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/login");
    expect(within(banner).getByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
  });

  it('app → 로그인·둘러보기 없음, 로고 링크 "/home", 테마 토글', () => {
    render(<AppHeader variant="app" />);

    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: "오버추어" })).toHaveAttribute("href", "/home");
    expect(within(banner).queryByRole("link", { name: "로그인" })).toBeNull();
    expect(within(banner).queryByRole("link", { name: "둘러보기" })).toBeNull();
    expect(within(banner).getByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
  });

  it('auth(로그인·가입 중) → 로고 링크 "/", 테마 토글 1개, 둘러보기·로그인 없음(P2 기능 6)', () => {
    render(<AppHeader variant="auth" />);

    const banner = screen.getByRole("banner");
    expect(banner).toHaveAttribute("data-variant", "auth");
    expect(within(banner).getByRole("link", { name: "오버추어" })).toHaveAttribute("href", "/");
    expect(within(banner).getAllByRole("button")).toHaveLength(1);
    expect(within(banner).getByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
    expect(within(banner).queryByRole("link", { name: "둘러보기" })).toBeNull();
    expect(within(banner).queryByRole("link", { name: "로그인" })).toBeNull();
    expect(within(banner).getAllByRole("link")).toHaveLength(1);
  });

  it("로고의 컷 칩은 꾸밈(aria-hidden)이고 링크 이름은 워드마크뿐이다", () => {
    render(<AppHeader variant="app" />);

    const logo = screen.getByRole("link", { name: "오버추어" });
    expect(logo.querySelector('[aria-hidden="true"] [data-cut-chip]')).not.toBeNull();
    expect(logo.textContent).toBe("오버추어");
  });

  it.each(["public", "app", "auth"] as const)("%s 헤더 안쪽 줄은 셸 좌우 여백(SHELL_GUTTER, safe-area 포함)을 쓴다", (variant) => {
    render(<AppHeader variant={variant} />);

    const row = screen.getByRole("banner").firstElementChild;
    expect(row).toHaveClass(...SHELL_GUTTER.split(" "));
  });

  it("공개 헤더의 둘러보기는 데스크톱(lg)에서만 보인다", () => {
    render(<AppHeader variant="public" />);

    expect(screen.getByRole("link", { name: "둘러보기" })).toHaveClass("hidden", "lg:inline-flex");
  });
});

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SHELL_GUTTER } from "@/components/kit/shell-layout";
import AuthLayout from "./layout";

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

describe("(auth) 레이아웃 — 로그인·가입 셸 구조 (P2 기능 6)", () => {
  it('첫 포커스 요소가 "본문으로 건너뛰기"(href #main)', async () => {
    const user = userEvent.setup();
    render(
      <AuthLayout>
        <p>본문</p>
      </AuthLayout>,
    );

    await user.tab();
    expect(document.activeElement).toHaveTextContent("본문으로 건너뛰기");
    expect(document.activeElement).toHaveAttribute("href", "#main");
  });

  it("banner·main 각 1, nav 0, 헤더에 둘러보기·로그인 없음(로고·테마만)", () => {
    render(
      <AuthLayout>
        <p>본문 내용</p>
      </AuthLayout>,
    );

    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.queryAllByRole("navigation")).toHaveLength(0);
    const banner = screen.getByRole("banner");
    expect(banner).toHaveAttribute("data-variant", "auth");
    expect(within(banner).queryByRole("link", { name: "둘러보기" })).toBeNull();
    expect(within(banner).queryByRole("link", { name: "로그인" })).toBeNull();
    expect(within(banner).getByRole("link", { name: "오버추어" })).toHaveAttribute("href", "/");
  });

  it("main#main(tabindex -1)은 가운데 좁은 폭(max-w-sm)이고 셸 좌우 여백을 쓴다", () => {
    render(
      <AuthLayout>
        <p>본문 내용</p>
      </AuthLayout>,
    );

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(main).toHaveTextContent("본문 내용");
    expect(main).toHaveClass("max-w-sm", "mx-auto", ...SHELL_GUTTER.split(" "));
  });
});

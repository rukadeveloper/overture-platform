import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import { SHELL_GUTTER } from "./shell-layout";

vi.mock("next/navigation", () => ({ usePathname: () => "/home" }));

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

describe("kit AppShell", () => {
  it('첫 링크가 "본문으로 건너뛰기"(href #main)이고 Tab 첫 포커스다', async () => {
    const user = userEvent.setup();
    render(
      <AppShell>
        <p>본문</p>
      </AppShell>,
    );

    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveTextContent("본문으로 건너뛰기");
    expect(links[0]).toHaveAttribute("href", "#main");
    await user.tab();
    expect(links[0]).toHaveFocus();
  });

  it("main#main(포커스 가능 tabIndex -1) 안에 children, 헤더·주 메뉴 랜드마크가 하나씩", () => {
    render(
      <AppShell>
        <p>본문 내용</p>
      </AppShell>,
    );

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(within(main).getByText("본문 내용")).toBeInTheDocument();
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("navigation", { name: "주 메뉴" })).toHaveLength(1);
  });

  it("모바일에서 본문 아래 여백이 하단 탭 높이(4rem)+안전 영역보다 크다(마지막 내용이 탭에 가리지 않음)", () => {
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );

    const main = screen.getByRole("main");
    expect(main.className).toMatch(/pb-\[calc\(4rem\+env\(safe-area-inset-bottom\)\+1\.5rem\)\]/);
    expect(main).toHaveClass("min-w-0", "lg:pb-12");
  });

  it("앱 본문은 셸 좌우 여백(SHELL_GUTTER), 모바일 하단 탭은 좌우 안전 영역만큼 띄운다", () => {
    render(
      <AppShell>
        <p>x</p>
      </AppShell>,
    );

    expect(screen.getByRole("main")).toHaveClass(...SHELL_GUTTER.split(" "));
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toHaveClass(
      "pl-[env(safe-area-inset-left)]",
      "pr-[env(safe-area-inset-right)]",
      "lg:px-0",
    );
  });
});

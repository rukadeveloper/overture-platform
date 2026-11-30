import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import PublicLayout from "./layout";

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

describe("(public) 레이아웃 — 공개 셸 구조 (PR #17 권고)", () => {
  it('첫 포커스 요소가 "본문으로 건너뛰기"(href #main)', async () => {
    const user = userEvent.setup();
    render(
      <PublicLayout>
        <p>본문</p>
      </PublicLayout>,
    );

    await user.tab();
    const focused = document.activeElement;
    expect(focused).toHaveTextContent("본문으로 건너뛰기");
    expect(focused).toHaveAttribute("href", "#main");
  });

  it("main#main(tabindex -1)에 children, 헤더 하나, 주 메뉴(nav) 없음", () => {
    render(
      <PublicLayout>
        <p>본문 내용</p>
      </PublicLayout>,
    );

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(main).toHaveTextContent("본문 내용");
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.queryAllByRole("navigation")).toHaveLength(0);
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("서비스 이름 오버추어를 1단계 제목으로 보여준다", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "오버추어" }),
    ).toBeInTheDocument();
  });

  it('버튼 링크 2개: "모집 둘러보기" → /explore, "합작 개설하기" → /collabs/new', () => {
    render(<HomePage />);

    expect(screen.getByRole("link", { name: "모집 둘러보기" })).toHaveAttribute("href", "/explore");
    expect(screen.getByRole("link", { name: "합작 개설하기" })).toHaveAttribute("href", "/collabs/new");
  });

  it("컷 타임라인 모티프는 꾸밈(스크린리더에서 숨김)이다", () => {
    const { container } = render(<HomePage />);

    expect(container.querySelector('[aria-hidden="true"] [data-cut-chip], [aria-hidden="true"][data-size]')).not.toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

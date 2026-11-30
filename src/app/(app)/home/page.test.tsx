import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AppHomePage from "./page";

describe("/home (앱 홈, P1 빈 상태)", () => {
  it('h1 "내 합작", 빈 상태 제목, "합작 개설하기" 링크 → /collabs/new', () => {
    render(<AppHomePage />);

    expect(screen.getByRole("heading", { level: 1, name: "내 합작" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "아직 참가 중인 합작이 없어요" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "합작 개설하기" })).toHaveAttribute("href", "/collabs/new");
  });
});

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
});

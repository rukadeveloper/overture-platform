import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingState } from "./LoadingState";

const rowsOf = (container: HTMLElement) => container.querySelectorAll("[data-loading-row]");

describe("kit LoadingState", () => {
  it('role="status"에 기본 문구 "불러오는 중이에요", 기본 3줄', () => {
    const { container } = render(<LoadingState />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("불러오는 중이에요");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(rowsOf(container)).toHaveLength(3);
  });

  it("label로 문구를 바꾼다(공백뿐이면 기본 문구)", () => {
    const { rerender } = render(<LoadingState label="구간 보드를 불러오는 중이에요" />);
    expect(screen.getByRole("status")).toHaveTextContent("구간 보드를 불러오는 중이에요");

    rerender(<LoadingState label="   " />);
    expect(screen.getByRole("status")).toHaveTextContent("불러오는 중이에요");
  });

  it.each([
    [6, 6],
    [20, 8],
    [0, 1],
    [-3, 1],
    [2.7, 2],
    [Number.NaN, 3],
    [Number.POSITIVE_INFINITY, 8],
  ])("rows=%s → 스켈레톤 %s개(1~8로 자름)", (rows, expected) => {
    const { container } = render(<LoadingState rows={rows} />);

    expect(rowsOf(container)).toHaveLength(expected);
  });

  it("스켈레톤은 aria-hidden이고, 문구는 동작 줄이기 설정에서 화면에도 보인다", () => {
    const { container } = render(<LoadingState />);

    for (const row of rowsOf(container)) {
      expect(row).toHaveAttribute("aria-hidden", "true");
      expect(row).toHaveClass("animate-pulse", "bg-border");
      expect(row).not.toHaveClass("bg-muted"); // shadcn 기본(= surface)은 카드 위에서 안 보여 kit에서 바꾼다
    }
    const text = screen.getByText("불러오는 중이에요");
    expect(text).toHaveClass("sr-only", "motion-reduce:not-sr-only");
  });
});

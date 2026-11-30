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

  it("announce={false}: role·aria-live·sr-only 문구가 없고 스켈레톤만 그린다(부모 StatusRegion이 알림)", () => {
    const { container } = render(<LoadingState announce={false} rows={4} label="세션 확인 중" />);

    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector("[aria-live]")).toBeNull();
    expect(container.querySelector(".sr-only")).toBeNull();
    expect(rowsOf(container)).toHaveLength(4);
    // 동작 줄이기 설정의 화면 문구는 남기되 보조기기에는 숨긴다(부모가 이미 읽는다)
    const visual = screen.getByText("세션 확인 중");
    expect(visual).toHaveAttribute("aria-hidden", "true");
    expect(visual).toHaveClass("hidden", "motion-reduce:block");
  });

  it("announce 기본값은 true다", () => {
    const { container } = render(<LoadingState />);

    expect(container.firstElementChild).toHaveAttribute("data-announce", "true");
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});

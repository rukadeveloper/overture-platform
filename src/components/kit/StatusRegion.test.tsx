import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingState } from "./LoadingState";
import { StatusRegion } from "./StatusRegion";

describe("kit StatusRegion", () => {
  it('role="status" + aria-live="polite" + aria-atomic="true", 기본은 sr-only', () => {
    render(<StatusRegion message="로그인 상태를 확인하고 있어요" />);

    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveAttribute("aria-atomic", "true");
    expect(region).toHaveTextContent("로그인 상태를 확인하고 있어요");
    expect(region).toHaveClass("sr-only");
  });

  it("visible이면 화면에도 보인다", () => {
    render(<StatusRegion message="저장했어요" visible />);

    expect(screen.getByRole("status")).not.toHaveClass("sr-only");
  });

  it("message를 바꿔도 같은 DOM 노드다(영역 먼저, 문구 교체 — PR #14 리뷰 3)", () => {
    const { rerender } = render(<StatusRegion message="로그인 상태를 확인하고 있어요" />);
    const before = screen.getByRole("status");

    rerender(<StatusRegion message="닉네임을 정하면 시작할 수 있어요" />);
    const after = screen.getByRole("status");

    expect(after).toBe(before);
    expect(after).toHaveTextContent("닉네임을 정하면 시작할 수 있어요");
  });

  it("안의 LoadingState announce={false}와 함께 쓰면 status 영역은 하나뿐이다", () => {
    render(
      <div>
        <StatusRegion message="불러오는 중이에요" />
        <LoadingState announce={false} />
      </div>,
    );

    expect(screen.getAllByRole("status")).toHaveLength(1);
  });
});

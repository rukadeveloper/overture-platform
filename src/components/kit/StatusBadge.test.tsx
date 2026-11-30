import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CUT_STATUS_BG, CUT_STATUS_LABEL, CUT_STATUSES } from "./cut-status";
import { StatusBadge } from "./StatusBadge";

describe("kit StatusBadge", () => {
  it.each(CUT_STATUSES)("status=%s → 기본 라벨 텍스트와 data-status, 점 색은 해당 cut 토큰", (status) => {
    render(<StatusBadge status={status} />);

    const badge = screen.getByText(CUT_STATUS_LABEL[status]);
    expect(badge).toHaveAttribute("data-status", status);
    expect(badge).toHaveClass("text-foreground", "bg-surface");

    const dot = badge.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot).toHaveClass(CUT_STATUS_BG[status]);
  });

  it("점은 aria-hidden이라 배지의 글자는 라벨뿐이다", () => {
    render(<StatusBadge status="lineart" />);

    expect(screen.getByText("선화").textContent).toBe("선화");
  });

  it('label="제출 대기"면 그 텍스트를 보여준다', () => {
    render(<StatusBadge status="rough" label="제출 대기" />);

    expect(screen.getByText("제출 대기")).toHaveAttribute("data-status", "rough");
    expect(screen.queryByText("러프")).toBeNull();
  });

  it('label=""이면 기본 라벨을 쓴다', () => {
    render(<StatusBadge status="approved" label="" />);

    expect(screen.getByText("검수 완료")).toHaveAttribute("data-status", "approved");
  });

  it("공백뿐인 label이면 기본 라벨을 쓴다(글자 없는 배지를 만들지 않는다)", () => {
    const { container } = render(<StatusBadge status="lineart" label={"  \t "} />);

    const badge = container.querySelector('[data-status="lineart"]');
    expect(badge?.textContent).toBe("선화");
  });

  it("기본 size는 md이고 sm을 받을 수 있다", () => {
    render(
      <>
        <StatusBadge status="open" />
        <StatusBadge status="done" size="sm" />
      </>,
    );

    expect(screen.getByText("모집 중")).toHaveAttribute("data-size", "md");
    expect(screen.getByText("완성")).toHaveAttribute("data-size", "sm");
  });

  it("역할이 없고 포커스되지 않는다(정적 표시)", () => {
    render(<StatusBadge status="alert" />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("규격 확인")).not.toHaveAttribute("tabindex");
  });
});

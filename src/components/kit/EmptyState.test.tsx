import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./EmptyState";

describe("kit EmptyState", () => {
  it("기본은 h2 제목, empty 변형, 역할 없음", () => {
    const { container } = render(<EmptyState title="아직 참가한 합작이 없어요" />);

    expect(screen.getByRole("heading", { level: 2, name: "아직 참가한 합작이 없어요" })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-variant", "empty");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("headingLevel={3} → h3", () => {
    render(<EmptyState title="공지가 없어요" headingLevel={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "공지가 없어요" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });

  it("headingLevel={1} → h1(화면 전체를 대신하는 상태)", () => {
    render(<EmptyState title="찾는 화면이 없어요" headingLevel={1} />);

    expect(screen.getByRole("heading", { level: 1, name: "찾는 화면이 없어요" })).toBeInTheDocument();
  });

  it("description과 action을 보여준다", () => {
    render(
      <EmptyState
        title="모집 중인 합작이 없어요"
        description="새 합작이 열리면 여기에 보여 드릴게요."
        action={<a href="/collabs/new">합작 개설하기</a>}
      />,
    );

    expect(screen.getByText("새 합작이 열리면 여기에 보여 드릴게요.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "합작 개설하기" })).toHaveAttribute("href", "/collabs/new");
  });

  it("일러스트는 컷 칩 모티프이고 컨테이너가 aria-hidden이다(접근성 트리에 없음)", () => {
    const { container } = render(<EmptyState title="빈 구간" />);

    const art = container.querySelector("[data-illustration]");
    expect(art).toHaveAttribute("aria-hidden", "true");
    expect(art!.querySelectorAll("[data-cut-chip]").length).toBeGreaterThan(0);
    expect(art!.querySelector("img, svg")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it('variant="error" → role="alert", 일러스트는 규격 확인·빈 구간 칩만', () => {
    const { container } = render(
      <EmptyState variant="error" title="불러오지 못했어요" description="잠시 후 다시 시도해 주세요." />,
    );

    const alert = screen.getByRole("alert");
    expect(within(alert).getByRole("heading", { name: "불러오지 못했어요" })).toBeInTheDocument();
    expect(alert).toHaveAttribute("data-variant", "error");
    const statuses = [...container.querySelectorAll("[data-cut-chip]")].map((c) => c.getAttribute("data-status"));
    expect(new Set(statuses)).toEqual(new Set(["alert", "empty"]));
  });

  it('illustration="none" → 일러스트 없음', () => {
    const { container } = render(<EmptyState title="결과가 없어요" illustration="none" />);

    expect(container.querySelector("[data-illustration]")).toBeNull();
    expect(container.querySelector("[data-cut-chip]")).toBeNull();
  });
});

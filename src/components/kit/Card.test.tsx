import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, type CardVariant } from "./Card";

const VARIANTS: CardVariant[] = ["surface", "raised", "outline"];

describe("kit Card", () => {
  it("기본 variant는 surface다", () => {
    render(<Card data-testid="card">내용</Card>);

    expect(screen.getByTestId("card")).toHaveAttribute("data-variant", "surface");
  });

  it.each(VARIANTS)("variant=%s가 data-variant로 나온다", (variant) => {
    render(
      <Card variant={variant} data-testid="card">
        내용
      </Card>,
    );

    expect(screen.getByTestId("card")).toHaveAttribute("data-variant", variant);
  });

  it("하위 컴포넌트로 만든 제목·설명·내용이 보인다", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>봄맞이 합작</CardTitle>
          <CardDescription>참가 12명 · 마감 사흘 전</CardDescription>
        </CardHeader>
        <CardContent>
          <p>러프 제출 구간 3곳</p>
        </CardContent>
      </Card>,
    );

    expect(screen.getByText("봄맞이 합작")).toHaveClass("text-heading");
    expect(screen.getByText("참가 12명 · 마감 사흘 전")).toBeInTheDocument();
    expect(screen.getByText("러프 제출 구간 3곳")).toBeInTheDocument();
  });

  it("반경은 rounded-md(12px)로 shadcn rounded-xl을 대체한다", () => {
    render(<Card data-testid="card">내용</Card>);

    const card = screen.getByTestId("card");
    expect(card).toHaveClass("rounded-md");
    expect(card).not.toHaveClass("rounded-xl");
  });

  it("interactive 카드는 data-interactive와 안쪽 포커스 윤곽선 클래스를 가진다", () => {
    render(
      <Card interactive data-testid="card">
        <a href="#x">열기</a>
      </Card>,
    );

    const card = screen.getByTestId("card");
    expect(card).toHaveAttribute("data-interactive", "true");
    expect(card).toHaveClass("relative", "has-focus-visible:outline-ring");
  });

  it("interactive가 아니면 data-interactive가 없다", () => {
    render(<Card data-testid="card">내용</Card>);

    expect(screen.getByTestId("card")).not.toHaveAttribute("data-interactive");
  });
});

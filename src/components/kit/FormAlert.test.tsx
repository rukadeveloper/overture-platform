import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormAlert } from "./FormAlert";

describe("kit FormAlert", () => {
  it('role="alert"에 제목(text-destructive)과 설명(기본 글자색)을 담는다', () => {
    render(<FormAlert title="저장하지 못했어요" description="연결을 확인하고 다시 시도해 주세요." />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("저장하지 못했어요");
    expect(alert).toHaveTextContent("연결을 확인하고 다시 시도해 주세요.");
    expect(screen.getByText("저장하지 못했어요")).toHaveClass("text-destructive");
    expect(screen.getByText("연결을 확인하고 다시 시도해 주세요.")).toHaveClass("text-foreground");
  });

  it("아이콘은 aria-hidden 꾸밈이고 배경은 투명(표면 색 위 대비 유지)", () => {
    render(<FormAlert title="저장하지 못했어요" />);

    const alert = screen.getByRole("alert");
    expect(alert.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(alert).toHaveClass("bg-transparent", "border-destructive");
  });

  it("description이 없으면 제목만 그린다", () => {
    render(<FormAlert title="잠시 뒤 다시 시도해 주세요" />);

    expect(screen.getByRole("alert").querySelectorAll("p")).toHaveLength(1);
  });
});

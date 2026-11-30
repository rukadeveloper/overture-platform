import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Chip, type ChipTone } from "./Chip";

const TONES: ChipTone[] = ["neutral", "cyan", "pink", "amber"];

describe("kit Chip", () => {
  it("라벨을 보여주고 기본 tone은 neutral, size는 md다", () => {
    render(<Chip>선화</Chip>);

    const chip = screen.getByText("선화");
    expect(chip).toHaveAttribute("data-tone", "neutral");
    expect(chip).toHaveAttribute("data-size", "md");
  });

  it.each(TONES)("tone=%s가 data-tone으로 나오고 글자색은 항상 text-foreground다", (tone) => {
    render(<Chip tone={tone}>채색</Chip>);

    const chip = screen.getByText("채색");
    expect(chip).toHaveAttribute("data-tone", tone);
    expect(chip).toHaveClass("text-foreground");
  });

  it("점은 aria-hidden이라 접근 가능한 이름은 라벨뿐이다", () => {
    const { container } = render(<Chip tone="cyan">완성</Chip>);

    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot).toHaveClass("bg-accent-cyan");
    expect(screen.getByText("완성").textContent).toBe("완성");
  });

  it("버튼 역할이 없고 포커스되지 않는다", () => {
    render(<Chip>러프</Chip>);

    expect(screen.queryByRole("button")).toBeNull();
    const chip = screen.getByText("러프");
    expect(chip).not.toHaveAttribute("tabindex");
    chip.focus();
    expect(chip).not.toHaveFocus();
  });
});

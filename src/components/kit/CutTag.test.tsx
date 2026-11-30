import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CutTag, formatCutLabel } from "./CutTag";

describe("formatCutLabel", () => {
  it.each([
    [1, "CUT 01"],
    [3, "CUT 03"],
    [9, "CUT 09"],
    [12, "CUT 12"],
    [120, "CUT 120"],
  ])("%d → %s", (index, label) => {
    expect(formatCutLabel(index)).toBe(label);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("%s → RangeError", (index) => {
    expect(() => formatCutLabel(index)).toThrow(RangeError);
  });
});

describe("kit CutTag", () => {
  it('index=3 → "CUT 03"을 기본 글자색·고정폭 숫자로 보여준다', () => {
    render(<CutTag index={3} />);

    const tag = screen.getByText("CUT 03");
    expect(tag).toHaveAttribute("data-index", "3");
    expect(tag).toHaveClass("text-tag", "text-foreground", "tabular-nums", "rounded-pill");
  });

  it("잘못된 번호는 렌더 중에 RangeError로 알린다", () => {
    expect(() => render(<CutTag index={0} />)).toThrow(RangeError);
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ToggleChip } from "./ToggleChip";

describe("kit ToggleChip", () => {
  it("비제어형: 클릭하면 aria-pressed가 true가 되고 onPressedChange(true)가 1회 불린다", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(<ToggleChip onPressedChange={onPressedChange}>러프</ToggleChip>);

    const chip = screen.getByRole("button", { name: "러프" });
    expect(chip).toHaveAttribute("aria-pressed", "false");

    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(onPressedChange).toHaveBeenCalledTimes(1);
    expect(onPressedChange).toHaveBeenCalledWith(true);
  });

  it("defaultPressed로 선택된 채 시작한다", () => {
    render(<ToggleChip defaultPressed>선화</ToggleChip>);

    expect(screen.getByRole("button", { name: "선화" })).toHaveAttribute("aria-pressed", "true");
  });

  it("제어형 pressed={false}: 클릭해도 aria-pressed는 false로 남고 콜백은 true로 불린다", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(
      <ToggleChip pressed={false} onPressedChange={onPressedChange}>
        채색
      </ToggleChip>,
    );

    const chip = screen.getByRole("button", { name: "채색" });
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(onPressedChange).toHaveBeenCalledTimes(1);
    expect(onPressedChange).toHaveBeenCalledWith(true);
  });

  it("키보드: Tab으로 포커스한 뒤 Space와 Enter로 선택이 바뀐다", async () => {
    const user = userEvent.setup();
    render(<ToggleChip>완성</ToggleChip>);

    const chip = screen.getByRole("button", { name: "완성" });
    await user.tab();
    expect(chip).toHaveFocus();

    await user.keyboard(" ");
    expect(chip).toHaveAttribute("aria-pressed", "true");

    await user.keyboard("{Enter}");
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  it("disabled면 클릭해도 콜백이 불리지 않고 상태가 그대로다", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(
      <ToggleChip disabled onPressedChange={onPressedChange}>
        마감
      </ToggleChip>,
    );

    const chip = screen.getByRole("button", { name: "마감" });
    expect(chip).toBeDisabled();
    await user.click(chip);
    expect(onPressedChange).not.toHaveBeenCalled();
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  it("선택 표시는 색 외에 체크 아이콘(aria-hidden)으로도 나온다 — 체크는 선택 상태에서만 보이는 클래스", () => {
    render(<ToggleChip defaultPressed>검수</ToggleChip>);

    const chip = screen.getByRole("button", { name: "검수" });
    const check = chip.querySelector('svg[data-icon="check"]');
    expect(check).not.toBeNull();
    expect(check).toHaveClass("hidden", "group-data-[state=on]/toggle:block");
    expect(check?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(chip).toHaveAttribute("data-state", "on");
    expect(chip).toHaveClass("group/toggle");
  });

  it("tone·size가 data 속성으로 나오고 포커스 표시는 불투명 윤곽선이다", () => {
    render(
      <ToggleChip tone="pink" size="sm">
        확인 필요
      </ToggleChip>,
    );

    const chip = screen.getByRole("button", { name: "확인 필요" });
    expect(chip).toHaveAttribute("data-tone", "pink");
    expect(chip).toHaveAttribute("data-size", "sm");
    expect(chip).toHaveClass(
      "focus-visible:outline-solid",
      "focus-visible:outline-ring",
      "focus-visible:ring-0",
    );
  });
});

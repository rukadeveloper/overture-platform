import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { assertNoPiiInputs } from "@/features/auth/testing/assert-no-pii-inputs";
import { TextField } from "./TextField";

describe("kit TextField", () => {
  it("<label for>가 입력과 연결되고, 오류·설명이 없으면 aria-invalid·aria-describedby가 없다", () => {
    render(<TextField id="nickname" label="닉네임" />);

    const input = screen.getByRole("textbox", { name: "닉네임" });
    expect(input).toHaveAttribute("id", "nickname");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input.closest("[data-invalid]")).toBeNull();
  });

  it("설명은 aria-describedby로 읽힌다", () => {
    render(<TextField id="birth-year" label="태어난 해" description="숫자 4자리, 예: 2001" />);

    const input = screen.getByRole("textbox", { name: "태어난 해" });
    expect(input).toHaveAttribute("aria-describedby", "birth-year-description");
    expect(input).toHaveAccessibleDescription("숫자 4자리, 예: 2001");
  });

  it("error가 있으면 aria-invalid=true, describedby는 오류 id → 설명 id 순서, 래퍼 data-invalid", () => {
    render(
      <TextField
        id="birth-year"
        label="태어난 해"
        description="숫자 4자리, 예: 2001"
        error="숫자 4자리로 입력해 주세요"
      />,
    );

    const input = screen.getByRole("textbox", { name: "태어난 해" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "birth-year-error birth-year-description");
    expect(input).toHaveAccessibleDescription("숫자 4자리로 입력해 주세요 숫자 4자리, 예: 2001");
    expect(screen.getByText("숫자 4자리로 입력해 주세요")).toHaveClass("text-destructive");
    expect(input.closest("[data-invalid]")).toHaveAttribute("data-invalid", "true");
  });

  it("required·inputMode·autoComplete·maxLength 등 입력 속성을 그대로 전달한다", () => {
    render(
      <TextField
        id="birth-year"
        label="태어난 해"
        required
        inputMode="numeric"
        autoComplete="bday-year"
        maxLength={4}
        name="birthYear"
      />,
    );

    const input = screen.getByRole("textbox", { name: "태어난 해" });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "bday-year");
    expect(input).toHaveAttribute("maxlength", "4");
    expect(input).toHaveAttribute("name", "birthYear");
  });

  it("disabled면 입력이 비활성이고 래퍼에 data-disabled", () => {
    render(<TextField id="x" label="닉네임" disabled />);

    const input = screen.getByRole("textbox", { name: "닉네임" });
    expect(input).toBeDisabled();
    expect(input.closest("[data-disabled]")).toHaveAttribute("data-disabled", "true");
  });

  it("입력 글자 16px(text-field), 테두리는 3:1 토큰(border-muted-foreground), 포커스는 불투명 윤곽선", () => {
    render(<TextField id="x" label="닉네임" />);

    const input = screen.getByRole("textbox", { name: "닉네임" });
    expect(input).toHaveClass("text-field", "md:text-field", "border-muted-foreground", "h-12");
    expect(input).toHaveClass("focus-visible:outline-ring", "focus-visible:ring-0");
    expect(input).not.toHaveClass("text-base", "md:text-sm", "border-input", "focus-visible:ring-3", "aria-invalid:ring-3");
    // shadcn의 반투명 링(포커스·오류)은 두께 0으로 끈다 — 남는 색 클래스는 그려지지 않는다
    expect(input).toHaveClass("aria-invalid:ring-0", "dark:aria-invalid:ring-0", "dark:bg-transparent");
  });

  it("uncontrolled(defaultValue)·controlled(value+onChange) 모두 동작한다", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <>
          <TextField id="c" label="닉네임" value={value} onChange={(e) => setValue(e.target.value)} />
          <output>{value}</output>
        </>
      );
    }
    render(
      <>
        <TextField id="u" label="태어난 해" defaultValue="2001" />
        <Controlled />
      </>,
    );

    expect(screen.getByRole("textbox", { name: "태어난 해" })).toHaveValue("2001");
    await user.type(screen.getByRole("textbox", { name: "닉네임" }), "별빛");
    expect(screen.getByRole("status")).toHaveTextContent("별빛");
  });

  it("훅이 없어 서버 렌더(renderToStaticMarkup)로 그릴 수 있다", () => {
    const html = renderToStaticMarkup(<TextField id="s" label="닉네임" value="별빛" readOnly error="닉네임은 2자 이상이에요" />);

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('for="s"');
  });

  it("실명·전화번호 입력이 아니다(개인정보 검사 통과)", () => {
    render(<TextField id="nickname" label="닉네임" name="nickname" autoComplete="nickname" />);

    expect(() => assertNoPiiInputs()).not.toThrow();
  });
});

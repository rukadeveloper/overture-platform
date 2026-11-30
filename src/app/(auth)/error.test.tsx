import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AuthError from "./error";

describe("(auth)/error.tsx", () => {
  it('오류를 console.error로 남기고, "다시 시도"가 retry를 1회 부른다', async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    const error = new Error("x");

    render(<AuthError error={error} retry={retry} />);

    expect(consoleError).toHaveBeenCalledWith(error);
    expect(screen.getByRole("alert")).toHaveTextContent("화면을 불러오지 못했어요");
    await user.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

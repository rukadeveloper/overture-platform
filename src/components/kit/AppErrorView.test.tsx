import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppErrorView } from "./AppErrorView";

describe("kit AppErrorView", () => {
  it('role="alert", 제목 h1 "화면을 불러오지 못했어요"와 책망 없는 설명', () => {
    render(<AppErrorView />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("화면을 불러오지 못했어요");
    expect(screen.getByRole("heading", { level: 1, name: "화면을 불러오지 못했어요" })).toBeInTheDocument();
    expect(alert).toHaveTextContent("잠시 뒤 다시 시도해 주세요.");
  });

  it('onRetry가 있으면 "다시 시도" 클릭 시 1회 호출', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<AppErrorView onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("onRetry가 없으면 버튼이 없다", () => {
    render(<AppErrorView />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});

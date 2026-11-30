import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import NotFound from "./not-found";
import { SHELL_GUTTER } from "@/components/kit/shell-layout";

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

describe("not-found.tsx", () => {
  it('제목 h1 "찾는 화면이 없어요", 책망 없는 설명, "홈으로" → /', () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "찾는 화면이 없어요" })).toBeInTheDocument();
    expect(screen.getByText("주소가 바뀌었거나 아직 준비 중인 화면이에요.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "홈으로" })).toHaveAttribute("href", "/");
  });

  it("공개 셸을 직접 그린다: 첫 링크 건너뛰기, 공개 헤더(로그인), main#main, 주 메뉴 없음", () => {
    render(<NotFound />);

    expect(screen.getAllByRole("link")[0]).toHaveTextContent("본문으로 건너뛰기");
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("본문·헤더 모두 셸 좌우 여백(SHELL_GUTTER, safe-area 포함)을 쓴다", () => {
    render(<NotFound />);

    expect(screen.getByRole("main")).toHaveClass(...SHELL_GUTTER.split(" "));
    expect(screen.getByRole("banner").firstElementChild).toHaveClass(...SHELL_GUTTER.split(" "));
  });
});

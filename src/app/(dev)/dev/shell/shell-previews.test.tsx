import { render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ShellErrorPreview, { generateMetadata as errorMetadata } from "./error/page";
import ShellLoadingPreview, { generateMetadata as loadingMetadata } from "./loading/page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  usePathname: () => "/dev/shell/loading",
}));

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  vi.unstubAllEnvs();
  document.documentElement.className = "";
});

const PREVIEWS = [
  ["loading", ShellLoadingPreview, loadingMetadata],
  ["error", ShellErrorPreview, errorMetadata],
] as const;

describe("/dev/shell/* 미리보기", () => {
  it.each(PREVIEWS)("%s: production에서는 페이지·메타데이터 모두 notFound(404)", (_name, Page, metadata) => {
    vi.stubEnv("NODE_ENV", "production");

    expect(() => Page()).toThrow("NOT_FOUND");
    expect(() => metadata()).toThrow("NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(2);
  });

  it("loading: 개발 환경에서 셸(헤더·주 메뉴) 안에 로딩 상태(role=status)", () => {
    render(<ShellLoadingPreview />);

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("status"));
  });

  it('error: 개발 환경에서 셸 안에 오류 화면(role=alert), "다시 시도" 버튼은 없음', () => {
    render(<ShellErrorPreview />);

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("alert"));
    expect(screen.queryByRole("button", { name: "다시 시도" })).toBeNull();
  });
});

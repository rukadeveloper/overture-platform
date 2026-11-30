import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KitGalleryPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

const CUT_STATUS_LABELS = [
  "모집 중",
  "배정됨",
  "러프",
  "선화",
  "채색",
  "완성",
  "검수 완료",
  "빈 구간",
  "규격 확인",
];

describe("KitGalleryPage (/dev/kit)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("production에서는 페이지와 메타데이터 모두 404로 끝난다", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(() => KitGalleryPage()).toThrow("NOT_FOUND");
    expect(() => generateMetadata()).toThrow("NOT_FOUND");
  });

  it("개발 환경 메타데이터는 검색 제외 제목을 돌려준다", () => {
    expect(generateMetadata()).toEqual({
      title: "kit 모음 (개발)",
      robots: { index: false },
    });
  });

  it("1단계 제목 kit 모음을 보여준다", () => {
    render(<KitGalleryPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "kit 모음" }),
    ).toBeInTheDocument();
  });

  it("컷 상태 9종을 라벨과 토큰 이름으로 모두 보여준다", () => {
    render(<KitGalleryPage />);

    const section = screen.getByRole("region", { name: "컷 상태" });
    for (const label of CUT_STATUS_LABELS) {
      expect(within(section).getByText(label)).toBeInTheDocument();
    }
    expect(within(section).getAllByRole("listitem")).toHaveLength(9);
    expect(within(section).getByText("--cut-alert")).toBeInTheDocument();
  });

  it("토큰 견본 6묶음이 목차 링크와 같은 id의 섹션으로 있다", () => {
    const { container } = render(<KitGalleryPage />);

    const toc = screen.getByRole("navigation", { name: "목차" });
    const links = within(toc).getAllByRole("link");
    expect(links).toHaveLength(6);

    for (const link of links) {
      const hash = link.getAttribute("href");
      expect(hash).toMatch(/^#[a-z-]+$/);
      const section = container.querySelector(`section${hash}`);
      expect(section).not.toBeNull();
      expect(section).toHaveAttribute("aria-labelledby", `${hash?.slice(1)}-title`);
    }
  });
});

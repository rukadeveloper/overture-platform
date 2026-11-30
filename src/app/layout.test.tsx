// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";

// next/font/local은 Next 컴파일러 변환이 있어야 실행된다. Vitest에서는 결과 객체만 흉내 낸다.
vi.mock("@/styles/fonts", () => ({
  pretendard: { variable: "font-pretendard-test", className: "x" },
}));

function renderHtmlTag(): string {
  const html = renderToStaticMarkup(
    <RootLayout>
      <p>x</p>
    </RootLayout>,
  );
  const htmlTag = html.match(/<html\b[^>]*>/)?.[0];
  if (!htmlTag) throw new Error(`<html> 태그를 찾지 못했습니다: ${html}`);
  return htmlTag;
}

const htmlClasses = () =>
  (renderHtmlTag().match(/\bclass="([^"]*)"/)?.[1] ?? "").split(/\s+/);

describe("RootLayout", () => {
  it("<html>의 언어는 한국어다", () => {
    expect(renderHtmlTag()).toContain('lang="ko"');
  });

  it("서버 HTML은 항상 다크다(<html>에 dark 클래스)", () => {
    expect(htmlClasses()).toContain("dark");
  });

  it("<html>에 Pretendard 변수 클래스와 dark가 함께 붙는다", () => {
    expect(htmlClasses()).toEqual(expect.arrayContaining(["font-pretendard-test", "dark"]));
  });
});

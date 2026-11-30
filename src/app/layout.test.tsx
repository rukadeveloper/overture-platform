// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "@/app/layout";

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

describe("RootLayout", () => {
  it("<html>의 언어는 한국어다", () => {
    expect(renderHtmlTag()).toContain('lang="ko"');
  });

  it("서버 HTML은 항상 다크다(<html>에 dark 클래스)", () => {
    const classAttr = renderHtmlTag().match(/\bclass="([^"]*)"/)?.[1] ?? "";
    expect(classAttr.split(/\s+/)).toContain("dark");
  });
});

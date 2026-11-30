import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProviderLogo } from "./ProviderLogo";

const SOURCE = readFileSync(path.resolve(process.cwd(), "src/features/auth/components/ProviderLogo.tsx"), "utf8");

describe("ProviderLogo", () => {
  it.each(["google", "discord", "kakao"] as const)("%s: 꾸밈 svg(aria-hidden, focusable=false)", (provider) => {
    const { container } = render(<ProviderLogo provider={provider} />);

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("data-provider-logo", provider);
  });

  it("X는 공식 자산 확인 전이라 로고를 그리지 않는다(TODO 결정 대기)", () => {
    const { container } = render(<ProviderLogo provider="x" />);

    expect(container).toBeEmptyDOMElement();
    expect(SOURCE).toMatch(/TODO\(결정 대기\)[\s\S]*X 브랜드 가이드 미확인/);
  });

  it("Discord·카카오 심볼은 currentColor(버튼 글자색)를 따른다", () => {
    for (const provider of ["discord", "kakao"] as const) {
      const { container } = render(<ProviderLogo provider={provider} />);
      expect(container.querySelector("svg"), provider).toHaveAttribute("fill", "currentColor");
    }
  });

  it("Google G는 공식 그라데이션을 브랜드 토큰으로만 그린다(단색 G 아님, 16진수 없음)", () => {
    const html = renderToStaticMarkup(<ProviderLogo provider="google" />);

    expect(html).toContain("conic-gradient(from 90deg");
    for (const token of ["red", "blue", "teal", "green", "lime", "yellow", "orange"]) {
      expect(html, token).toContain(`var(--brand-google-g-${token})`);
    }
    expect(html.match(/<ellipse/g)).toHaveLength(6);
    expect(html.match(/<filter /g)).toHaveLength(7);
    expect(html).not.toMatch(/fill="#|rgba?\(/i);
  });

  it("소스의 색 값은 currentColor·var(--brand-…)뿐이다(주석 밖 16진수·rgb 없음)", () => {
    const code = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(code).not.toMatch(/rgba?\(/i);
    const fills = [...code.matchAll(/\bfill="([^"]*)"/g)].map((m) => m[1]);
    expect(fills.filter((v) => !/^(?:currentColor|none|var\(--brand-[\w-]+\))$/.test(v))).toEqual([]);
  });

  it("출처 URL과 확인 날짜가 주석에 있다", () => {
    for (const url of [
      "https://developers.google.com/identity/branding-guidelines",
      "https://discord.com/branding",
      "https://developers.kakao.com/docs/ko/kakaologin/design-guide",
      "https://developers.kakao.com/tool/images/resource/preview/login-complete-ko.svg",
    ]) {
      expect(SOURCE, url).toContain(url);
    }
    expect(SOURCE).toContain("2026-12-01");
  });
});

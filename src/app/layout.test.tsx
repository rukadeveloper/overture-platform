// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RootLayout, { viewport } from "@/app/layout";
import { THEME_STORAGE_KEY, themeInitScript } from "@/lib/theme";

// next/font/local은 Next 컴파일러 변환이 있어야 실행된다. Vitest에서는 결과 객체만 흉내 낸다.
vi.mock("@/styles/fonts", () => ({
  pretendard: { variable: "font-pretendard-test", className: "x" },
}));

function renderDocument(): string {
  return renderToStaticMarkup(
    <RootLayout>
      <p>x</p>
    </RootLayout>,
  );
}

function renderHtmlTag(): string {
  const html = renderDocument();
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

  it("<html>에 suppressHydrationWarning(테마 스크립트가 클래스를 바꾸므로)", () => {
    const source = readFileSync(path.resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(source).toMatch(/suppressHydrationWarning/);
  });
});

describe("RootLayout viewport (기능 9)", () => {
  it("viewport-fit=cover — 하단 탭이 안전 영역(env(safe-area-inset-bottom))을 쓴다", () => {
    expect(viewport).toEqual({ width: "device-width", initialScale: 1, viewportFit: "cover" });
  });
});

describe("앱 아이콘 (기능 9)", () => {
  const appDir = path.resolve(process.cwd(), "src/app");

  it("create-next-app 기본 favicon.ico가 없고 icon.svg가 있다", () => {
    const files = readdirSync(appDir);
    expect(files).not.toContain("favicon.ico");
    expect(files).toContain("icon.svg");
  });

  it("icon.svg는 32px 정사각 SVG이고 스크립트·외부 참조가 없다", () => {
    const svg = readFileSync(path.join(appDir, "icon.svg"), "utf8");
    expect(svg).toMatch(/^<svg\b[^>]*viewBox="0 0 32 32"/);
    expect(svg).not.toMatch(/<script|href=|url\(/i);
  });
});

describe("RootLayout 테마 인라인 스크립트 (기능 8)", () => {
  const head = () => renderDocument().match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";

  it("<head> 안에 overture-theme 키를 담은 <script>가 있다", () => {
    const scripts = [...head().matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
    const themeScript = scripts.find(([, body]) => body.includes(THEME_STORAGE_KEY));
    expect(themeScript, head()).toBeDefined();
    expect(THEME_STORAGE_KEY).toBe("overture-theme");
  });

  it("스크립트 내용은 themeInitScript 상수 그대로다(이스케이프·변형 없음)", () => {
    expect(head()).toContain(`<script>${themeInitScript}</script>`);
  });

  it("스크립트는 <body>보다 앞(첫 페인트 전)에 있다", () => {
    const doc = renderDocument();
    expect(doc.indexOf(themeInitScript)).toBeGreaterThan(-1);
    expect(doc.indexOf(themeInitScript)).toBeLessThan(doc.indexOf("<body"));
  });

  it("ThemeSync는 서버 HTML에 아무것도 더하지 않는다(<body> 첫 자식은 페이지 내용)", () => {
    expect(renderDocument()).toMatch(/<body[^>]*><p>x<\/p>/);
  });

  it("dangerouslySetInnerHTML은 src 전체에서 layout.tsx 1곳, themeInitScript만 넣는다", () => {
    const files = listSourceFiles(path.resolve(process.cwd(), "src"));
    const rel = (file: string) => path.relative(process.cwd(), file).replace(/\\/g, "/");
    // 속성 형태(이름 뒤 `=`·`:`)를 모두 센다 — 모양이 달라 아래 값 추출에서 빠지는 사용도 잡도록
    const uses = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/dangerouslySetInnerHTML["']?\s*[=:]/g)].map(() => rel(file)),
    );
    const hits = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/dangerouslySetInnerHTML\s*=\s*\{([^}]*\})\}/g)].map(
        (m) => ({ file: rel(file), value: m[1].replace(/\s+/g, " ").trim() }),
      ),
    );
    expect(uses).toEqual(["src/app/layout.tsx"]);
    expect(hits).toEqual([{ file: "src/app/layout.tsx", value: "{ __html: themeInitScript }" }]);
  });
});

/** 테스트 파일을 뺀 src 아래 .ts·.tsx */
function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

// @vitest-environment node
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * next/font/local은 Next 컴파일러가 변환해야 실행되므로 여기서 fonts.ts를 import하지 않는다.
 * 소스 문자열과 실제 파일을 대조한다.
 */

const ROOT = process.cwd();
const STYLES_DIR = path.resolve(ROOT, "src/styles");
const FONT_DIR = path.resolve(STYLES_DIR, "fonts/pretendard");
const fontsSource = readFileSync(path.resolve(STYLES_DIR, "fonts.ts"), "utf8");
const globalsCss = readFileSync(path.resolve(STYLES_DIR, "globals.css"), "utf8");

const woff2Files = readdirSync(FONT_DIR).filter((name) => name.endsWith(".woff2"));

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.[cm]?[jt]sx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });
}

describe("Pretendard 폰트 파일", () => {
  it("src/styles/fonts/pretendard/에 woff2가 정확히 1개 있고 비어 있지 않은 WOFF2다", () => {
    expect(woff2Files).toHaveLength(1);
    const file = path.join(FONT_DIR, woff2Files[0]);
    expect(statSync(file).size).toBeGreaterThan(0);
    // WOFF2 시그니처 "wOF2"
    expect(readFileSync(file).subarray(0, 4).toString("latin1")).toBe("wOF2");
  });

  it("LICENSE.txt에 SIL OFL 전문과 저작권·예약 글꼴 이름이 있다", () => {
    const license = readFileSync(path.join(FONT_DIR, "LICENSE.txt"), "utf8");
    expect(license).toContain("SIL Open Font License");
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(license).toMatch(/Copyright \(c\) 2021, Kil Hyung-jin/);
    expect(license).toContain("Reserved Font Name Pretendard");
  });

  it("fonts.ts 주석의 SHA-256이 실제 파일 해시와 같다", () => {
    const recorded = fontsSource.match(/SHA-256:\s*([0-9a-f]{64})/)?.[1];
    expect(recorded).toBeDefined();
    const actual = createHash("sha256")
      .update(readFileSync(path.join(FONT_DIR, woff2Files[0])))
      .digest("hex");
    expect(actual).toBe(recorded);
  });
});

describe("fonts.ts의 localFont 설정", () => {
  it("src 경로가 실제 폰트 파일을 가리킨다(fonts.ts 기준 상대 경로)", () => {
    const src = fontsSource.match(/\bsrc:\s*"([^"]+)"/)?.[1];
    expect(src).toBe(`./fonts/pretendard/${woff2Files[0]}`);
    expect(statSync(path.resolve(STYLES_DIR, src!)).isFile()).toBe(true);
  });

  it("next/font/local을 쓰고 가변 굵기 범위·대체 글꼴·CSS 변수를 지정한다", () => {
    expect(fontsSource).toMatch(/from "next\/font\/local"/);
    expect(fontsSource).toMatch(/weight:\s*"45 920"/);
    expect(fontsSource).toMatch(/fallback:\s*\["Malgun Gothic", "system-ui", "sans-serif"\]/);
    expect(fontsSource).toMatch(/variable:\s*"--font-pretendard"/);
  });

  it("globals.css가 fonts.ts와 같은 CSS 변수 이름을 참조한다", () => {
    const variable = fontsSource.match(/variable:\s*"(--[\w-]+)"/)?.[1];
    expect(globalsCss).toContain(`var(${variable})`);
  });

  it("src/ 어디에서도 next/font/google을 쓰지 않는다(빌드 때 네트워크 불필요)", () => {
    const offenders = listSourceFiles(path.resolve(ROOT, "src"))
      .filter((file) => readFileSync(file, "utf8").includes("next/font/google"))
      .map((file) => path.relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});

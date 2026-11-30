// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * docs/design/DESIGN.md(기준)와 src/styles/globals.css(구현)를 대조한다.
 * DESIGN의 값을 바꾸면 globals.css도 같이 바꿔야 이 테스트가 통과한다.
 */

const ROOT = process.cwd();
const DESIGN_PATH = path.resolve(ROOT, "docs/design/DESIGN.md");
const CSS_PATH = path.resolve(ROOT, "src/styles/globals.css");
const SRC_DIR = path.resolve(ROOT, "src");

const design = readFileSync(DESIGN_PATH, "utf8").replace(/\r\n/g, "\n");
const css = readFileSync(CSS_PATH, "utf8").replace(/\r\n/g, "\n");

// ─── DESIGN.md 읽기 ────────────────────────────────────────────────

const tableRows = (text: string) =>
  text.split("\n").filter((line) => line.trimStart().startsWith("|"));

/** "## 3." 같은 제목부터 다음 같은 수준 제목 전까지 */
function section(heading: string, level = "## "): string {
  const lines = design.split("\n");
  const start = lines.findIndex((l) => l.startsWith(heading));
  if (start < 0) throw new Error(`DESIGN.md에서 "${heading}" 절을 찾지 못했습니다`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith(level));
  return rest.slice(0, end < 0 ? undefined : end).join("\n");
}

type ColorRow = { name: string; dark: string; light: string };

/** `--이름`과 16진수 두 개가 있는 표 행(첫 값 다크, 둘째 값 라이트) */
function readColorRows(): ColorRow[] {
  const rows: ColorRow[] = [];
  for (const row of tableRows(design)) {
    const name = row.match(/`(--[\w-]+)`/)?.[1];
    const hexes = row.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    if (!name || hexes.length === 0) continue;
    if (hexes.length !== 2) {
      throw new Error(`색 표 행에는 16진수가 다크·라이트 2개여야 합니다: ${row}`);
    }
    rows.push({ name, dark: hexes[0], light: hexes[1] });
  }
  return rows;
}

/** 1-3 대비 보장 쌍: | `--글자` | `--배경`, `--배경` | */
function readContrastPairs(): Array<[fg: string, bg: string]> {
  const pairs: Array<[string, string]> = [];
  for (const row of tableRows(section("### 1-3.", "#"))) {
    const cells = row.split("|").slice(1, -1);
    if (cells.length < 2) continue;
    const fg = cells[0].match(/`(--[\w-]+)`/)?.[1];
    const bgs = [...cells[1].matchAll(/`(--[\w-]+)`/g)].map((m) => m[1]);
    if (!fg) continue;
    for (const bg of bgs) pairs.push([fg, bg]);
  }
  return pairs;
}

/** 3·4절처럼 | `--이름` | 값 | … 형식의 표 */
function readValueRows(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of tableRows(text)) {
    const cells = row.split("|").slice(1, -1).map((c) => c.trim());
    const name = cells[0]?.match(/^`(--[\w-]+)`$/)?.[1];
    if (!name) continue;
    map.set(name, cells[1].replace(/^`|`$/g, "").trim());
  }
  return map;
}

// ─── globals.css 읽기 ──────────────────────────────────────────────

type Block = { selector: string; body: string };

/** 최상위 규칙 블록만 나눈다(@layer 안쪽 중첩은 body에 그대로 둔다). */
function topLevelBlocks(source: string): Block[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: Block[] = [];
  let depth = 0;
  let selectorStart = 0;
  let bodyStart = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") {
      if (depth === 0) bodyStart = i + 1;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const selector = text
          .slice(selectorStart, bodyStart - 1)
          .split(";")
          .pop()!
          .trim();
        blocks.push({ selector, body: text.slice(bodyStart, i) });
        selectorStart = i + 1;
      }
    } else if (ch === ";" && depth === 0) {
      selectorStart = i + 1;
    }
  }
  return blocks;
}

function declarations(body: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    map.set(m[1], m[2].trim().replace(/\s+/g, " "));
  }
  return map;
}

const blocks = topLevelBlocks(css);
const selectorsOf = (b: Block) => b.selector.split(",").map((s) => s.trim());
const blockBody = (selector: string) => {
  const found = blocks.filter((b) => b.selector === selector);
  if (found.length !== 1) {
    throw new Error(`globals.css에 "${selector}" 블록이 ${found.length}개 있습니다`);
  }
  return found[0].body;
};

/**
 * <html>에 적용되는 사용자 정의 속성(소스 순서대로 덮어씀).
 * 라이트: :root를 포함하는 블록. 다크: :root 또는 .dark를 포함하는 블록.
 */
function modeVars(mode: "light" | "dark"): Map<string, string> {
  const wanted = mode === "light" ? [":root"] : [":root", ".dark"];
  const vars = new Map<string, string>();
  for (const b of blocks) {
    if (!selectorsOf(b).some((s) => wanted.includes(s))) continue;
    for (const [k, v] of declarations(b.body)) vars.set(k, v);
  }
  return vars;
}

const MODES = { dark: modeVars("dark"), light: modeVars("light") } as const;
const themeStatic = declarations(blockBody("@theme"));
const themeInline = declarations(blockBody("@theme inline"));

// ─── 색 계산 (WCAG 2.x) ────────────────────────────────────────────

function resolve(vars: Map<string, string>, name: string, seen: string[] = []): string {
  if (seen.includes(name)) throw new Error(`순환 참조: ${[...seen, name].join(" → ")}`);
  const value = vars.get(name);
  if (value === undefined) throw new Error(`정의되지 않은 변수: ${name}`);
  const ref = value.match(/^var\((--[\w-]+)\)$/)?.[1];
  return ref ? resolve(vars, ref, [...seen, name]) : value;
}

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace(/^#/, "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`불투명 16진수 색이 아닙니다: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ─── 하드코딩 색상 검사기 ──────────────────────────────────────────

const PALETTE =
  "slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const COLOR_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: "16진수 색", re: /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi },
  { label: "색 함수", re: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/gi },
  {
    label: "Tailwind 기본 팔레트",
    re: new RegExp(
      `\\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|shadow|divide|placeholder|caret|accent)-(?:white|black|(?:${PALETTE})-\\d{2,3})\\b`,
      "g",
    ),
  },
];

function findColorLiterals(line: string): string[] {
  return COLOR_PATTERNS.flatMap(({ re }) => [...line.matchAll(re)].map((m) => m[0]));
}

const TOKEN_DEFINITION_LINE = /^\s*--[\w-]+\s*:/;

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    if (!/\.(?:[cm]?[jt]sx?|css)$/.test(entry.name)) return [];
    if (/\.test\.[^.]+$/.test(entry.name)) return [];
    return [full];
  });
}

// ─── 테스트 ────────────────────────────────────────────────────────

const EXPECTED_COLOR_TOKENS = [
  "--background",
  "--surface",
  "--surface-raised",
  "--foreground",
  "--muted-foreground",
  "--border",
  "--primary",
  "--primary-foreground",
  "--accent-cyan",
  "--accent-pink",
  "--accent-amber",
  "--destructive",
] as const;

const CUT_STATUSES = [
  "open",
  "assigned",
  "rough",
  "lineart",
  "color",
  "done",
  "approved",
  "empty",
  "alert",
] as const;

describe("DESIGN.md ↔ globals.css 색 토큰", () => {
  const rows = readColorRows();

  it("DESIGN 1-1(12개)·1-2(9개) 표에서 21개 토큰을 모두 읽는다", () => {
    expect(rows.map((r) => r.name).sort()).toEqual(
      [...EXPECTED_COLOR_TOKENS, ...CUT_STATUSES.map((s) => `--cut-${s}`)].sort(),
    );
  });

  it.each(["dark", "light"] as const)("%s 모드 값이 DESIGN 표와 같다", (mode) => {
    const mismatches = rows
      .map((row) => ({ row, actual: MODES[mode].get(row.name) }))
      .filter(({ row, actual }) => actual?.toLowerCase() !== row[mode].toLowerCase())
      .map(({ row, actual }) => `${row.name}: DESIGN ${row[mode]} / CSS ${actual ?? "(없음)"}`);
    expect(mismatches).toEqual([]);
  });

  it("다크 값은 .dark 블록, 라이트 값은 :root 블록에 직접 정의한다", () => {
    const dark = declarations(blockBody(".dark"));
    const light = declarations(blockBody(":root"));
    const missing = rows.flatMap((r) => [
      ...(dark.has(r.name) ? [] : [`.dark ${r.name}`]),
      ...(light.has(r.name) ? [] : [`:root ${r.name}`]),
    ]);
    expect(missing).toEqual([]);
  });
});

describe("DESIGN.md ↔ globals.css 타이포·형태·모션", () => {
  it("text-* 6종의 크기/줄 높이/굵기가 DESIGN 2절과 같다", () => {
    const typeRows = tableRows(section("## 2."))
      .map((row) => row.match(/^\|\s*`text-(\w+)`\s*\|\s*(\d+)\/(\d+)px,\s*(\d+)/))
      .filter((m): m is RegExpMatchArray => m !== null);
    expect(typeRows.map((m) => m[1])).toEqual([
      "display",
      "title",
      "heading",
      "body",
      "caption",
      "tag",
    ]);

    const remToPx = (v: string | undefined) => {
      const m = v?.match(/^([\d.]+)rem$/);
      return m ? Number(m[1]) * 16 : NaN;
    };
    for (const [, name, size, lineHeight, weight] of typeRows) {
      const label = `--text-${name}`;
      expect(remToPx(themeStatic.get(label)), label).toBe(Number(size));
      expect(remToPx(themeStatic.get(`${label}--line-height`)), `${label}--line-height`).toBe(
        Number(lineHeight),
      );
      expect(themeStatic.get(`${label}--font-weight`), `${label}--font-weight`).toBe(weight);
    }
  });

  it("반경·그림자 값이 DESIGN 3절과 같고, 반경은 calc가 아닌 리터럴이다", () => {
    const values = readValueRows(section("## 3."));
    expect([...values.keys()]).toEqual(
      expect.arrayContaining(["--radius-sm", "--radius-md", "--radius-lg", "--radius-pill"]),
    );
    expect(themeInline.get("--radius-sm")).toBe("6px");
    expect(themeInline.get("--radius-md")).toBe("12px");
    expect(themeInline.get("--radius-lg")).toBe("20px");
    expect(themeInline.get("--radius-pill")).toBe("999px");
    for (const name of ["--radius-sm", "--radius-md", "--radius-lg", "--radius-pill"]) {
      expect(themeInline.get(name), name).toBe(values.get(name));
    }
    expect(themeStatic.get("--shadow-card")).toBe(values.get("--shadow-card"));
    expect(MODES.light.get("--glow-primary")).toBe(values.get("--glow-primary"));
    expect(MODES.dark.get("--glow-primary")).toBe(values.get("--glow-primary"));
    expect(themeInline.get("--shadow-glow")).toBe("var(--glow-primary)");
  });

  it("shadcn 기준값 --radius는 12px이다(DESIGN 3절)", () => {
    expect(MODES.light.get("--radius")).toBe("12px");
    expect(MODES.dark.get("--radius")).toBe("12px");
  });

  it("모션 값이 DESIGN 4절과 같다", () => {
    const values = readValueRows(section("## 4."));
    expect(themeStatic.get("--ease-out")).toBe(values.get("--ease-out"));
    for (const name of ["--dur-fast", "--dur-base", "--dur-slow"]) {
      expect(values.get(name), `DESIGN ${name}`).toBeDefined();
      expect(MODES.light.get(name), name).toBe(values.get(name));
      expect(MODES.dark.get(name), name).toBe(values.get(name));
    }
  });
});

describe("@theme inline 등록", () => {
  it("표면·강조색과 컷 상태 9종이 CSS 변수 참조로 등록되어 있다", () => {
    const names = [
      "surface",
      "surface-raised",
      "accent-cyan",
      "accent-pink",
      "accent-amber",
      ...CUT_STATUSES.map((s) => `cut-${s}`),
    ];
    const missing = names.filter(
      (n) => themeInline.get(`--color-${n}`) !== `var(--${n})`,
    );
    expect(missing).toEqual([]);
  });

  it("shadcn 변수는 모두 다른 토큰을 var()로 가리킨다(색을 새로 정하지 않는다)", () => {
    const shadcnVars = [
      "--card",
      "--card-foreground",
      "--popover",
      "--popover-foreground",
      "--secondary",
      "--secondary-foreground",
      "--muted",
      "--accent",
      "--accent-foreground",
      "--input",
      "--ring",
      ...[1, 2, 3, 4, 5].map((n) => `--chart-${n}`),
      "--sidebar",
      "--sidebar-foreground",
      "--sidebar-primary",
      "--sidebar-primary-foreground",
      "--sidebar-accent",
      "--sidebar-accent-foreground",
      "--sidebar-border",
      "--sidebar-ring",
    ];
    for (const mode of ["dark", "light"] as const) {
      const bad = shadcnVars.filter((v) => !/^var\(--[\w-]+\)$/.test(MODES[mode].get(v) ?? ""));
      expect(bad, mode).toEqual([]);
    }
    expect(resolve(MODES.dark, "--secondary")).toBe(resolve(MODES.dark, "--surface-raised"));
    expect(resolve(MODES.light, "--secondary")).toBe(resolve(MODES.light, "--surface"));
    expect(resolve(MODES.dark, "--ring")).toBe(resolve(MODES.dark, "--primary"));
  });

  it.each(["--font-sans", "--font-heading"])(
    "%s는 next/font 변수(--font-pretendard)로 시작하고 DESIGN 2절 대체 글꼴이 뒤따른다",
    (name) => {
      const fallback = section("## 2.").match(/대체 `([^`]+)`/)?.[1];
      expect(fallback, "DESIGN 2절 대체 글꼴").toBe('"Malgun Gothic", system-ui, sans-serif');
      expect(themeInline.get(name)).toBe(`var(--font-pretendard), ${fallback}`);
    },
  );

  it("글꼴 변수는 자기 자신이나 서로를 참조하지 않는다(순환 참조 금지, PR #4 권고 1)", () => {
    const fontVars = [...themeInline.entries()].filter(([k]) => k.startsWith("--font-"));
    expect(fontVars.map(([k]) => k).sort()).toEqual(["--font-heading", "--font-sans"]);
    for (const [name, value] of fontVars) {
      expect(value, name).not.toMatch(/var\(--font-(?:sans|heading)\b/);
    }
  });

  it("시스템 테마 설정(prefers-color-scheme)을 따르지 않는다", () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});

describe("대비 보장 쌍 (DESIGN 1-3, 4.5:1 이상)", () => {
  const pairs = readContrastPairs();

  it("DESIGN 1-3 표에서 최소 9쌍을 읽는다", () => {
    expect(pairs).toEqual(
      expect.arrayContaining([
        ["--foreground", "--background"],
        ["--foreground", "--surface"],
        ["--foreground", "--surface-raised"],
        ["--muted-foreground", "--background"],
        ["--muted-foreground", "--surface"],
        ["--muted-foreground", "--surface-raised"],
        ["--primary-foreground", "--primary"],
        ["--destructive", "--background"],
        ["--destructive", "--surface"],
      ]),
    );
  });

  it.each(["dark", "light"] as const)("%s 모드의 모든 쌍이 4.5:1 이상이다", (mode) => {
    const failures = pairs
      .map(([fg, bg]) => ({
        fg,
        bg,
        ratio: contrast(resolve(MODES[mode], fg), resolve(MODES[mode], bg)),
      }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(
        ({ fg, bg, ratio }) =>
          `${mode === "dark" ? "다크" : "라이트"} ${fg.slice(2)}/${bg.slice(2)} ${ratio.toFixed(2)}`,
      );
    expect(failures).toEqual([]);
  });

  it("대비 계산이 WCAG 기준값과 맞다(흰색/검정 21:1, 같은 색 1:1)", () => {
    expect(contrast("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#7350F5", "#7350F5")).toBe(1);
  });
});

describe("하드코딩 색상 0건 (src/, 테스트 파일 제외)", () => {
  it("검사기는 색 리터럴과 팔레트 클래스를 잡고 토큰 클래스는 통과시킨다", () => {
    for (const bad of ["#1A1433", "rgb(1 2 3)", "bg-zinc-900", "text-white", "hover:border-mauve-300"]) {
      expect(findColorLiterals(`x ${bad} y`), bad).not.toEqual([]);
    }
    for (const ok of ["bg-accent-cyan", "text-cut-done", 'href="#main"', "text-display", "shadow-glow"]) {
      expect(findColorLiterals(`x ${ok} y`), ok).toEqual([]);
    }
  });

  it("검사 대상 파일을 실제로 읽는다", () => {
    const files = listSourceFiles(SRC_DIR).map((f) => path.relative(ROOT, f).replace(/\\/g, "/"));
    expect(files).toEqual(
      expect.arrayContaining(["src/styles/globals.css", "src/app/layout.tsx", "src/lib/utils.ts"]),
    );
    expect(files.some((f) => f.includes(".test."))).toBe(false);
  });

  it("토큰 정의 줄(globals.css의 --이름: 값;) 밖에서 색 리터럴이 0건이다", () => {
    const violations: string[] = [];
    for (const file of listSourceFiles(SRC_DIR)) {
      const isTokenFile = path.resolve(file) === CSS_PATH;
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, i) => {
        if (isTokenFile && TOKEN_DEFINITION_LINE.test(line)) return;
        for (const hit of findColorLiterals(line)) {
          violations.push(`${path.relative(ROOT, file).replace(/\\/g, "/")}:${i + 1}: ${hit}`);
        }
      });
    }
    expect(violations, violations.join("\n")).toEqual([]);
  });
});

// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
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

/** "## 3." 같은 제목부터 끝 제목(`level`로 시작하거나 정규식에 맞는 줄) 전까지 */
function section(heading: string, level: string | RegExp = "## "): string {
  const lines = design.split("\n");
  const start = lines.findIndex((l) => l.startsWith(heading));
  if (start < 0) throw new Error(`DESIGN.md에서 "${heading}" 절을 찾지 못했습니다`);
  const rest = lines.slice(start + 1);
  const isEnd = (l: string) => (typeof level === "string" ? l.startsWith(level) : level.test(l));
  const end = rest.findIndex(isEnd);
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

/**
 * 1-3 대비 보장 쌍: | `--글자` | `--배경`, `--배경` |
 * - "text": 1-3 첫 표(글자, 4.5:1). 1-3 안의 첫 "####" 소제목 전까지.
 * - "non-text": 1-3의 "#### 글자 외 요소" 소제목 아래 표(포커스 표시, 3:1).
 */
function readContrastPairs(kind: "text" | "non-text"): Array<[fg: string, bg: string]> {
  // 1-3의 끝은 다음 "#", "##", "###" 제목이다("####" 소제목은 1-3 안에 있다).
  const lines = section("### 1-3.", /^#{1,3} /).split("\n");
  const sub = lines.findIndex((l) => l.startsWith("#### 글자 외 요소"));
  if (sub < 0) throw new Error('DESIGN 1-3에서 "#### 글자 외 요소" 소제목을 찾지 못했습니다');
  const firstSub = lines.findIndex((l) => l.startsWith("#### "));
  const text =
    kind === "text"
      ? lines.slice(0, firstSub).join("\n")
      : (() => {
          const rest = lines.slice(sub + 1);
          const end = rest.findIndex((l) => l.startsWith("#### "));
          return rest.slice(0, end < 0 ? undefined : end).join("\n");
        })();
  const pairs: Array<[string, string]> = [];
  for (const row of tableRows(text)) {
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

/** Tailwind v4에서 색을 받는 유틸리티 접두어(border·inset-ring 등 방향·변형 포함). 긴 것을 먼저 둔다. */
const COLOR_UTILITY_PREFIXES = [
  "ring-offset",
  "inset-ring",
  "inset-shadow",
  "drop-shadow",
  "text-shadow",
  "border-[xytrblse]",
  "bg",
  "text",
  "border",
  "ring",
  "outline",
  "fill",
  "stroke",
  "from",
  "via",
  "to",
  "decoration",
  "shadow",
  "divide",
  "placeholder",
  "caret",
  "accent",
].join("|");

/** CSS 이름 색(CSS Color 4). transparent·currentColor·시스템 색(Canvas 등)은 색 값을 정하지 않으므로 뺀다. */
const CSS_NAMED_COLORS =
  "aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen";

/** 색을 받는 CSS 속성(및 JS 스타일 객체 키). 값 안에 이름 색이 있으면 잡는다. */
const COLOR_PROPERTIES =
  "color|background(?:-color)?|backgroundColor|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|borderColor|outline(?:-color)?|outlineColor|fill|stroke|(?:box|text)-shadow|boxShadow|textShadow|caret-color|accent-color|(?:text-decoration|column-rule)(?:-color)?|stop-color|flood-color|lighting-color";

/** 색을 받는 JSX·SVG 속성(대소문자 무시). `stop-color`·`stopColor`처럼 두 표기를 모두 받는다. */
const COLOR_ATTRIBUTES =
  "color|fill|stroke|bgcolor|stop-?color|flood-?color|lighting-?color";

/** 속성 중괄호 식의 앞부분: 바깥 `}` 전까지, 짝 맞는 중괄호 묶음은 두 단계까지 통째로 건너뛴다(게으른 반복). */
const BRACE_GROUP_1 = "\\{[^{}]*\\}";
const BRACE_GROUP_2 = `\\{(?:[^{}]|${BRACE_GROUP_1})*\\}`;
const ATTRIBUTE_EXPRESSION_BODY = `(?:[^{}]|${BRACE_GROUP_2})*?`;

const COLOR_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: "16진수 색", re: /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi },
  // color-mix()는 토큰끼리 섞을 때만 쓰이고, 안에 리터럴이 있으면 다른 패턴이 잡으므로 넣지 않는다.
  { label: "색 함수", re: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(/gi },
  {
    // 단어 경계(\b)로 시작하므로 접두어 뒤쪽 일부(예: inset-ring-… 안의 ring-…)도 잡는다.
    label: "Tailwind 기본 팔레트",
    re: new RegExp(
      `\\b(?:${COLOR_UTILITY_PREFIXES})-(?:white|black|(?:${PALETTE})-\\d{2,3})\\b`,
      "g",
    ),
  },
  {
    // bg-(--color-red-500), bg-[var(--color-red-500)], var(--color-white) 처럼 팔레트 변수를 직접 참조
    label: "Tailwind 팔레트 변수",
    re: new RegExp(`--color-(?:white|black|(?:${PALETTE})-\\d{2,3})(?![\\w-])`, "g"),
  },
  {
    // 값은 `;`·중괄호에서 끝나고, 한 줄 객체의 다음 키(`, tone:`)로 넘어가지 않는다(PR #12 권고 1 — 오탐).
    // `, inset 0 0 white`처럼 콜론 없는 쉼표 뒤(그림자 여러 개)는 같은 값으로 본다.
    label: "CSS 이름 색",
    re: new RegExp(
      `(?<![\\w-])(?:${COLOR_PROPERTIES})["']?\\s*:\\s*(?:(?!,\\s*["']?[A-Za-z_$][\\w$-]*["']?\\s*:)[^;{}])*?(?<![\\w-])(?:${CSS_NAMED_COLORS})(?![\\w-])`,
      "gi",
    ),
  },
  {
    // JSX·SVG 속성: color="red", fill="white", stroke={"black"}, stopColor='gold' (PR #12 권고 1 — 미탐).
    // 중괄호 식 안의 따옴표 이름 색도 잡는다: fill={on ? "white" : "none"} (PR #13 권고 1). 식은 바깥 중괄호에서 끝난다.
    // 식 안의 짝 맞는 중괄호는 두 단계까지 건너뛴다: fill={cn({ a: b }, "white")}, fill={f({ a: { b } }, "white")}
    // (PR #13 이월). 각 단계의 두 갈래(중괄호 아닌 글자 / 짝 맞는 중괄호 묶음)는 첫 글자로 갈려 역추적이 겹치지 않는다.
    // currentColor·none·var(--…)는 이름 색 목록에 없으므로 통과한다.
    label: "속성 이름 색",
    re: new RegExp(
      `(?<![\\w-])(?:${COLOR_ATTRIBUTES})\\s*=\\s*(?:\\{${ATTRIBUTE_EXPRESSION_BODY})?["'\`]\\s*(?:${CSS_NAMED_COLORS})\\s*["'\`]`,
      "gi",
    ),
  },
  {
    // Tailwind 임의 값·임의 속성 안의 이름 색: bg-[white], text-[red], [--x:white], shadow-[0_0_0_2px_white].
    // 대괄호 안에서 `[`·`_`·`:`·`,`·`(` 뒤, `]`·`_`·`,`·`)` 앞에 오는 이름 색만 잡는다.
    // `tan(`처럼 뒤에 괄호가 붙은 CSS 함수, `data-[state=open]`의 `=` 뒤 값은 잡지 않는다.
    label: "임의 값 이름 색",
    re: new RegExp(
      `[\\w-]*\\[[^\\]\\s]*?(?<=[\\[_:,(])(?:${CSS_NAMED_COLORS})(?=[\\]_,)])[^\\]\\s]*\\]`,
      "gi",
    ),
  },
];

function findColorLiterals(line: string): string[] {
  return COLOR_PATTERNS.flatMap(({ re }) => [...line.matchAll(re)].map((m) => m[0]));
}

const blank = (s: string) => s.replace(/[^\n]/g, " ");

/**
 * CSS 주석(슬래시·별표로 열고 별표·슬래시로 닫는 블록)을 같은 길이의 공백으로 바꾼다(줄바꿈은 남겨 줄 번호 유지).
 * CSS에는 `//` 주석이 없고(`url(//…)`), 따옴표 문자열 안의 `/*`는 주석이 아니다.
 * 알려진 한계(PR #13 권고 2): 따옴표 없는 `url(a/*b)` 안의 `/*`는 주석 시작으로 본다(CSS 문법상 url 토큰 안이라
 * 주석이 아니지만 이 스캐너는 url 토큰을 구분하지 않는다). 그 뒤 코드가 닫는 별표·슬래시까지 검사에서 빠지므로,
 * CSS에 이런 url이 생기면 따옴표로 감싸거나 이 스캐너를 보강한다. 현재 src의 CSS에는 없다.
 */
function stripCssComments(source: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;
  while (i < source.length) {
    const ch = source[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < source.length) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote || ch === "\n") quote = null;
      i += 1;
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end < 0 ? source.length : end + 2;
      out += blank(source.slice(i, stop));
      i = stop;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    out += ch;
    i += 1;
  }
  return out;
}

const SCRIPT_KIND: Record<string, ts.ScriptKind> = {
  ".ts": ts.ScriptKind.TS,
  ".mts": ts.ScriptKind.TS,
  ".cts": ts.ScriptKind.TS,
  ".tsx": ts.ScriptKind.TSX,
  ".js": ts.ScriptKind.JS,
  ".mjs": ts.ScriptKind.JS,
  ".cjs": ts.ScriptKind.JS,
  ".jsx": ts.ScriptKind.JSX,
};

/**
 * JS/TS 주석을 같은 길이의 공백으로 바꾼다. 손으로 짠 토크나이저 대신 TypeScript 파서로 소스를 읽는다.
 * 1. 모든 노드 시작 위치(node.pos)에서 그 앞 공백(trivia)의 주석 범위를 모은다(같은 줄 trailing + 줄바꿈 뒤 leading).
 *    파일 끝 토큰처럼 자식이 JSDoc뿐인 노드도 있어 잎 노드만이 아니라 모든 노드에서 모은다.
 * 2. 노드 위치는 trivia가 아닌 곳을 가리킬 수도 있다 — JSX 요소·프래그먼트의 자식 목록(SyntaxList)은 첫 JsxText와
 *    시작 위치가 같아서, 그 글자가 `//`·`/*`로 시작하면 trivia 스캔이 글자를 주석으로 읽는다(PR #13 리뷰 차단 1).
 *    그래서 잎 토큰이 차지하는 글자 범위(JsxText는 pos부터, 그 밖의 토큰은 getStart부터 end까지)를 표시해 두고,
 *    **토큰 글자 안에서 시작하는 주석 범위는 버린다.** 실제 주석은 토큰 사이 trivia에만 있으므로 잃는 것이 없다.
 * 결과: 문자열·템플릿·정규식 리터럴(예: 슬래시 뒤에 별표가 오는 패턴)과 JSX 글자(첫 자식 포함) 안의 `//`·`/*`는
 * 주석으로 보지 않는다. JSDoc 노드는 주석 안쪽이라 방문하지 않는다(그 범위는 바깥 노드 앞 주석으로 지워진다).
 */
function stripScriptComments(source: string, fileName: string): string {
  const kind = SCRIPT_KIND[path.extname(fileName)] ?? ts.ScriptKind.TSX;
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const ranges: ts.CommentRange[] = [];
  const inToken = new Uint8Array(source.length);
  const visit = (node: ts.Node) => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const isJsxText =
      node.kind === ts.SyntaxKind.JsxText || node.kind === ts.SyntaxKind.JsxTextAllWhiteSpaces;
    const children = isJsxText ? [] : node.getChildren(sf);
    if (children.length === 0) {
      inToken.fill(1, isJsxText ? node.pos : node.getStart(sf), node.end);
    }
    if (!isJsxText) {
      ranges.push(
        ...(ts.getTrailingCommentRanges(source, node.pos) ?? []),
        ...(ts.getLeadingCommentRanges(source, node.pos) ?? []),
      );
    }
    children.forEach(visit);
  };
  visit(sf);
  let out = source;
  for (const { pos, end } of ranges) {
    if (inToken[pos]) continue; // 토큰 글자(JSX 글자 등) 안에서 시작 — 주석이 아니다
    out = out.slice(0, pos) + blank(out.slice(pos, end)) + out.slice(end);
  }
  return out;
}

/**
 * 주석을 지운 소스. 주석 안의 문구는 색 검사 대상이 아니다(PR #12 권고 1 — 오탐).
 * 스크립트는 파서가 trivia에서 찾은 주석만, CSS는 `/* … *\/` 블록만 지운다. 각 방식의 한계는 함수 주석에 적었다.
 * 파서가 읽지 못하는 깨진 코드는 tsc가 먼저 막는다.
 */
function stripComments(source: string, kind: "css" | "script", fileName = "source.tsx"): string {
  return kind === "css" ? stripCssComments(source) : stripScriptComments(source, fileName);
}

/** 파일 전체를 검사해 `줄번호: 찾은 문자열` 목록을 돌려준다. 주석은 건너뛴다. */
function scanSource(
  source: string,
  kind: "css" | "script",
  isTokenFile = false,
  fileName = "source.tsx",
): string[] {
  return stripComments(source.replace(/\r\n/g, "\n"), kind, fileName)
    .split("\n")
    .flatMap((line, i) => scanLine(line, isTokenFile).map((hit) => `${i + 1}: ${hit}`));
}

/** 사용자 정의 속성 선언(`--이름: 값;`). 토큰 파일에서는 이 부분만 지우고 같은 줄의 나머지는 검사한다. */
const TOKEN_DEFINITION = /--[\w-]+\s*:[^;{}]*;?/g;

/** 한 줄에서 색 리터럴을 찾는다. 토큰 파일(globals.css)은 사용자 정의 속성 선언만 건너뛴다. */
function scanLine(line: string, isTokenFile: boolean): string[] {
  return findColorLiterals(isTokenFile ? line.replace(TOKEN_DEFINITION, " ") : line);
}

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
  "--focus-ring",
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

/** DESIGN 1-4 외부 브랜드 색(P2 기능 6, 결정 4 A안 — 소셜 로그인 버튼 전용). X는 미확정이라 토큰 없음 */
const BRAND_TOKENS = [
  "--brand-kakao-bg",
  "--brand-kakao-fg",
  "--brand-google-bg",
  "--brand-google-fg",
  "--brand-google-border",
  "--brand-discord-bg",
  "--brand-discord-fg",
  "--brand-google-g-red",
  "--brand-google-g-red-2",
  "--brand-google-g-blue",
  "--brand-google-g-teal",
  "--brand-google-g-green",
  "--brand-google-g-lime",
  "--brand-google-g-yellow",
  "--brand-google-g-yellow-2",
  "--brand-google-g-orange",
  "--brand-google-g-pink",
] as const;

/** 브랜드 색 클래스(`bg-brand-*` 등)·변수를 쓸 수 있는 파일 — 소셜 로그인 버튼과 로고뿐 */
const BRAND_COLOR_ALLOWED_FILES = [
  "src/styles/globals.css",
  "src/features/auth/components/LoginProviderList.tsx",
  "src/features/auth/components/ProviderLogo.tsx",
];

describe("DESIGN.md ↔ globals.css 색 토큰", () => {
  const rows = readColorRows();

  it("DESIGN 1-1(13개)·1-2(9개)·1-4(17개) 표에서 39개 토큰을 모두 읽는다", () => {
    expect(rows.map((r) => r.name).sort()).toEqual(
      [...EXPECTED_COLOR_TOKENS, ...CUT_STATUSES.map((s) => `--cut-${s}`), ...BRAND_TOKENS].sort(),
    );
  });

  it("1-4 브랜드 색: X는 미확정 행(16진수 없음)이고, 버튼 배경·글자는 Tailwind 색으로 등록돼 있다", () => {
    const xRow = tableRows(section("### 1-4.", /^#{1,3} /)).find((r) => /^\|\s*X\s*\|/.test(r));
    expect(xRow, "DESIGN 1-4에 X 행").toBeDefined();
    expect(xRow).toMatch(/미확정/);
    expect(xRow).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/--brand-x\b/);
    for (const name of ["kakao-bg", "kakao-fg", "google-bg", "google-fg", "google-border", "discord-bg", "discord-fg"]) {
      expect(themeInline.get(`--color-brand-${name}`), name).toBe(`var(--brand-${name})`);
    }
  });

  it("브랜드 색은 소셜 로그인 버튼·로고 파일에서만 쓴다(오버추어 화면의 다른 곳에 쓰지 않음)", () => {
    const offenders = listSourceFiles(SRC_DIR)
      .map((f) => path.relative(ROOT, f).replace(/\\/g, "/"))
      .filter((f) => !BRAND_COLOR_ALLOWED_FILES.includes(f))
      .filter((f) => /\bbrand-(?:kakao|google|discord|x)\b|--brand-/.test(readFileSync(path.resolve(ROOT, f), "utf8")));
    expect(offenders).toEqual([]);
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

  it("globals.css의 16진수 색은 모두 DESIGN 1-1·1-2 표의 값이다(표 밖의 색을 새로 정하지 않는다)", () => {
    const allowed = new Set(rows.flatMap((r) => [r.dark, r.light]).map((h) => h.toLowerCase()));
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const cssHexes = [...withoutComments.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0]);
    expect(cssHexes.length).toBeGreaterThanOrEqual(rows.length);
    expect(cssHexes.filter((h) => !allowed.has(h.toLowerCase()))).toEqual([]);
  });

  it("globals.css의 색 함수(rgb() 등)는 DESIGN 3절 그림자 값 정의에만 있다", () => {
    const withColorFn = [...blocks.flatMap((b) => [...declarations(b.body)])]
      .filter(([, v]) => /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(/i.test(v))
      .map(([k]) => k);
    expect([...new Set(withColorFn)].sort()).toEqual(["--glow-primary", "--shadow-card"]);
  });
});

describe("DESIGN.md ↔ globals.css 타이포·형태·모션", () => {
  it("text-* 7종의 크기/줄 높이/굵기가 DESIGN 2절과 같다", () => {
    const typeRows = tableRows(section("## 2."))
      .map((row) => row.match(/^\|\s*`text-(\w+)`\s*\|\s*(\d+)\/(\d+)px,\s*(\d+)/))
      .filter((m): m is RegExpMatchArray => m !== null);
    expect(typeRows.map((m) => m[1])).toEqual([
      "display",
      "title",
      "heading",
      "body",
      "field",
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

  it("글자 크기 토큰 이름이 색 토큰 이름과 겹치지 않는다(겹치면 text-<이름>이 글자색까지 바꾼다)", () => {
    // P2 기능 5 실측: `--text-input`을 만들었더니 shadcn `--color-input`과 겹쳐 `text-input`이
    // font-size와 함께 color: var(--color-input)(다크 #3E3570)까지 내보냈다 → 입력 글자가 1.6:1로 흐려짐. 그래서 `text-field`.
    const sizeNames = [...themeStatic.keys()]
      .map((k) => k.match(/^--text-([\w-]+?)$/)?.[1])
      .filter((n): n is string => n !== undefined && !n.includes("--"));
    const colorNames = new Set(
      [...themeStatic.keys(), ...themeInline.keys()]
        .map((k) => k.match(/^--color-([\w-]+)$/)?.[1])
        .filter((n): n is string => n !== undefined),
    );
    expect(sizeNames).toEqual(expect.arrayContaining(["body", "field", "caption"]));
    expect(colorNames.has("input")).toBe(true); // shadcn 색 토큰이 실제로 있다(검사가 빈 집합이 아님)
    expect(sizeNames.filter((n) => colorNames.has(n))).toEqual([]);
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
    for (const mode of ["dark", "light"] as const) {
      expect(MODES[mode].get("--ring"), mode).toBe("var(--focus-ring)");
    }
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
  const pairs = readContrastPairs("text");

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

  it("소셜 로그인 버튼 글자·배경 쌍 3개가 DESIGN 1-3 표에 있다(행을 지우면 대비 검사가 빠지지 않게 — P2 기능 6 qa 권고 2)", () => {
    expect(pairs).toEqual(
      expect.arrayContaining([
        ["--brand-kakao-fg", "--brand-kakao-bg"],
        ["--brand-google-fg", "--brand-google-bg"],
        ["--brand-discord-fg", "--brand-discord-bg"],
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

describe("글자 외 요소 대비 (DESIGN 1-3 「글자 외 요소」, WCAG 1.4.11 3:1 이상)", () => {
  const pairs = readContrastPairs("non-text");

  it("포커스 표시(--focus-ring)가 페이지·카드·모달 표면 3쌍 모두에 대해 기록되어 있다", () => {
    expect(pairs).toEqual(
      expect.arrayContaining([
        ["--focus-ring", "--background"],
        ["--focus-ring", "--surface"],
        ["--focus-ring", "--surface-raised"],
      ]),
    );
    // 글자 쌍 표와 섞여 읽히지 않는다(4.5 기준 표에는 --focus-ring이 없다).
    expect(readContrastPairs("text").some(([fg]) => fg === "--focus-ring")).toBe(false);
  });

  it.each(["dark", "light"] as const)("%s 모드의 모든 쌍이 3:1 이상이다", (mode) => {
    const failures = pairs
      .map(([fg, bg]) => ({
        fg,
        bg,
        ratio: contrast(resolve(MODES[mode], fg), resolve(MODES[mode], bg)),
      }))
      .filter(({ ratio }) => ratio < 3)
      .map(
        ({ fg, bg, ratio }) =>
          `${mode === "dark" ? "다크" : "라이트"} ${fg.slice(2)}/${bg.slice(2)} ${ratio.toFixed(2)}`,
      );
    expect(failures).toEqual([]);
  });

  it("입력 테두리(--muted-foreground)가 페이지·카드 표면 2쌍에 대해 기록되어 있다(P2 기능 5)", () => {
    expect(pairs).toEqual(
      expect.arrayContaining([
        ["--muted-foreground", "--background"],
        ["--muted-foreground", "--surface"],
      ]),
    );
  });

  it("--border·--input은 다크에서 입력 테두리 3:1에 못 미친다(그래서 입력란에 쓰지 않는다 — DESIGN 1-3 글머리)", () => {
    for (const token of ["--border", "--input"]) {
      expect(contrast(resolve(MODES.dark, token), resolve(MODES.dark, "--background")), token).toBeLessThan(3);
    }
  });

  it("shadcn --ring은 --focus-ring으로 풀린다(포커스 링 색이 같은 값)", () => {
    for (const mode of ["dark", "light"] as const) {
      expect(resolve(MODES[mode], "--ring")).toBe(resolve(MODES[mode], "--focus-ring"));
    }
  });

  it("전역 포커스 윤곽선 색은 불투명(outline-ring)이다 — 반투명 ring·outline은 3:1 미달", () => {
    const base = blockBody("@layer base");
    expect(base).toMatch(/@apply[^;]*\boutline-ring(?![\w/-])/);
    expect(css).not.toMatch(/\b(?:outline|ring)-ring\/\d+/);
  });

  it("kit 밖 요소의 키보드 포커스 선도 2px 실선·2px 띄움이다(kit FOCUS_RING과 같은 모양, PR #12 권고 3)", () => {
    const base = blockBody("@layer base");
    const rule = base.match(/(?:^|\n)\s*:focus-visible\s*\{([^}]*)\}/)?.[1];
    expect(rule, ":focus-visible 규칙이 base 레이어에 있어야 한다").toBeDefined();
    const decls = new Map(
      [...rule!.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()] as const),
    );
    expect(decls.get("outline-style")).toBe("solid");
    expect(decls.get("outline-width")).toBe("2px");
    expect(decls.get("outline-offset")).toBe("2px");
  });
});

describe("하드코딩 색상 0건 (src/, 테스트 파일 제외)", () => {
  it("검사기는 색 리터럴과 팔레트 클래스를 잡고 토큰 클래스는 통과시킨다", () => {
    const bads = [
      "#1A1433",
      "rgb(1 2 3)",
      "color(display-p3 1 0 0)",
      "bg-zinc-900",
      "text-white",
      "hover:border-mauve-300",
      // PR #8 권고 1·2 — 방향 테두리, ring-offset, inset-ring, 그 밖의 v4 색 접두어
      "border-x-white",
      "border-t-zinc-500",
      "dark:border-s-black",
      "border-e-red-400/50",
      "ring-offset-white",
      "focus-visible:ring-offset-slate-900",
      "inset-ring-rose-500",
      "inset-shadow-black",
      "drop-shadow-zinc-900",
      "text-shadow-white",
      // 팔레트 변수 직접 참조
      "bg-(--color-red-500)",
      "bg-[var(--color-blue-600)]",
      "text-(--color-white)",
      "var(--color-black)",
      // CSS 이름 색 (CSS·임의 속성·JS 스타일 객체)
      "color: white",
      "background-color: Red;",
      "border-left-color:navy",
      "[color:white]",
      'style={{ color: "white" }}',
      "backgroundColor: 'black'",
      "box-shadow: 0 0 0 2px tomato",
    ];
    for (const bad of bads) {
      expect(findColorLiterals(`x ${bad} y`), bad).not.toEqual([]);
    }
    const oks = [
      "bg-accent-cyan",
      "text-cut-done",
      'href="#main"',
      "text-display",
      "shadow-glow",
      "border-x-border",
      "border-t-transparent",
      "ring-offset-background",
      "inset-ring-ring",
      "outline-ring",
      "bg-(--color-cut-open)",
      "bg-[var(--color-accent-cyan)]",
      "var(--color-accent-pink)",
      "color: var(--foreground)",
      "color: currentColor",
      "color: inherit",
      "background: transparent",
      "outline-color: Canvas",
      "transition-property: color, background-color;",
      'status: "color", label: "채색"',
      "hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]",
    ];
    for (const ok of oks) {
      expect(findColorLiterals(`x ${ok} y`), ok).toEqual([]);
    }
  });

  it("PR #12 권고 1 미탐 — JSX·SVG 속성과 Tailwind 임의 값 안의 이름 색을 잡는다", () => {
    const bads = [
      // JSX·SVG 속성
      '<CheckIcon color="red" />',
      '<path fill="white" />',
      '<path stroke="black" />',
      "<rect fill='Navy' />",
      'fill={"white"}',
      "stroke={`gold`}",
      'stopColor="tomato"',
      'stop-color="red"',
      'floodColor="black"',
      // Tailwind 임의 값·임의 속성
      "bg-[white]",
      "text-[red]",
      "[--x:white]",
      "shadow-[0_0_0_2px_white]",
      "hover:border-[navy]",
      "fill-[Black]",
      "ring-[white]/50",
      "bg-[linear-gradient(white,black)]",
      "shadow-[inset_0_0_0_1px_black,0_0_0_2px_var(--ring)]",
      "[box-shadow:0_0_0_2px_white]",
      // PR #13 권고 1 — 중괄호 식 안의 이름 색
      'fill={on ? "white" : "none"}',
      "color={dark ? 'black' : \"currentColor\"}",
      "stroke={selected ? `navy` : undefined}",
      // PR #13 이월 — 식 안의 짝 맞는 중괄호(두 단계까지)
      'fill={cn({ a: b }, "white")}',
      "stroke={pick({ on: { x: 1 } }, 'black')}",
      'color={tone({ a }) ?? "navy"}',
      'fill={on ? { a: 1 }.a && "white" : "none"}',
    ];
    for (const bad of bads) {
      expect(findColorLiterals(`x ${bad} y`), bad).not.toEqual([]);
    }
  });

  it("PR #12 권고 1 오탐 — 허용 속성값, 한 줄 객체의 다른 키, 이름 색과 같은 철자의 다른 값은 잡지 않는다", () => {
    const oks = [
      '<path fill="currentColor" />',
      '<path fill="none" stroke="currentColor" />',
      '<svg color="var(--foreground)" />',
      'stroke={"var(--cut-open)"}',
      '<Chip tone="cyan">합작소</Chip>',
      '<StatusBadge status="color" />',
      '{ color: x, tone: "cyan" }',
      '{ fill: dot, status: "red", label: "white" }',
      "{ background: bg, 'tone': 'pink' }",
      "w-[calc(tan(45deg)*1rem)]",
      "data-[state=open]:bg-muted",
      "[&_svg]:size-4",
      "shadow-[0_0_0_2px_var(--ring)]",
      "[--x:var(--cut-done)]",
      'fill={on ? "currentColor" : "none"}',
      "fill={dot} stroke={line}",
      'fill={cn({ a: b }, "currentColor")}',
      "fill={cn({ white: on })}",
      'fill={x}><p title="white" />',
      'fill={f({ a: { b } })} title="white"',
    ];
    for (const ok of oks) {
      expect(findColorLiterals(`x ${ok} y`), ok).toEqual([]);
    }
    // 같은 줄이라도 색 속성 자신의 값은 그대로 잡는다(다음 키로 넘어가기 전)
    expect(findColorLiterals('{ color: "white", tone: "cyan" }')).not.toEqual([]);
    expect(findColorLiterals("box-shadow: 0 0 0 2px red, inset 0 0 0 1px white")).not.toEqual([]);
    expect(findColorLiterals('{ color: on ? "white" : x }')).not.toEqual([]);
    // 짝 없는·깊은 중괄호 입력에서도 정규식이 오래 걸리지 않는다(역추적 폭주 없음)
    const heavy = [
      "fill={" + "{a}".repeat(5000),
      "fill={" + "{".repeat(5000),
      "fill={" + "{ {a} }".repeat(3000) + " x",
      "fill={".repeat(3000),
    ];
    for (const line of heavy) {
      const start = performance.now();
      findColorLiterals(line);
      expect(performance.now() - start, line.slice(0, 20)).toBeLessThan(500);
    }
  });

  it("PR #12 권고 1 오탐 — 주석 안 문구는 건너뛰고, 주석 밖 코드와 문자열 속 //·/*는 그대로 검사한다", () => {
    const script = [
      "// color: white 는 쓰지 않는다",
      "const a = 1; // bg-[white] 금지 예",
      '/* fill="white" */ const b = 2;',
      '{/* <path stroke="black" /> */}',
      "/**",
      " * 여러 줄 주석 안의 color: red, #FFFFFF, text-white",
      " */",
    ].join("\n");
    expect(scanSource(script, "script")).toEqual([]);

    expect(scanSource("/* x */ color: white", "script")).toEqual(["1: color: white"]);
    expect(scanSource('<a href="https://example.com/x" className="text-white" />', "script")).toEqual([
      "1: text-white",
    ]);
    expect(scanSource('const s = "/*"; const c = "#000";', "script")).toEqual(["1: #000"]);
    expect(scanSource("const s = '//'; const c = 'text-black';", "script")).toEqual(["1: text-black"]);
    // 짝 없는 따옴표(JSX 글자)는 그 줄에서 끝난다 — 다음 줄의 주석 판정과 검사에 영향 없음
    expect(scanSource('<p>don\'t</p>\n<p className="bg-[white]" />', "script")).toEqual([
      "2: bg-[white]",
    ]);
    // 기능 6 qa 미탐 경로 1 — JSX 글자 안 `//`는 주석이 아니다(같은 줄 뒤 코드를 검사한다)
    expect(scanSource('const el = <div><p>a // b</p><i className="text-white" /></div>;', "script")).toEqual([
      "1: text-white",
    ]);
    expect(scanSource('const el = <p>참고 // 메모 <b className="bg-[white]" /></p>;', "script")).toEqual([
      "1: bg-[white]",
    ]);
    // 기능 6 qa 미탐 경로 2 — 정규식 리터럴 안 `/*`는 주석의 시작이 아니다
    expect(
      scanSource('const re = /\\/*/;\nconst c = "text-black";\nconst d = 1; /* 끝 */', "script"),
    ).toEqual(["2: text-black"]);
    expect(scanSource('const re = /a\\/\\/b/g; const c = "#000";', "script")).toEqual(["1: #000"]);
    // PR #13 리뷰 차단 1 — JSX 요소·프래그먼트의 첫 자식 글자가 `//`·`/*`로 시작해도 주석이 아니다
    expect(scanSource('const el = <p>// 메모 <i className="text-white" /></p>;', "script")).toEqual([
      "1: text-white",
    ]);
    expect(scanSource('const el = <p> // 메모 <i className="text-white" /></p>;', "script")).toEqual([
      "1: text-white",
    ]);
    expect(scanSource('const el = <>// 메모 <i className="bg-[white]" /></>;', "script")).toEqual([
      "1: bg-[white]",
    ]);
    expect(
      scanSource(
        'const el = <p>/* 메모</p>;\nconst c = "text-black";\nconst d = <i className="bg-[white]" />;',
        "script",
      ),
    ).toEqual(["2: text-black", "3: bg-[white]"]);
    expect(
      scanSource('const el = (\n  <div>\n    /* 메모\n    <i className="text-white" />\n  </div>\n);', "script"),
    ).toEqual(["4: text-white"]);
    // 진짜 주석은 계속 지운다: JSX 식 주석, 여러 줄 JSX 안의 식 주석, 줄 끝 주석
    expect(scanSource('const el = <p>{/* c: text-white */}글자</p>;', "script")).toEqual([]);
    expect(
      scanSource(
        'const el = (\n  <div>\n    {/* note: color: white */}\n    <p>글자</p>\n  </div>\n);',
        "script",
      ),
    ).toEqual([]);
    expect(scanSource("const n = 1; // tail bg-[white]", "script")).toEqual([]);
    expect(scanSource('const el = <p>a</p>; // tail fill="white"', "script")).toEqual([]);
    // 파일 종류(.ts/.tsx)에 맞춰 읽는다 — .ts의 꺾쇠 형 단언 뒤 주석도 지운다
    expect(scanSource("const n = <number>x; // color: white", "script", false, "a.ts")).toEqual([]);
    // 줄 번호가 유지된다
    expect(scanSource('/*\n\n*/\nfill="white"', "script")).toEqual(['4: fill="white"']);

    // CSS: //는 주석이 아니다
    expect(scanSource(".a { background: url(//x.png) white; }", "css")).not.toEqual([]);
    expect(scanSource("/* color: white */\n.a { color: red; }", "css")).toEqual(["2: color: red"]);
    // 토큰 파일 규칙(사용자 정의 속성 선언만 건너뜀)은 그대로다
    expect(scanSource("  --surface: #2B2350; /* #FFF */ color: #000;", "css", true)).toEqual(["1: #000"]);
  });

  it("토큰 파일은 사용자 정의 속성 선언만 건너뛰고, 같은 줄의 다른 선언은 검사한다", () => {
    expect(scanLine("  --surface: #2B2350;", true)).toEqual([]);
    expect(scanLine("  --shadow-card: 0 2px 8px rgb(10 6 30 / 0.12);", true)).toEqual([]);
    expect(scanLine("  --surface: #2B2350; color: #000;", true)).toEqual(["#000"]);
    expect(scanLine(".x { --a: #111; background: white; }", true)).not.toEqual([]);
    expect(scanLine(".x { --a: #111; --b: #222; }", true)).toEqual([]);
    // 토큰 파일이 아니면 사용자 정의 속성 안의 색도 잡는다(style={{ "--x": "#fff" }} 등)
    expect(scanLine('style={{ "--x": "#fff" }}', false)).toEqual(["#fff"]);
    expect(scanLine("  --surface: #2B2350;", false)).toEqual(["#2B2350"]);
  });

  it("검사 대상 파일을 실제로 읽는다", () => {
    const files = listSourceFiles(SRC_DIR).map((f) => path.relative(ROOT, f).replace(/\\/g, "/"));
    expect(files).toEqual(
      expect.arrayContaining([
        "src/styles/globals.css",
        "src/app/layout.tsx",
        "src/lib/utils.ts",
        // shadcn 생성 파일도 검사한다(PR #12 권고 5)
        "src/components/ui/button.tsx",
      ]),
    );
    expect(files.some((f) => f.includes(".test."))).toBe(false);
  });

  it("토큰 정의(globals.css의 --이름: 값;)와 주석 밖에서 색 리터럴이 0건이다", () => {
    const violations: string[] = [];
    for (const file of listSourceFiles(SRC_DIR)) {
      const isTokenFile = path.resolve(file) === CSS_PATH;
      const kind = file.endsWith(".css") ? "css" : "script";
      for (const hit of scanSource(readFileSync(file, "utf8"), kind, isTokenFile, file)) {
        violations.push(`${path.relative(ROOT, file).replace(/\\/g, "/")}:${hit}`);
      }
    }
    expect(violations, violations.join("\n")).toEqual([]);
  });

  /*
   * 예외 고정(PR #17 권고): `.svg`는 검사 확장자가 아니다. 브라우저 탭 아이콘은 페이지 CSS 변수를 읽을 수 없어
   * `app/icon.svg`만 색 값을 파일 안에 둔다. 다른 SVG가 생기거나 아이콘 색이 DESIGN 밖으로 나가면 실패한다.
   */
  const listSvgFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listSvgFiles(full);
      return /\.svg$/i.test(entry.name) ? [path.relative(ROOT, full).replace(/\\/g, "/")] : [];
    });

  it("src 아래 .svg는 app/icon.svg 하나뿐이다(색 검사 예외는 이 파일만)", () => {
    expect(listSvgFiles(SRC_DIR)).toEqual(["src/app/icon.svg"]);
  });

  it("icon.svg의 색은 모두 DESIGN 1-1·1-2 표의 16진수 값이고, 다른 색 표기(이름 색·색 함수)는 없다", () => {
    const svg = readFileSync(path.resolve(ROOT, "src/app/icon.svg"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    const allowed = new Set(readColorRows().flatMap((r) => [r.dark, r.light]).map((h) => h.toLowerCase()));
    const hexes = [...svg.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase());
    expect(hexes.length).toBeGreaterThan(0);
    expect(hexes.filter((h) => !allowed.has(h))).toEqual([]);
    // fill·stroke 값은 16진수만(이름 색·rgb() 등 금지, none·currentColor는 허용)
    const paints = [...svg.matchAll(/\b(?:fill|stroke|stop-color|flood-color)="([^"]*)"/gi)].map((m) => m[1]);
    expect(paints.filter((v) => !/^(?:#[0-9a-f]{3,8}|none|currentColor)$/i.test(v))).toEqual([]);
  });
});

describe("코드 글꼴 font-mono (DESIGN 2절 — 개발 전용 화면에만)", () => {
  const DEV_ROUTE_DIR = path.resolve(SRC_DIR, "app/(dev)");
  const FONT_MONO = /(?<![\w-])font-mono(?![\w-])/;
  const relative = (f: string) => path.relative(ROOT, f).replace(/\\/g, "/");
  const isDevRoute = (f: string) => path.resolve(f).startsWith(DEV_ROUTE_DIR + path.sep);

  it("검사기가 font-mono 클래스를 잡고 비슷한 이름은 통과시킨다", () => {
    expect(FONT_MONO.test('className="font-mono text-caption"')).toBe(true);
    expect(FONT_MONO.test("cn(CAPTION, 'font-mono')")).toBe(true);
    expect(FONT_MONO.test("md:font-mono")).toBe(true);
    expect(FONT_MONO.test("--font-mono-x")).toBe(false);
    expect(FONT_MONO.test("font-monospace")).toBe(false);
  });

  it("개발 전용 화면(src/app/(dev))에는 실제로 쓰인다(검사가 빈 대상에 대해 통과하지 않음)", () => {
    const devHits = listSourceFiles(SRC_DIR)
      .filter(isDevRoute)
      .filter((f) => FONT_MONO.test(readFileSync(f, "utf8")));
    expect(devHits.length).toBeGreaterThan(0);
  });

  it("src/app/(dev) 밖(테스트 파일 제외)에는 font-mono가 0건이다", () => {
    const violations = listSourceFiles(SRC_DIR)
      .filter((f) => !isDevRoute(f))
      .filter((f) => FONT_MONO.test(readFileSync(f, "utf8")))
      .map(relative);
    expect(violations, violations.join("\n")).toEqual([]);
  });
});

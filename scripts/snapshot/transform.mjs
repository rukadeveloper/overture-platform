// UI 스냅샷 변환 로직(순수 함수). 입출력(fetch, 파일)은 run.mjs가 맡는다.
// 규칙: docs/ui-structure/UI.md 1절, _workspace/p1_architect_plan.md 기능 4.
import { parseArgs } from "node:util";
import { JSDOM } from "jsdom";

/**
 * 스트리밍으로 채워지는 Suspense 경계의 흔적(React 19 Fizz, Next 16.4.6 dev 실측).
 * - `<!--$?-->` + `<template id="B:0">`: 아직 채워지지 않은 경계(fallback 표시 중)
 * - `<div hidden id="S:0">`: 나중에 도착한 내용(스크립트가 옮겨 넣는다)
 * - `$RC(`: 그 옮기기를 실행하는 인라인 스크립트 호출
 * 스크립트를 지우면 fallback만 남으므로 스냅샷을 만들 수 없다.
 */
export const STREAMING_MARKERS = Object.freeze([
  '<template id="B:',
  '<div hidden id="S:',
  "$RC(",
  "<!--$?-->",
]);

/** 정적 사본에 필요 없는 `<link rel>` 값. stylesheet는 run 단계에서 `<style>`로 바꾼다. */
export const REMOVED_LINK_RELS = Object.freeze([
  "preload",
  "modulepreload",
  "prefetch",
  "preconnect",
  "dns-prefetch",
  "icon",
  "apple-touch-icon",
  "manifest",
  "expect",
]);

export const DEFAULT_BASE = "http://localhost:3000";

/** `--base <url>`, `--only <screen id>` */
export function parseCliArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      base: { type: "string", default: DEFAULT_BASE },
      only: { type: "string" },
    },
    allowPositionals: false,
    strict: true,
  });
  let base;
  try {
    base = new URL(values.base);
  } catch {
    throw new Error(`--base 값이 URL이 아닙니다: ${values.base}`);
  }
  return { base: base.origin, only: values.only };
}

export function assertNoStreamingBoundaries(html, path) {
  const found = STREAMING_MARKERS.filter((marker) => html.includes(marker));
  if (found.length > 0) {
    throw new Error(
      `Suspense 경계가 스트리밍으로 채워지는 페이지는 스크립트 제거 후 내용이 비어 보입니다: ${path} (발견: ${found.join(", ")})`,
    );
  }
}

/** 스크립트·불필요한 링크·nonce·이벤트 핸들러 속성을 지운다. document를 직접 바꾸고 돌려준다. */
export function stripRuntime(document) {
  for (const script of document.querySelectorAll("script")) script.remove();
  for (const link of document.querySelectorAll("link[rel]")) {
    const rels = link.getAttribute("rel").toLowerCase().split(/\s+/);
    if (rels.some((rel) => REMOVED_LINK_RELS.includes(rel))) link.remove();
  }
  for (const element of document.querySelectorAll("*")) {
    for (const name of element.getAttributeNames()) {
      if (name === "nonce" || name.toLowerCase().startsWith("on")) element.removeAttribute(name);
    }
  }
  return document;
}

/** "dark"면 `<html>`에 dark 클래스를 보장하고, "light"면 지운다. */
export function applyTheme(document, theme) {
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else if (theme === "light") root.classList.remove("dark");
  else throw new Error(`알 수 없는 테마: ${theme}`);
  return document;
}

/** dev CSS 끝의 소스맵 주석(`/*# sourceMappingURL=… *\/`)을 지운다. 정적 사본에서는 가리킬 곳이 없다. */
export function stripSourceMapComments(css) {
  return css.replace(/\/\*#\s*sourceMappingURL=[^*]*\*\/\s*/g, "");
}

const CSS_URL = /(?<![\w-])url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi;

/**
 * CSS의 `url(...)`을 resolve(url)의 결과로 바꾼다(따옴표 세 형태 모두). `data:`는 그대로 둔다.
 * resolve가 throw하면 그대로 전파한다.
 */
export function rewriteCssUrls(css, resolve) {
  return css.replace(CSS_URL, (match, dq, sq, bare) => {
    const url = dq ?? sq ?? bare ?? "";
    if (/^data:/i.test(url.trim())) return match;
    return `url("${resolve(url)}")`;
  });
}

/**
 * CSS 안 URL을 스타일시트 URL 기준으로 풀고 종류를 정한다.
 * 지금 처리하는 것은 같은 출처의 `/_next/static/media/*.woff2`(next/font 사본)뿐이다. 그 밖은 throw.
 */
export function classifyCssUrl(raw, stylesheetUrl) {
  const sheet = new URL(stylesheetUrl);
  const url = new URL(raw, sheet);
  if (
    url.origin === sheet.origin &&
    url.pathname.startsWith("/_next/static/media/") &&
    url.pathname.endsWith(".woff2")
  ) {
    return { kind: "font", url: url.href };
  }
  throw new Error(`스냅샷이 처리하지 못하는 CSS URL입니다(규칙 추가 필요): ${raw} (스타일시트 ${stylesheetUrl})`);
}

/**
 * 결과 HTML이 서버·스크립트 없이 열리는지 검사한다.
 * 문자열: `<script`(대소문자 무시), `/_next/`, `localhost`
 * DOM: 이벤트 핸들러 속성(`on*`), `javascript:` URL
 */
export function assertSelfContained(html) {
  const problems = [];
  if (/<script/i.test(html)) problems.push("<script");
  if (html.includes("/_next/")) problems.push("/_next/ 참조");
  if (/localhost/i.test(html)) problems.push("localhost 참조");
  const { document } = new JSDOM(html).window;
  for (const element of document.querySelectorAll("*")) {
    for (const name of element.getAttributeNames()) {
      if (name.toLowerCase().startsWith("on")) problems.push(`이벤트 핸들러 속성 <${element.localName} ${name}>`);
      if (/^\s*javascript:/i.test(element.getAttribute(name) ?? "")) {
        problems.push(`javascript: URL <${element.localName} ${name}>`);
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`스냅샷에 실행·외부 참조가 남아 있습니다: ${problems.join(", ")}`);
  }
}

/** iframe `srcdoc="…"` 속성값용 이스케이프. 속성 안에서는 `&`와 `"`만 바꾸면 원문이 그대로 복원된다. */
export function toSrcdoc(html) {
  return html.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

/** 래퍼 문서의 글자·속성용 이스케이프 */
export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export const THEME_LABEL = Object.freeze({ dark: "다크", light: "라이트" });

const WRAPPER_STYLE = [
  ":root { color-scheme: light dark; }",
  "body { margin: 0; padding: 24px; background: Canvas; color: CanvasText; font-family: system-ui, sans-serif; }",
  "header { margin-bottom: 24px; }",
  "h1 { margin: 0 0 8px; font-size: 20px; }",
  "header p, header ul { margin: 4px 0; color: GrayText; font-size: 14px; }",
  ".figures { display: flex; flex-wrap: wrap; gap: 32px; align-items: flex-start; }",
  "figure { margin: 0; }",
  "figcaption { margin-bottom: 8px; color: GrayText; font-size: 14px; }",
  "iframe { display: block; border: 1px solid GrayText; }",
].join("\n");

/**
 * 변형들을 iframe srcdoc으로 나란히 둔 래퍼 문서를 만든다.
 * 같은 입력이면 같은 출력(생성 시각·커밋 해시 없음). 스크립트·sandbox 없음.
 * @param {{ title: string, routes: string[], figures: { caption: string, width: number, height: number, html: string }[] }} input
 */
export function buildWrapper({ title, routes, figures }) {
  const routeItems = routes.map((route) => `<li><code>${escapeHtml(route)}</code></li>`).join("");
  const figureItems = figures
    .map(
      ({ caption, width, height, html }) =>
        `<figure><figcaption>${escapeHtml(caption)}</figcaption>` +
        `<iframe title="${escapeHtml(caption)}" width="${Number(width)}" height="${Number(height)}" srcdoc="${toSrcdoc(html)}"></iframe></figure>`,
    )
    .join("\n");
  return [
    "<!DOCTYPE html>",
    '<html lang="ko">',
    "<head>",
    '<meta charset="utf-8">',
    `<title>${escapeHtml(title)} — UI 스냅샷</title>`,
    `<style>\n${WRAPPER_STYLE}\n</style>`,
    "</head>",
    "<body>",
    "<header>",
    `<h1>${escapeHtml(title)}</h1>`,
    "<p>생성: <code>npm run dev</code>를 켠 상태에서 <code>npm run snapshot</code> (scripts/snapshot). 직접 고치지 않는다.</p>",
    `<p>원본 라우트</p><ul>${routeItems}</ul>`,
    "</header>",
    `<div class="figures">\n${figureItems}\n</div>`,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

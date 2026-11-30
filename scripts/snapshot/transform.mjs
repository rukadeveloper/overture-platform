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

/** document와 그 안 모든 `<template>` 내용(DocumentFragment). querySelectorAll은 template 안으로 들어가지 않는다. */
function scanRoots(root) {
  const roots = [root];
  for (let i = 0; i < roots.length; i++) {
    for (const template of roots[i].querySelectorAll("template")) roots.push(template.content);
  }
  return roots;
}

const isRefreshMeta = (element) =>
  element.localName === "meta" && (element.getAttribute("http-equiv") ?? "").trim().toLowerCase() === "refresh";

/**
 * 스크립트·불필요한 링크·nonce·이벤트 핸들러 속성을 지운다. document를 직접 바꾸고 돌려준다.
 * - `<noscript>`: jsdom(스크립트 꺼짐)과 브라우저(스크립트 켜짐)가 내용을 다르게 파싱한다. 남기면 jsdom에서
 *   글자였던 것이 브라우저에서 요소가 될 수 있어 통째로 지운다(PR #11 권고 1).
 * - `<base>`: 상대 경로 기준을 바꾼다. `<meta http-equiv=refresh>`: 다른 곳으로 이동시킨다.
 */
export function stripRuntime(document) {
  for (const root of scanRoots(document)) {
    for (const element of root.querySelectorAll("script, noscript, base, meta[http-equiv]")) {
      if (element.localName !== "meta" || isRefreshMeta(element)) element.remove();
    }
    for (const link of root.querySelectorAll("link[rel]")) {
      const rels = link.getAttribute("rel").toLowerCase().split(/\s+/);
      if (rels.some((rel) => REMOVED_LINK_RELS.includes(rel))) link.remove();
    }
    for (const element of root.querySelectorAll("*")) {
      for (const name of element.getAttributeNames()) {
        if (name === "nonce" || name.toLowerCase().startsWith("on")) element.removeAttribute(name);
      }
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

/** 링크된 스타일시트 href를 페이지 기준으로 풀고, `--base`와 출처가 다르면 throw한다(PR #11 권고 5). */
export function resolveStylesheetHref(href, pageUrl, base) {
  const url = new URL(href, pageUrl);
  const origin = new URL(base).origin;
  if (url.origin !== origin) {
    throw new Error(`스타일시트가 개발 서버(${origin}) 밖에 있습니다: ${url.href}`);
  }
  return url.href;
}

/** `<link rel=stylesheet>`를 같은 자리의 `<style>`로 바꾼다. `media`는 그대로 옮긴다(PR #11 권고 5). */
export function replaceLinkWithStyle(link, css) {
  const style = link.ownerDocument.createElement("style");
  const media = link.getAttribute("media");
  if (media) style.setAttribute("media", media);
  style.textContent = css;
  link.replaceWith(style);
  return style;
}

/**
 * 브라우저 URL 파서처럼 값을 정리한 뒤 실행 URL(`javascript:`, `vbscript:`)인지 본다.
 * 탭·줄바꿈은 어디에 있든 무시되고(`java&#9;script:`), 앞뒤 C0 제어 문자·공백은 잘린다(`&#1;javascript:`).
 * 값 전체를 보고, 목록 속성은 조각마다도 본다:
 * - `attributeName`이 srcset·imagesrcset → 쉼표 조각(PR #11 권고 2), `values`(SVG 애니메이션) → `;` 조각
 *   (`values="#a;javascript:…"`, PR #11 2차 권고 1).
 * - 그 밖의 속성(alt·title·aria-label 같은 글자)은 쉼표로 나누지 않는다 — "강의, JavaScript: 기초" 오탐 제거
 *   (PR #11 2차 권고 3).
 * - 속성 이름을 모르면(생략) 쉼표·`;` 모두로 나눠 보수적으로 본다.
 * @param {string} value
 * @param {string} [attributeName]
 */
export function isScriptUrl(value, attributeName) {
  const cleaned = String(value).replace(/[\t\n\r]/g, "");
  const name = attributeName?.toLowerCase();
  let separator = null;
  if (name === undefined) separator = /[,;]/;
  else if (COMMA_LIST_ATTRIBUTES.has(name)) separator = /,/;
  else if (SEMICOLON_LIST_ATTRIBUTES.has(name)) separator = /;/;
  const parts = separator ? [cleaned, ...cleaned.split(separator)] : [cleaned];
  return parts.some((part) => /^(?:javascript|vbscript):/i.test(part.replace(/^[\x00-\x20]+/, "")));
}

/** 쉼표로 여러 URL 후보를 담는 속성(srcset류) */
const COMMA_LIST_ATTRIBUTES = new Set(["srcset", "imagesrcset"]);
/** `;`로 여러 값을 담는 SVG 애니메이션 속성 */
const SEMICOLON_LIST_ATTRIBUTES = new Set(["values"]);
/** `<form action>`·`formaction`에서 실행 URL을 찾았을 때 문제 문구 끝에 붙이는 안내 */
export const FORM_ACTION_HINT =
  "React form action(action={함수})은 쓰지 않는다: <form onSubmit> + mutation 훅(P2 계획 0-8)";

/** `url(…)`로 다른 요소·문서를 가리킬 수 있는 SVG 프레젠테이션 속성(PR #18 리뷰 3) */
const SVG_PAINT_URL_ATTRIBUTES = new Set([
  "fill", "stroke", "filter", "mask", "clip-path", "marker-start", "marker-mid", "marker-end",
]);
/** SVG 애니메이션 요소. href를 바꾸는 애니메이션은 값과 상관없이 막는다(PR #11 2차 권고 1의 두 번째 방어). */
const SVG_ANIMATION_ELEMENTS = new Set(["animate", "set", "animatemotion", "animatetransform"]);

/** URL을 담는 속성. 이 값들은 자원을 불러오거나(리소스) 이동한다(내비게이션). */
const URL_ATTRIBUTES = new Set([
  "src", "href", "srcset", "imagesrcset", "poster", "data", "action", "formaction", "xlink:href",
  "background", "ping", "manifest", "codebase", "cite", "longdesc", "lowsrc", "dynsrc", "archive",
  "classid", "profile", "itemtype",
]);
/** 여러 URL을 담는 속성: srcset류는 쉼표 + 서술자, 나머지는 공백 구분 */
const MULTI_URL_ATTRIBUTES = new Set(["srcset", "imagesrcset", "ping", "archive"]);
/** 상대 경로 이동을 허용하는 내비게이션 속성(누르기 전에는 아무것도 불러오지 않는다). */
const NAVIGATION = new Set(["a href", "area href", "form action", "button formaction", "input formaction"]);
/** `data:` 이미지·미디어를 허용하는 요소. iframe·object·embed 등 문서를 띄우는 요소는 허용하지 않는다. */
const DATA_URL_OK = new Set(["img", "source", "video", "audio", "track", "input", "image"]);
/** 남아 있으면 안 되는 요소(stripRuntime이 지우거나, 스냅샷에 나올 이유가 없는 문서 삽입 요소). */
const FORBIDDEN_ELEMENTS = new Set(["script", "noscript", "base", "frame", "frameset", "applet", "portal"]);

function urlCandidates(name, value) {
  if (!MULTI_URL_ATTRIBUTES.has(name)) return [value];
  if (name === "srcset" || name === "imagesrcset") {
    return value.split(",").map((part) => part.trim().split(/\s+/)[0] ?? "");
  }
  return value.split(/[\s,]+/);
}

/**
 * 속성 URL 하나를 검사한다. 허용: 빈 값, `#조각`, 내비게이션 속성의 상대 경로,
 * 리소스 속성의 `assets/…` 상대 경로, 미디어 요소의 `data:`. 그 밖(모든 스킴, `//호스트`, 루트 경로)은 문제.
 */
function checkAttributeUrl(element, name, raw) {
  const where = `<${element.localName} ${name}="${raw.slice(0, 60)}">`;
  const url = raw.replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  if (url === "" || url.startsWith("#")) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  if (scheme === "data") return DATA_URL_OK.has(element.localName) ? null : `문서를 띄우는 data: URL ${where}`;
  if (scheme) return `외부·실행 URL ${where}`;
  if (/^[/\\]{2}/.test(url)) return `외부 URL(//호스트) ${where}`;
  if (NAVIGATION.has(`${element.localName} ${name}`)) return null;
  if (url.startsWith("assets/") && !url.includes("..")) return null;
  return `스냅샷 밖 리소스 경로 ${where}`;
}

/** CSS 이스케이프(`\72`, `\(`)를 풀어 검사가 `u\72l(` 같은 표기에 속지 않게 한다. */
function decodeCssEscapes(css) {
  return css
    .replace(/\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "�";
    })
    .replace(/\\([^\n])/g, "$1");
}

/** 따옴표 없는 `url(` 시작(앞 공백 길이 제한 없음). sticky라 lastIndex 위치에서만 맞춘다. */
const BARE_URL_START = /url\(\s*(?=[^\s"')])/iy;

/**
 * CSS를 주석과 나머지로 나눈다. 문자열(큰·작은따옴표)과 따옴표 없는 `url(…)` 안의 `/*`는 주석 시작이 아니므로 건너뛴다
 * (PR #11 2차 권고 2: `content:"/*"` 뒤의 `url(https:…)`이 주석으로 숨던 경로).
 * - 문자열 밖의 백슬래시는 다음 글자와 함께 건너뛴다(`.a\'b` 셀렉터의 `\'`는 문자열 시작이 아니다 — PR #18 리뷰 1).
 * - 문자열은 같은 따옴표나 줄바꿈에서 끝나고, 안의 백슬래시는 다음 글자와 함께 건너뛴다.
 * - 따옴표 없는 url은 `\)`를 건너뛰며 닫는 `)`까지 하나의 토큰이다.
 * - 닫히지 않은 주석은 끝까지 주석이다. 이 토크나이저가 놓치는 경로(이스케이프로 쓴 `\75 rl(` 등)는
 *   findCssProblems가 지운 주석 안의 `url(`·`image-set(`·`@import`를 문제로 보아 막는다(fail-closed).
 * @returns {{ text: string, comments: string[] }}
 */
export function splitCssComments(css) {
  const source = String(css);
  let text = "";
  const comments = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      text += source.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < source.length && source[j] !== ch && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
      text += source.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if ((ch === "u" || ch === "U") && !/[\w-]/.test(source[i - 1] ?? "")) {
      BARE_URL_START.lastIndex = i;
      if (BARE_URL_START.test(source)) {
        let j = BARE_URL_START.lastIndex;
        while (j < source.length && source[j] !== ")") j += source[j] === "\\" ? 2 : 1;
        const stop = Math.min(j + 1, source.length);
        text += source.slice(i, stop);
        i = stop;
        continue;
      }
    }
    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end < 0 ? source.length : end + 2;
      comments.push(source.slice(i, stop));
      text += " ";
      i = stop;
      continue;
    }
    text += ch;
    i += 1;
  }
  return { text, comments };
}

/** CSS 주석을 지운 나머지(splitCssComments의 text). */
export function stripCssComments(css) {
  return splitCssComments(css).text;
}

const CSS_URL_ANY = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi;
const CSS_IMAGE_SET = /image-set\(([^;{}]*)\)/gi;
const CSS_STRING = /"([^"]*)"|'([^']*)'/g;

/**
 * CSS(인라인 `<style>`, style 속성) 안 외부 참조를 찾는다.
 * `@import`는 형태와 상관없이 문제(스냅샷 CSS는 이미 한 덩어리로 인라인된다).
 * `url()`·`image-set()` 대상은 `data:`, `#조각`, `assets/…`만 허용. 그 밖의 `스킴:`·`//호스트`도 문제.
 * 주석 안의 글자는 주소로 보지 않는다(라이선스 주석의 https 주소 등). 다만 주석 안에 `url(`·`image-set(`·`@import`가
 * 있으면(이스케이프 해제 후) 토크나이저가 코드를 주석으로 잘못 삼켰을 수 있으므로 문제로 본다(fail-closed, PR #18 리뷰 1).
 */
export function findCssProblems(css) {
  const problems = [];
  const { text: raw, comments } = splitCssComments(css);
  for (const comment of comments) {
    if (/url\(|image-set\(|@import/i.test(decodeCssEscapes(comment))) {
      problems.push(`CSS 주석 안 url()·image-set()·@import ${comment.slice(0, 40)}`);
    }
  }
  const text = decodeCssEscapes(raw);
  if (/@import/i.test(text)) problems.push("CSS @import");
  const checkTarget = (target, kind) => {
    const url = target.trim();
    if (/^data:/i.test(url) || url.startsWith("#") || (url.startsWith("assets/") && !url.includes(".."))) return;
    problems.push(`CSS ${kind} 대상 ${url.slice(0, 60)}`);
  };
  for (const m of text.matchAll(CSS_URL_ANY)) checkTarget(m[1] ?? m[2] ?? m[3] ?? "", "url()");
  for (const m of text.matchAll(CSS_IMAGE_SET)) {
    for (const s of m[1].matchAll(CSS_STRING)) checkTarget(s[1] ?? s[2] ?? "", "image-set()");
  }
  // url() 밖에 남은 주소·실행 스킴. `file:`·`hover:` 같은 Tailwind 변형 선택자와 겹치지 않게 `://`까지 본다.
  if (/(?:https?|ftp|file):\/\/|(?:^|[^\w-])(?:javascript|vbscript):/i.test(text.replace(CSS_URL_ANY, ""))) {
    problems.push("CSS 안 URL 스킴");
  }
  return problems;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * `--base` 호스트가 URL로 남아 있는지 본다(PR #11 2차 권고 6 — 단순 포함 검사는 짧은 호스트명이면 오탐).
 * - 포트가 있는 호스트(`127.0.0.1:3001`): 앞뒤가 호스트 글자(영숫자·`_`·`.`·`-`)가 아닌 토큰으로 나오면 참조.
 * - 포트 없는 호스트명(`dev`, `127.0.0.1`): URL authority 자리에 나올 때만 참조. authority는 슬래시 두 개
 *   (`//`, `\\`, `/\`, `\/` — 브라우저는 특수 스킴에서 백슬래시를 슬래시로 읽는다) 뒤, 사용자 정보(`user@`)가 있으면
 *   그 뒤다. 끝 점(`127.0.0.1.`, FQDN 표기)도 같은 호스트로 본다(PR #18 리뷰 2).
 * `localhost`는 collectProblems가 따로 늘 단순 포함으로 검사한다(긴 고유 이름이라 오탐이 없고, 엄격한 쪽이 안전).
 * @param {string} html
 * @param {string} host
 */
export function findHostReference(html, host) {
  if (!host) return false;
  const h = escapeRegExp(host.toLowerCase());
  const pattern = host.includes(":")
    ? `(?<![\\w.-])${h}(?!\\d)`
    : `[/\\\\]{2}(?:[^\\s/\\\\?#@"'<>]*@)?${h}\\.?(?![\\w.-])`;
  return new RegExp(pattern).test(html.toLowerCase());
}

function collectProblems(html, hosts, label) {
  const problems = [];
  const at = (text) => (label ? `${label}: ${text}` : text);
  if (/<script/i.test(html)) problems.push(at("<script"));
  if (html.includes("/_next/")) problems.push(at("/_next/ 참조"));
  if (html.toLowerCase().includes("localhost")) problems.push(at("localhost 참조"));
  for (const host of hosts) {
    if (host && host.toLowerCase() !== "localhost" && findHostReference(html, host)) problems.push(at(`${host} 참조`));
  }
  const dom = new JSDOM(html);
  // 변형 XSS(mXSS) 방어: 한 번 직렬화해 다시 읽은 결과가 달라지면, 이 검사가 본 트리와 브라우저가 만들 트리가
  // 어긋날 수 있다(예: <math><mtext><table><mglyph><style>…). 직렬화가 안정적이어야 통과.
  const once = dom.serialize();
  if (new JSDOM(once).serialize() !== once) problems.push(at("다시 읽으면 구조가 바뀌는 HTML(mXSS 의심)"));
  const { document } = dom.window;
  for (const root of scanRoots(document)) {
    for (const element of root.querySelectorAll("*")) {
      const tag = element.localName;
      if (FORBIDDEN_ELEMENTS.has(tag)) problems.push(at(`<${tag}> 요소`));
      if (isRefreshMeta(element)) problems.push(at("<meta http-equiv=refresh>"));
      if ((tag === "iframe" || tag === "frame") && element.hasAttribute("src")) problems.push(at(`<${tag} src>`));
      if ((tag === "object" || tag === "embed") && (element.hasAttribute("data") || element.hasAttribute("src"))) {
        problems.push(at(`<${tag}> 외부 문서`));
      }
      if (tag === "style") problems.push(...findCssProblems(element.textContent ?? "").map(at));
      for (const name of element.getAttributeNames()) {
        const value = element.getAttribute(name) ?? "";
        const lower = name.toLowerCase();
        if (lower.startsWith("on")) problems.push(at(`이벤트 핸들러 속성 <${tag} ${name}>`));
        if (lower === "srcdoc") {
          // 속성 값이라 위 문자열 검사만으로는 안 된다. 안쪽 문서를 같은 규칙으로 다시 검사한다.
          problems.push(...collectProblems(value, hosts, at(`<${tag} srcdoc>`)));
          continue;
        }
        // URL 속성 밖도 본다(SVG <set to="javascript:…"> 같은 경로). 오탐이면 스냅샷 생성이 실패하는 안전한 쪽이다.
        if (isScriptUrl(value, lower)) {
          // React form action(action={함수})은 SSR에서 action="javascript:throw…"로 남는다. 생성은 그대로 실패시키고
          // 원인과 고칠 방법을 문구로 안내한다(P2 계획 0-8, PR #11 리뷰 9).
          const formHint =
            (tag === "form" && lower === "action") || lower === "formaction" ? ` — ${FORM_ACTION_HINT}` : "";
          problems.push(at(`실행 URL <${tag} ${name}>${formHint}`));
        }
        if (SVG_ANIMATION_ELEMENTS.has(tag.toLowerCase()) && lower === "attributename" && /^(?:xlink:)?href$/i.test(value.trim())) {
          problems.push(at(`href를 바꾸는 SVG 애니메이션 <${tag}>`));
        }
        if (lower === "style") problems.push(...findCssProblems(value).map(at));
        // SVG 프레젠테이션 속성의 url(…)은 CSS와 같은 규칙으로 본다(외부 문서 참조, PR #18 리뷰 3). url(#조각)은 허용.
        if (SVG_PAINT_URL_ATTRIBUTES.has(lower)) {
          problems.push(...findCssProblems(value).map((p) => at(`<${tag} ${name}> ${p}`)));
        }
        if (URL_ATTRIBUTES.has(lower)) {
          for (const candidate of urlCandidates(lower, value)) {
            const problem = checkAttributeUrl(element, lower, candidate);
            if (problem) problems.push(at(problem));
          }
        }
      }
    }
  }
  return problems;
}

/**
 * 결과 HTML이 서버·스크립트·외부 자원 없이 열리는지 검사한다. 문제가 하나라도 있으면 throw.
 * - 문자열: `<script`(대소문자 무시), `/_next/`, `localhost`, `hosts`(run.mjs는 `--base` 호스트를 넘긴다)
 * - 요소: script·noscript·base·frame 등, `<meta http-equiv=refresh>`, `iframe[src]`, `object`·`embed`의 문서
 * - 속성: `on*`, 실행 URL(isScriptUrl), URL 속성의 외부·루트 경로(checkAttributeUrl), style 속성의 CSS
 * - CSS: `<style>` 내용(findCssProblems)
 * - `<template>` 내용과 `iframe[srcdoc]` 문서는 재귀로 같은 검사를 한다(PR #11 권고 1·3).
 * @param {string} html
 * @param {{ hosts?: string[] }} [options]
 */
export function assertSelfContained(html, { hosts = [] } = {}) {
  const problems = collectProblems(html, hosts, "");
  if (problems.length > 0) {
    const shown = problems.slice(0, 10).join(", ");
    const more = problems.length > 10 ? ` 외 ${problems.length - 10}건` : "";
    throw new Error(`스냅샷에 실행·외부 참조가 남아 있습니다: ${shown}${more}`);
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

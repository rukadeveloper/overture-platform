// npm run snapshot — 개발 서버가 렌더한 화면을 스크립트 없는 정적 HTML로 저장한다(UI.md 1절).
// 전제: 다른 터미널에서 `npm run dev`가 떠 있다. 이 스크립트는 서버를 띄우지 않는다.
// 옵션: --base <url>(기본 http://localhost:3000), --only <screen id>
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { SCREENS } from "./screens.mjs";
import {
  THEME_LABEL,
  applyTheme,
  assertNoStreamingBoundaries,
  assertSelfContained,
  buildWrapper,
  classifyCssUrl,
  parseCliArgs,
  replaceLinkWithStyle,
  resolveStylesheetHref,
  rewriteCssUrls,
  stripRuntime,
  stripSourceMapComments,
} from "./transform.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FONT_SOURCE_DIR = path.join(ROOT, "src", "styles", "fonts");
const OUT_DIR = path.join(ROOT, "docs", "ui-structure", "snapshots");
const ASSET_DIR = path.join(OUT_DIR, "assets");
const REQUEST_TIMEOUT_MS = 120_000; // dev 서버 첫 요청은 컴파일 때문에 느리다
const SIZE_WARN_BYTES = 3 * 1024 * 1024;

const causeOf = (error) => error?.cause?.code ?? error?.name ?? "unknown";

/**
 * 요청하고 상태 코드를 확인한 뒤 본문까지 읽는다. 타임아웃(AbortSignal)은 본문 읽기에도 걸리므로
 * 연결 실패와 본문 읽기 실패를 각각 알아볼 수 있는 메시지로 바꾼다.
 * @param {"text" | "bytes"} kind
 */
async function fetchBody(url, base, kind, expectedStatus = 200) {
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), redirect: "manual" });
  } catch (error) {
    throw new Error(`개발 서버(npm run dev)가 ${base}에서 응답하지 않습니다 (원인: ${causeOf(error)}, 요청: ${url})`);
  }
  if (response.status !== expectedStatus) {
    throw new Error(`${url} 응답이 ${response.status}입니다(기대 ${expectedStatus}).`);
  }
  try {
    return kind === "text" ? await response.text() : Buffer.from(await response.arrayBuffer());
  } catch (error) {
    throw new Error(
      `개발 서버(npm run dev) 응답 본문을 ${REQUEST_TIMEOUT_MS / 1000}초 안에 다 받지 못했습니다 (원인: ${causeOf(error)}, 요청: ${url})`,
    );
  }
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** src/styles/fonts 아래 woff2를 SHA-256으로 찾을 수 있게 모은다. */
async function indexSourceFonts() {
  const index = new Map();
  const entries = await readdir(FONT_SOURCE_DIR, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".woff2")) continue;
    const file = path.join(entry.parentPath, entry.name);
    index.set(sha256(await readFile(file)), file);
  }
  return index;
}

/** 내용이 같으면 쓰지 않는다. 바뀌었으면 true. */
async function writeIfChanged(file, content) {
  const next = typeof content === "string" ? Buffer.from(content, "utf8") : content;
  const prev = await readFile(file).catch(() => null);
  if (prev && prev.equals(next)) return false;
  await writeFile(file, next);
  return true;
}

async function copyIfChanged(from, to) {
  const [a, b] = await Promise.all([readFile(from), readFile(to).catch(() => null)]);
  if (b && a.equals(b)) return false;
  await copyFile(from, to);
  return true;
}

function createFontResolver(base, fontIndex) {
  /** @type {Map<string, Promise<string>>} */
  const cache = new Map();
  const copiedLicenses = new Map(); // assets/LICENSE.txt → 원본 경로

  async function materialize(url) {
    const hash = sha256(await fetchBody(url, base, "bytes"));
    const source = fontIndex.get(hash);
    if (!source) {
      throw new Error(`${url}의 SHA-256(${hash})과 같은 폰트가 src/styles/fonts에 없습니다.`);
    }
    const license = path.join(path.dirname(source), "LICENSE.txt");
    const licenseTarget = path.join(ASSET_DIR, "LICENSE.txt");
    const knownLicense = copiedLicenses.get(licenseTarget);
    if (knownLicense && knownLicense !== license) {
      const [a, b] = await Promise.all([readFile(knownLicense), readFile(license)]);
      if (!a.equals(b)) throw new Error(`라이선스가 다른 폰트가 둘 이상입니다: ${knownLicense}, ${license} — assets 규칙을 추가하세요.`);
    }
    await mkdir(ASSET_DIR, { recursive: true });
    await copyIfChanged(source, path.join(ASSET_DIR, path.basename(source)));
    await copyIfChanged(license, licenseTarget);
    copiedLicenses.set(licenseTarget, license);
    return `assets/${path.basename(source)}`;
  }

  return {
    /** CSS 안 URL 목록을 미리 받아 둔다(rewriteCssUrls의 resolve는 동기 함수라서). */
    async prepare(css, stylesheetUrl) {
      const urls = [];
      rewriteCssUrls(css, (raw) => {
        urls.push(classifyCssUrl(raw, stylesheetUrl).url);
        return raw;
      });
      const resolved = new Map();
      for (const url of urls) {
        if (!cache.has(url)) cache.set(url, materialize(url));
        resolved.set(url, await cache.get(url));
      }
      return (raw) => resolved.get(classifyCssUrl(raw, stylesheetUrl).url);
    },
  };
}

/**
 * 링크된 CSS를 같은 자리의 `<style>`로 바꾸고(캐스케이드 순서·media 유지) 인라인 `<style>`의 URL도 고친다.
 * 개발 서버 출처 밖의 스타일시트는 받지 않는다.
 */
async function inlineStyles(document, pageUrl, base, fonts) {
  for (const style of document.querySelectorAll("style")) {
    const css = style.textContent ?? "";
    style.textContent = rewriteCssUrls(css, await fonts.prepare(css, pageUrl));
  }
  const links = [...document.querySelectorAll("link[rel]")].filter((link) =>
    link.getAttribute("rel").toLowerCase().split(/\s+/).includes("stylesheet"),
  );
  for (const link of links) {
    const href = resolveStylesheetHref(link.getAttribute("href") ?? "", pageUrl, base);
    const css = stripSourceMapComments(await fetchBody(href, base, "text"));
    replaceLinkWithStyle(link, rewriteCssUrls(css, await fonts.prepare(css, href)));
  }
}

async function snapshotScreen(screen, base, fonts) {
  const { host, hostname } = new URL(base);
  const guard = { hosts: [host, hostname] }; // --base 호스트가 결과에 남으면 실패
  const figures = [];
  for (const variant of screen.variants) {
    const pageUrl = new URL(variant.path, base).href;
    const html = await fetchBody(pageUrl, base, "text", variant.status ?? 200);
    assertNoStreamingBoundaries(html, variant.path);

    const dom = new JSDOM(html); // 기본값: 스크립트를 실행하지 않는다
    await inlineStyles(dom.window.document, pageUrl, base, fonts);
    stripRuntime(dom.window.document);
    const staticHtml = dom.serialize();

    for (const theme of variant.themes) {
      const themed = new JSDOM(staticHtml);
      applyTheme(themed.window.document, theme);
      const themedHtml = themed.serialize();
      assertSelfContained(themedHtml, guard);
      for (const width of variant.widths) {
        const height = variant.height[width];
        if (!height) throw new Error(`${screen.id} ${variant.label}: 폭 ${width}의 높이가 없습니다.`);
        figures.push({
          caption: `${variant.label} · ${THEME_LABEL[theme]} · ${width}px`,
          width,
          height,
          html: themedHtml,
        });
      }
    }
  }
  const wrapper = buildWrapper({
    title: screen.title,
    routes: screen.variants.map((v) => v.path),
    figures,
  });
  assertSelfContained(wrapper, guard); // iframe srcdoc 안까지 재귀 검사
  const file = path.join(OUT_DIR, `${screen.id}.html`);
  const changed = await writeIfChanged(file, wrapper);
  const bytes = Buffer.byteLength(wrapper, "utf8");
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  console.log(`${changed ? "저장" : "변경 없음"}: ${rel} (${(bytes / 1024).toFixed(1)} KB, iframe ${figures.length}개)`);
  if (bytes > SIZE_WARN_BYTES) console.warn(`경고: ${rel}가 3MB를 넘습니다. 변형 수나 CSS 크기를 확인하세요.`);
}

async function main() {
  const { base, only } = parseCliArgs(process.argv.slice(2));
  const screens = only ? SCREENS.filter((s) => s.id === only) : SCREENS;
  if (screens.length === 0) throw new Error(`--only ${only}: screens.mjs에 없는 화면입니다.`);
  await mkdir(OUT_DIR, { recursive: true });
  const fonts = createFontResolver(base, await indexSourceFonts());
  for (const screen of screens) await snapshotScreen(screen, base, fonts);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

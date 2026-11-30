// @vitest-environment node
// 저장소에 커밋된 스냅샷(docs/ui-structure/snapshots)의 구성과 안전성을 검사한다.
// 잡는 것: screens.mjs의 화면에 스냅샷 파일이 없음, screens.mjs에 없는 스냅샷 파일(고아),
//          iframe 순서·크기·테마가 screens.mjs와 다름, 스크립트·이벤트 핸들러·외부 참조가 들어감(손 편집 포함),
//          참조한 assets 파일이나 폰트 라이선스가 없음.
// 못 잡는 것: 화면 코드를 바꾸고 `npm run snapshot`을 다시 돌리지 않아 내용이 낡은 경우,
//             안전 규칙을 지키는 범위의 손 편집. 이것은 PR 리뷰(UI.md 1절 순서)로 확인한다.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { SCREENS } from "./screens.mjs";
import { THEME_LABEL, assertSelfContained } from "./transform.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SNAPSHOT_DIR = path.join(ROOT, "docs", "ui-structure", "snapshots");

describe("스냅샷 폴더", () => {
  it("screens.mjs에 없는 *.html(고아 스냅샷)이 없다", () => {
    const ids = new Set(SCREENS.map((s) => s.id));
    const orphans = readdirSync(SNAPSHOT_DIR)
      .filter((name) => name.endsWith(".html"))
      .filter((name) => !ids.has(name.slice(0, -".html".length)));
    expect(orphans).toEqual([]);
  });
});

describe.each(SCREENS)("스냅샷 $id", (screen) => {
  const file = path.join(SNAPSHOT_DIR, `${screen.id}.html`);
  const read = () => readFileSync(file, "utf8");

  it("파일이 있다", () => {
    expect(existsSync(file)).toBe(true);
  });

  it("래퍼와 모든 iframe 문서에 스크립트·이벤트 핸들러·/_next/·localhost가 없다", () => {
    const html = read();
    expect(() => assertSelfContained(html)).not.toThrow();
    const frames = [...new JSDOM(html).window.document.querySelectorAll("iframe")];
    expect(frames.length).toBeGreaterThan(0);
    for (const frame of frames) {
      expect(frame.hasAttribute("sandbox")).toBe(false);
      expect(() => assertSelfContained(frame.getAttribute("srcdoc"))).not.toThrow();
    }
  });

  it("iframe이 screens.mjs의 변형(테마 × 폭)과 같은 순서·크기로 있다", () => {
    const expected = screen.variants.flatMap((v) =>
      v.themes.flatMap((theme) =>
        v.widths.map((w) => ({ title: `${v.label} · ${THEME_LABEL[theme]} · ${w}px`, width: String(w), height: String(v.height[w]), theme })),
      ),
    );
    const frames = [...new JSDOM(read()).window.document.querySelectorAll("iframe")];
    expect(
      frames.map((f) => {
        const inner = new JSDOM(f.getAttribute("srcdoc")).window.document;
        return {
          title: f.title,
          width: f.getAttribute("width"),
          height: f.getAttribute("height"),
          theme: inner.documentElement.classList.contains("dark") ? "dark" : "light",
        };
      }),
    ).toEqual(expected);
  });

  it("참조하는 assets 파일이 있고 폰트 옆에 OFL 라이선스가 있다", () => {
    const refs = new Set([...read().matchAll(/url\(&quot;(assets\/[^&]+)&quot;\)/g)].map((m) => m[1]));
    for (const ref of refs) expect(existsSync(path.join(SNAPSHOT_DIR, ref)), ref).toBe(true);
    if ([...refs].some((ref) => ref.endsWith(".woff2"))) {
      expect(readFileSync(path.join(SNAPSHOT_DIR, "assets", "LICENSE.txt"), "utf8")).toContain("SIL Open Font License");
    }
  });
});

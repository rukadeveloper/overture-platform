// @vitest-environment node
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_BASE,
  STREAMING_MARKERS,
  applyTheme,
  assertNoStreamingBoundaries,
  assertSelfContained,
  buildWrapper,
  classifyCssUrl,
  escapeHtml,
  parseCliArgs,
  rewriteCssUrls,
  stripRuntime,
  stripSourceMapComments,
  toSrcdoc,
} from "./transform.mjs";

const docOf = (html) => new JSDOM(html).window.document;

describe("stripRuntime", () => {
  const html = `<!DOCTYPE html><html class="dark"><head>
    <link rel="stylesheet" href="/_next/static/chunks/a.css" data-precedence="next">
    <link rel="preload" as="script" href="/_next/static/chunks/hmr.js">
    <link rel="modulepreload" href="/_next/static/chunks/m.js">
    <link rel="icon" href="/favicon.ico">
    <link rel="expect" href="#_R_" blocking="render">
    <script src="/_next/static/chunks/main.js" async></script>
    <script type="module">import "x";</script>
    <script nonce="abc">self.__next_f=[]</script>
  </head><body><main nonce="n1" onclick="alert(1)"><h1>kit 모음</h1><p>본문</p></main></body></html>`;

  it("스크립트·preload·modulepreload·icon·expect 링크를 지우고 stylesheet는 남긴다", () => {
    const document = stripRuntime(docOf(html));
    expect(document.querySelectorAll("script")).toHaveLength(0);
    const rels = [...document.querySelectorAll("link")].map((l) => l.getAttribute("rel"));
    expect(rels).toEqual(["stylesheet"]);
  });

  it("nonce와 on* 속성을 지우고 본문 요소는 그대로 둔다", () => {
    const document = stripRuntime(docOf(html));
    const main = document.querySelector("main");
    expect(main.hasAttribute("nonce")).toBe(false);
    expect(main.hasAttribute("onclick")).toBe(false);
    expect(document.querySelector("h1").textContent).toBe("kit 모음");
    expect(document.querySelector("p").textContent).toBe("본문");
    expect(document.documentElement.className).toBe("dark");
  });
});

describe("assertNoStreamingBoundaries", () => {
  it.each(STREAMING_MARKERS)("마커 %s가 있으면 path를 담아 throw한다", (marker) => {
    expect(() => assertNoStreamingBoundaries(`<main>${marker}</main>`, "/dev/kit")).toThrow(/\/dev\/kit/);
  });

  it("실측한 스트리밍 응답 조각에서 throw한다", () => {
    const streamed =
      '<main><!--$?--><template id="B:0"></template><p>fallback</p><!--/$--></main>' +
      '<div hidden id="S:0"><p>streamed</p></div><script>$RC("B:0","S:0")</script>';
    expect(() => assertNoStreamingBoundaries(streamed, "/x")).toThrow(/Suspense/);
  });

  it("완료된 경계 주석(<!--$-->)만 있는 HTML은 통과한다", () => {
    expect(() => assertNoStreamingBoundaries("<div hidden><!--$--><!--/$--></div><main>ok</main>", "/x")).not.toThrow();
  });
});

describe("applyTheme", () => {
  it('"light"는 dark 클래스만 지우고 다른 클래스는 유지한다', () => {
    const document = applyTheme(docOf('<html class="dark h-full antialiased"><body></body></html>'), "light");
    expect([...document.documentElement.classList]).toEqual(["h-full", "antialiased"]);
  });

  it('"dark"는 원래 없어도 dark 클래스를 붙인다', () => {
    const document = applyTheme(docOf('<html class="h-full"><body></body></html>'), "dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.classList.contains("h-full")).toBe(true);
  });

  it("알 수 없는 테마는 throw한다", () => {
    expect(() => applyTheme(docOf("<html></html>"), "sepia")).toThrow();
  });
});

describe("rewriteCssUrls", () => {
  const resolve = (url) => `assets/${url.split("/").pop()}`;

  it("따옴표 없음·큰따옴표·작은따옴표 세 형태를 모두 resolve 결과로 바꾼다", () => {
    const css = [
      "a{src:url(/_next/static/media/a.woff2)}",
      'b{src:url("../media/b.woff2") format("woff2")}',
      "c{src:url( '/_next/static/media/c.woff2' )}",
    ].join("\n");
    expect(rewriteCssUrls(css, resolve)).toBe(
      [
        'a{src:url("assets/a.woff2")}',
        'b{src:url("assets/b.woff2") format("woff2")}',
        'c{src:url("assets/c.woff2")}',
      ].join("\n"),
    );
  });

  it("data: URL과 local()은 건드리지 않는다", () => {
    const resolve = vi.fn(() => "x");
    const css = 'a{background:url(data:image/png;base64,AAAA)}b{src:url("DATA:font/woff2;base64,BB")}c{src:local(Arial)}';
    expect(rewriteCssUrls(css, resolve)).toBe(css);
    expect(resolve).not.toHaveBeenCalled();
  });

  it("resolve가 throw하면 그대로 전파한다", () => {
    expect(() =>
      rewriteCssUrls("a{background:url(/img.png)}", () => {
        throw new Error("처리 못 함");
      }),
    ).toThrow("처리 못 함");
  });
});

describe("classifyCssUrl", () => {
  const sheet = "http://localhost:3000/_next/static/chunks/src_styles_x._.css";

  it("스타일시트 기준 상대 경로의 woff2를 /_next/static/media 절대 URL로 푼다", () => {
    expect(classifyCssUrl("../media/PretendardVariable-s.p.abc.woff2", sheet)).toEqual({
      kind: "font",
      url: "http://localhost:3000/_next/static/media/PretendardVariable-s.p.abc.woff2",
    });
  });

  it.each(["/images/bg.png", "https://cdn.example.com/f.woff2", "../media/x.ttf", "#filter"])(
    "그 밖의 URL(%s)은 throw한다",
    (raw) => {
      expect(() => classifyCssUrl(raw, sheet)).toThrow(/처리하지 못하는 CSS URL/);
    },
  );
});

describe("stripSourceMapComments", () => {
  it("sourceMappingURL 주석만 지운다", () => {
    const css = "/* [project]/a.css */\na{color:red}\n/*# sourceMappingURL=a.css.map*/";
    expect(stripSourceMapComments(css)).toBe("/* [project]/a.css */\na{color:red}\n");
  });
});

describe("assertSelfContained", () => {
  it.each([
    ["대문자 <SCRIPT>", "<html><body><SCRIPT>1</SCRIPT></body></html>"],
    ['href="/_next/…"', '<html><head><link rel="stylesheet" href="/_next/static/a.css"></head></html>'],
    ["localhost", '<html><body><a href="http://localhost:3000/">x</a></body></html>'],
    ["on* 속성", '<html><body><img alt="" onerror="x()"></body></html>'],
    ["javascript: URL", '<html><body><a href="javascript:void 0">x</a></body></html>'],
  ])("%s가 있으면 throw한다", (_name, html) => {
    expect(() => assertSelfContained(html)).toThrow(/실행·외부 참조/);
  });

  it("정적인 문서는 통과한다", () => {
    expect(() =>
      assertSelfContained('<!DOCTYPE html><html><head><style>a{src:url("assets/a.woff2")}</style></head><body><p>ok</p></body></html>'),
    ).not.toThrow();
  });
});

describe("toSrcdoc", () => {
  const original =
    '<!DOCTYPE html><html class="dark"><head><style>a::before{content:"&";}</style></head>' +
    "<body><p title=\"A &amp; B\">&lt;tag&gt; &amp; '홑따옴표'</p></body></html>";

  it("&와 \"만 이스케이프하고 <는 그대로 둔다", () => {
    const escaped = toSrcdoc(original);
    expect(escaped).not.toContain('"');
    expect(escaped).toContain("<p title=&quot;A &amp;amp; B&quot;>");
    expect(escaped.startsWith("<!DOCTYPE html><html")).toBe(true);
  });

  it("iframe 속성으로 넣어 다시 읽으면 원문과 같다", () => {
    const document = docOf(`<iframe srcdoc="${toSrcdoc(original)}"></iframe>`);
    expect(document.querySelector("iframe").getAttribute("srcdoc")).toBe(original);
  });
});

describe("escapeHtml", () => {
  it("글자용 특수문자를 바꾼다", () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });
});

describe("buildWrapper", () => {
  const inner = '<!DOCTYPE html><html class="dark"><head></head><body><h1 class="a">kit "모음" & 견본</h1></body></html>';
  const input = {
    title: "P1 kit 기본 컴포넌트 모음",
    routes: ["/dev/kit"],
    figures: [
      { caption: "kit 모음 · 다크 · 1280px", width: 1280, height: 3000, html: inner },
      { caption: "kit 모음 · 다크 · 360px", width: 360, height: 5200, html: inner },
      { caption: "kit 모음 · 라이트 · 1280px", width: 1280, height: 3000, html: inner.replace(' class="dark"', "") },
    ],
  };

  it("스크립트·sandbox가 없고 figure·iframe 수가 입력 수와 같다", () => {
    const html = buildWrapper(input);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain("sandbox");
    const document = docOf(html);
    expect(document.querySelectorAll("figure")).toHaveLength(3);
    const frames = [...document.querySelectorAll("iframe")];
    expect(frames.map((f) => [f.title, f.width, f.height])).toEqual([
      ["kit 모음 · 다크 · 1280px", "1280", "3000"],
      ["kit 모음 · 다크 · 360px", "360", "5200"],
      ["kit 모음 · 라이트 · 1280px", "1280", "3000"],
    ]);
    expect(frames[0].getAttribute("srcdoc")).toBe(inner);
    expect(document.querySelector("li code").textContent).toBe("/dev/kit");
    expect(() => assertSelfContained(html)).not.toThrow();
  });

  it("같은 입력이면 같은 출력이고 생성 시각 같은 가변 값이 없다", () => {
    const a = buildWrapper(input);
    expect(buildWrapper(structuredClone(input))).toBe(a);
    expect(a).not.toMatch(/20\d\d-\d\d-\d\d|\b[0-9a-f]{40}\b/);
  });

  it("래퍼 스타일에 색 리터럴이 없다(시스템 색 키워드만)", () => {
    const style = docOf(buildWrapper(input)).querySelector("style").textContent;
    expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl|oklch/i);
  });
});

describe("parseCliArgs", () => {
  it("기본 base는 localhost:3000이다", () => {
    expect(parseCliArgs([])).toEqual({ base: DEFAULT_BASE, only: undefined });
  });

  it("--base·--only를 읽고 base 끝의 경로를 버린다", () => {
    expect(parseCliArgs(["--base", "http://127.0.0.1:3001/", "--only", "p1_kit"])).toEqual({
      base: "http://127.0.0.1:3001",
      only: "p1_kit",
    });
  });

  it("URL이 아닌 base와 모르는 옵션은 throw한다", () => {
    expect(() => parseCliArgs(["--base", "nope"])).toThrow(/URL이 아닙니다/);
    expect(() => parseCliArgs(["--wat"])).toThrow();
  });
});

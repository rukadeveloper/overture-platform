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
  findCssProblems,
  findHostReference,
  isScriptUrl,
  parseCliArgs,
  replaceLinkWithStyle,
  resolveStylesheetHref,
  rewriteCssUrls,
  splitCssComments,
  stripCssComments,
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

// ---------------------------------------------------------------------------
// PR #11 리뷰 회귀 테스트: 리뷰어 우회 입력(scratchpad sec.mjs·sec2.mjs·sec3.mjs)을 옮겼다.
// ---------------------------------------------------------------------------

/** 리뷰어 우회 입력. clean = stripRuntime이 위험 요소를 지워 검사를 통과해야 함, throw = 검사가 막아야 함 */
const REVIEW_CASES = [
  ["upperScript", "<html><body><SCRIPT>alert(1)</SCRIPT></body></html>", "clean"],
  ["svgScript", "<html><body><svg><script>alert(1)</script></svg></body></html>", "clean"],
  ["svgScriptXlink", '<html><body><svg><script xlink:href="data:,alert(1)"></script></svg></body></html>', "clean"],
  ["onUpper", '<html><body><img src=x OnError="alert(1)"></body></html>', "throw"],
  ["svgOnload", '<html><body><svg onload="alert(1)"></svg></body></html>', "clean"],
  ["jsHref", '<html><body><a href="JaVaScRiPt:alert(1)">x</a></body></html>', "throw"],
  ["jsTab", '<html><body><a href="java&#9;script:alert(1)">x</a></body></html>', "throw"],
  ["jsCtrl", '<html><body><a href="&#1;javascript:alert(1)">x</a></body></html>', "throw"],
  ["jsNewline", '<html><body><a href="&#10;javascript:alert(1)">x</a></body></html>', "throw"],
  ["formaction", '<html><body><form><button formaction="javascript:alert(1)">x</button></form></body></html>', "throw"],
  [
    "formActionReact",
    "<html><body><form action=\"javascript:throw new Error('A React form was unexpectedly submitted.')\"><button>x</button></form></body></html>",
    "throw",
  ],
  ["xlinkHref", '<html><body><svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg></body></html>', "throw"],
  ["srcsetJs", '<html><body><img srcset="javascript:alert(1) 1x"></body></html>', "throw"],
  ["metaRefresh", '<html><head><meta http-equiv="refresh" content="0;url=javascript:alert(1)"></head></html>', "clean"],
  ["metaRefreshExt", '<html><head><meta http-equiv="Refresh" content="0;url=https://example.com/"></head></html>', "clean"],
  ["base", '<html><head><base href="https://example.com/"></head></html>', "clean"],
  ["iframeSrcdoc", '<html><body><iframe srcdoc="<script>alert(1)</script>"></iframe></body></html>', "throw"],
  ["iframeSrcdocEsc", '<html><body><iframe srcdoc="&lt;img src=x onerror=alert(1)&gt;"></iframe></body></html>', "throw"],
  ["iframeDataUrl", '<html><body><iframe src="data:text/html,%3Cscript%3Ealert(1)%3C/script%3E"></iframe></body></html>', "throw"],
  ["objectData", '<html><body><object data="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="></object></body></html>', "throw"],
  ["embed", '<html><body><embed src="javascript:alert(1)"></body></html>', "throw"],
  ["templateScript", "<html><body><template><img src=x onerror=alert(1)></template></body></html>", "throw"],
  ["styleAttrExt", '<html><body><div style="background:url(https://example.com/t.png)"></div></body></html>', "throw"],
  ["imgExt", '<html><body><img src="https://example.com/t.png"></body></html>', "throw"],
  ["linkExtStylesheet", '<html><head><link rel="stylesheet" href="https://example.com/x.css"></head></html>', "throw"],
  ["importInStyle", '<html><head><style>@import "https://example.com/x.css";</style></head></html>', "throw"],
  ["mathml", "<html><body><math><mtext><table><mglyph><style><img src=x onerror=alert(1)>", "throw"],
  ["noscript", '<html><body><noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript></body></html>', "clean"],
  // sec2·sec3: jsdom(스크립트 꺼짐)에서는 style 글자, 브라우저(스크립트 켜짐)에서는 살아 있는 img onerror
  ["noscriptStyle", "<html><body><noscript><style></noscript><img src=x onerror=alert(1)></style></noscript></body></html>", "clean"],
];

describe("PR #11 회귀: 리뷰어 우회 입력", () => {
  it.each(REVIEW_CASES)("%s — 원문 그대로는 assertSelfContained가 막는다", (_name, html) => {
    expect(() => assertSelfContained(html)).toThrow(/실행·외부 참조/);
  });

  it.each(REVIEW_CASES)("%s — stripRuntime 뒤 결과: %s", (_name, html, expected) => {
    const dom = new JSDOM(html);
    stripRuntime(dom.window.document);
    const out = dom.serialize();
    if (expected === "throw") {
      expect(() => assertSelfContained(out)).toThrow(/실행·외부 참조/);
    } else {
      expect(() => assertSelfContained(out)).not.toThrow();
      expect(out).not.toMatch(/alert|onerror|example\.com|noscript|<base|refresh/i);
    }
  });

  it.each(REVIEW_CASES.filter(([, , e]) => e === "throw"))(
    "%s — 래퍼 iframe srcdoc 안에 들어가도 래퍼 검사가 막는다",
    (_name, html) => {
      const dom = new JSDOM(html);
      stripRuntime(dom.window.document);
      const wrapper = buildWrapper({
        title: "t",
        routes: ["/"],
        figures: [{ caption: "c", width: 1, height: 1, html: dom.serialize() }],
      });
      expect(() => assertSelfContained(wrapper)).toThrow(/<iframe srcdoc>/);
    },
  );
});

describe("PR #11 회귀: stripRuntime 추가 제거", () => {
  it("noscript·base·meta refresh를 지우고 다른 meta는 남긴다", () => {
    const document = stripRuntime(
      docOf(
        '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="REFRESH" content="0">' +
          '<meta http-equiv="content-language" content="ko"><base href="/x/"></head><body><noscript><p>n</p></noscript><p>본문</p></body></html>',
      ),
    );
    expect(document.querySelectorAll("noscript, base")).toHaveLength(0);
    const metas = [...document.querySelectorAll("meta")].map(
      (m) => m.getAttribute("name") ?? m.getAttribute("http-equiv") ?? "charset",
    );
    expect(metas).toEqual(["charset", "viewport", "content-language"]);
    expect(document.querySelector("p").textContent).toBe("본문");
  });

  it("template 안의 script·on* 속성도 지운다", () => {
    const document = stripRuntime(docOf('<html><body><template><script>1</script><b onclick="x()">t</b></template></body></html>'));
    const content = document.querySelector("template").content;
    expect(content.querySelectorAll("script")).toHaveLength(0);
    expect(content.querySelector("b").hasAttribute("onclick")).toBe(false);
  });
});

describe("PR #11 회귀: isScriptUrl (브라우저 URL 파서 규칙)", () => {
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "jav\na\rscript:alert(1)",
    "\u0001javascript:alert(1)",
    " \u0000\u001fjavascript:alert(1)",
    "vbscript:msgbox(1)",
    "a.png 1x, javascript:alert(1) 2x",
  ])("%j → 실행 URL", (value) => {
    expect(isScriptUrl(value)).toBe(true);
  });

  it.each(["#tokens", "/dev/kit", "assets/a.woff2", "data:image/png;base64,AA", "javascript", "my-javascript:x", "a, b"])(
    "%j → 아님",
    (value) => {
      expect(isScriptUrl(value)).toBe(false);
    },
  );
});

describe("PR #11 회귀: 외부 참조 검사", () => {
  const page = (body, head = "") => `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

  it.each([
    ["https 이미지", '<img src="https://example.com/t.png" alt="">'],
    ["http 이미지", '<img src="http://example.com/t.png" alt="">'],
    ["//호스트 이미지", '<img src="//example.com/t.png" alt="">'],
    ["백슬래시 호스트 이미지", '<img src="\\\\example.com/t.png" alt="">'],
    ["루트 경로 이미지", '<img src="/images/a.png" alt="">'],
    ["srcset 두 번째 후보", '<img src="assets/a.png" srcset="assets/a.png 1x, https://example.com/b.png 2x" alt="">'],
    ["video poster", '<video poster="https://example.com/p.png"></video>'],
    ["svg image xlink:href", '<svg><image xlink:href="https://example.com/i.png"></image></svg>'],
    ["svg use href", '<svg><use href="https://example.com/s.svg#i"></use></svg>'],
    ["a ping", '<a href="#x" ping="https://example.com/p">x</a>'],
    ["a 외부 링크(예외 없음)", '<a href="https://example.com/">x</a>'],
    ["iframe src(상대 경로라도)", '<iframe src="assets/x.html"></iframe>'],
    ["embed data:", '<embed src="data:text/html,x">'],
    ["a data:", '<a href="data:text/html,x">x</a>'],
    ["style 속성 url()", "<div style=\"background-image: url('https://example.com/t.png')\"></div>"],
    ["style 속성 image-set()", '<div style="background-image: image-set(&quot;https://example.com/t.png&quot; 1x)"></div>'],
    ["SVG set to=javascript:", '<svg><a><set attributeName="href" to="javascript:alert(1)"></set><text>x</text></a></svg>'],
  ])("%s → throw", (_name, body) => {
    expect(() => assertSelfContained(page(body))).toThrow(/실행·외부 참조/);
  });

  it("--base 호스트가 남아 있으면 throw한다(hosts 옵션)", () => {
    const html = page("<p>http 서버 127.0.0.1:3001 에서 생성</p>");
    expect(() => assertSelfContained(html)).not.toThrow();
    expect(() => assertSelfContained(html, { hosts: ["127.0.0.1:3001"] })).toThrow(/127\.0\.0\.1:3001 참조/);
  });

  it("허용: #조각, 내비게이션 상대 경로, assets/, 미디어 data:, 일반 meta", () => {
    const html = page(
      '<a href="#tokens">목차</a><a href="/dev/kit">kit</a><form action="/search"><button formaction="./go">x</button></form>' +
        '<img src="assets/a.png" srcset="assets/a.png 1x, assets/b.png 2x" alt=""><img src="data:image/png;base64,AA" alt="">' +
        '<svg><use href="#icon"></use></svg><div style="background:url(assets/bg.png)"></div>',
      '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title>',
    );
    expect(() => assertSelfContained(html)).not.toThrow();
  });

  it("중첩 srcdoc을 몇 겹이든 따라가며 검사한다", () => {
    const inner = page('<img src="https://example.com/t.png" alt="">');
    const middle = page(`<iframe srcdoc="${toSrcdoc(inner)}"></iframe>`);
    const outer = page(`<iframe srcdoc="${toSrcdoc(middle)}"></iframe>`);
    expect(() => assertSelfContained(outer)).toThrow(/<iframe srcdoc>: <iframe srcdoc>: 외부·실행 URL/);
  });
});

describe("PR #11 회귀: findCssProblems", () => {
  it.each([
    ["@import 문자열", '@import "https://example.com/x.css";'],
    ["@import 상대 문자열", "@import 'z.css';"],
    ["@import url()", "@import url(w.css);"],
    ["대문자 @IMPORT", "@IMPORT url(w.css);"],
    ["url() https", "a{background:url(https://example.com/t.png)}"],
    ["url() //호스트", 'a{background:url("//example.com/t.png")}'],
    ["url() 루트 경로", "a{background:url(/q.png)}"],
    ["url() javascript", "a{background:url(javascript:alert(1))}"],
    ["대문자 URL()", 'b{background:URL( "x.png" )}'],
    ["이스케이프 u\\72l()", "d{background:u\\72l(https://example.com/v.png)}"],
    ["image-set() 문자열", 'c{background:image-set("y.png" 1x)}'],
    ["-webkit-image-set() 문자열", "c{background:-webkit-image-set('https://example.com/y.png' 1x)}"],
    ["사용자 속성 안 url()", "e{--x:url(/q.png)}"],
    ["url() 밖 주소", 'f{--src:"https://example.com/a.css"}'],
  ])("%s → 문제", (_name, css) => {
    expect(findCssProblems(css)).not.toEqual([]);
  });

  it("허용: assets/, data:, #조각, 주석 안 주소, Tailwind 변형 선택자(file:·hover:)", () => {
    const css = [
      "/*! tailwindcss v4.3.3 | MIT License | https://tailwindcss.com */",
      '@font-face{font-family:p;src:url("assets/PretendardVariable.woff2") format("woff2")}',
      "a{background:url(data:image/png;base64,AA)}",
      "b{filter:url(#f)}",
      ".file\\:text-sm::file-selector-button{font-size:.875rem}",
      ".hover\\:bg-surface:hover{background:var(--surface)}",
      ".\\32 xl\\:p-4{padding:1rem}",
      "c{src:local(Arial)}",
    ].join("\n");
    expect(findCssProblems(css)).toEqual([]);
  });

  it("<style> 안 문제는 assertSelfContained가 잡는다", () => {
    expect(() =>
      assertSelfContained("<html><head><style>a{background:url(/q.png)}</style></head><body></body></html>"),
    ).toThrow(/CSS url\(\) 대상/);
  });
});

describe("PR #11 회귀: 스타일시트 처리(run.mjs)", () => {
  const base = "http://localhost:3000";
  const pageUrl = "http://localhost:3000/dev/kit";

  it("resolveStylesheetHref: 같은 출처의 상대·절대 경로는 절대 URL로 푼다", () => {
    expect(resolveStylesheetHref("/_next/static/chunks/a.css", pageUrl, base)).toBe(
      "http://localhost:3000/_next/static/chunks/a.css",
    );
    expect(resolveStylesheetHref("http://localhost:3000/b.css", pageUrl, base)).toBe("http://localhost:3000/b.css");
  });

  it.each(["https://cdn.example.com/a.css", "//cdn.example.com/a.css", "http://localhost:4000/a.css"])(
    "resolveStylesheetHref: --base 출처 밖(%s)은 throw",
    (href) => {
      expect(() => resolveStylesheetHref(href, pageUrl, base)).toThrow(/개발 서버\(http:\/\/localhost:3000\) 밖/);
    },
  );

  it("replaceLinkWithStyle: 같은 자리에 넣고 media를 옮긴다", () => {
    const document = docOf(
      '<html><head><style id="a">x{}</style><link rel="stylesheet" href="/p.css" media="print">' +
        '<link rel="stylesheet" href="/s.css"><style id="b">y{}</style></head></html>',
    );
    const [print, screen] = document.querySelectorAll("link");
    replaceLinkWithStyle(print, "p{}");
    replaceLinkWithStyle(screen, "s{}");
    const styles = [...document.head.children].map((el) => [el.localName, el.getAttribute("media"), el.textContent]);
    expect(styles).toEqual([
      ["style", null, "x{}"],
      ["style", "print", "p{}"],
      ["style", null, "s{}"],
      ["style", null, "y{}"],
    ]);
  });
});

describe("PR #11 2차 권고 회귀 (기능 10)", () => {
  const page = (body, head = "") => `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

  describe("권고 1 — SVG 애니메이션 values의 `;` 목록", () => {
    it.each([
      ["#a;javascript:alert(1)", "values"],
      ["#a; javascript:alert(1)", "values"],
      ["#a;\u0001vbscript:x", "VALUES"],
    ])("isScriptUrl(%j, %s) → 실행 URL", (value, name) => {
      expect(isScriptUrl(value, name)).toBe(true);
    });

    it.each([
      ['<svg><a href="#x"><animate attributeName="href" values="#x;javascript:alert(1)" dur="1s"></animate><text>x</text></a></svg>', "values 목록"],
      ['<svg><a href="#x"><animate attributeName="href" from="#x" to="#y"></animate><text>x</text></a></svg>', "href를 바꾸는 animate(값이 안전해도)"],
      ['<svg><a href="#x"><set attributeName="xlink:href" to="#y"></set><text>x</text></a></svg>', "xlink:href를 바꾸는 set"],
    ])("%s → throw (%s)", (body) => {
      expect(() => assertSelfContained(page(body))).toThrow(/실행·외부 참조/);
    });

    it("href가 아닌 속성을 바꾸는 애니메이션은 통과한다", () => {
      const body = '<svg><rect width="1" height="1"><animate attributeName="opacity" values="0;1;0" dur="1s"></animate></rect></svg>';
      expect(() => assertSelfContained(page(body))).not.toThrow();
    });
  });

  describe("권고 2 — CSS 문자열·따옴표 없는 url() 안의 /* 는 주석이 아니다", () => {
    it.each([
      ['a::before{content:"/*"} b{background:url(https://example.com/x.png)} c::after{content:"*/"}', "큰따옴표 문자열"],
      ["a::before{content:'/*'} b{background:url(https://example.com/x.png)} c{content:'*/'}", "작은따옴표 문자열"],
      ['a{background:url(assets/a/*b.png)} b{background:url(https://example.com/x.png)} c{content:"*/"}', "따옴표 없는 url()"],
      ['a::before{content:"\\"/*"} b{background:url(https://example.com/x.png)} /* 닫힘 */', "이스케이프된 따옴표 뒤"],
    ])("%s → 외부 url()을 찾는다 (%s)", (css) => {
      expect(findCssProblems(css)).toEqual(expect.arrayContaining([expect.stringMatching(/CSS url\(\) 대상 https:/)]));
    });

    it("진짜 주석은 지운다(라이선스 주석의 주소 등)", () => {
      expect(stripCssComments('/* https://example.com */a{content:"x"}/* 끝')).toBe(' a{content:"x"} ');
      expect(findCssProblems("/*! License https://example.com */ a{color:red}")).toEqual([]);
    });
  });

  describe("권고 3 — 쉼표 분할은 srcset류 URL 속성만", () => {
    it.each([
      ['<img src="assets/a.png" alt="강의, JavaScript: 기초">', "alt"],
      ['<p title="메모, javascript: 키워드">x</p>', "title"],
      ['<button aria-label="이전, vbscript: 아님">x</button>', "aria-label"],
    ])("%s → 통과 (%s 글자 속성)", (body) => {
      expect(() => assertSelfContained(page(body))).not.toThrow();
    });

    it("srcset·imagesrcset의 쉼표 조각, 글자 속성 맨 앞 실행 URL은 여전히 잡는다", () => {
      expect(isScriptUrl("a.png 1x, javascript:alert(1) 2x", "srcset")).toBe(true);
      expect(isScriptUrl("a.png 1x, javascript:alert(1) 2x", "imagesrcset")).toBe(true);
      expect(isScriptUrl("강의, JavaScript: 기초", "alt")).toBe(false);
      expect(isScriptUrl("javascript:alert(1)", "title")).toBe(true);
      expect(() => assertSelfContained(page('<p title="javascript:alert(1)">x</p>'))).toThrow(/실행 URL/);
    });
  });

  describe("권고 6 — --base 호스트는 URL 단위로 검사", () => {
    it.each([
      ['<a href="http://dev:3000/x">x</a>', "dev"],
      ['<img src="//dev/x.png" alt="">', "dev"],
      ["<p>생성: dev:3000</p>", "dev:3000"],
      ["<p>http://127.0.0.1:3001/a</p>", "127.0.0.1:3001"],
      ["<p>//127.0.0.1/a</p>", "127.0.0.1"],
    ])("%s 에 %s 참조가 있다", (html, host) => {
      expect(findHostReference(html, host)).toBe(true);
    });

    it.each([
      ["<p>dev 서버에서 만든 devkit 화면</p>", "dev"],
      ["<p>dev:30001</p>", "dev:3000"],
      ["<p>mydev:3000</p>", "dev:3000"],
      ["<p>127.0.0.10</p>", "127.0.0.1"],
      ["<p>//devkit/x</p>", "dev"],
    ])("%s 에는 %s 참조가 없다(짧은 호스트명 오탐 제거)", (html, host) => {
      expect(findHostReference(html, host)).toBe(false);
    });

    it("run.mjs가 넘기는 host·hostname 쌍으로 검사한다 — 글자 속 짧은 이름은 통과, URL은 throw", () => {
      const hosts = ["dev:3000", "dev"];
      expect(() => assertSelfContained(page("<p>dev 환경에서 생성</p>"), { hosts })).not.toThrow();
      expect(() => assertSelfContained(page('<a href="http://dev:3000/">x</a>'), { hosts })).toThrow(/dev:3000 참조/);
      // localhost는 언제나 단순 포함으로 엄격하게 본다
      expect(() => assertSelfContained(page("<p>localhost</p>"))).toThrow(/localhost 참조/);
    });
  });
});

describe("PR #18 리뷰 반영 (기능 10)", () => {
  const page = (body, head = "") => `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;
  const EVIL = "body{background:url(https://evil.example/a.png)}";

  describe("리뷰 1 — CSS 주석 토크나이저 회귀(문자열 밖 이스케이프·이스케이프한 url·닫히지 않은 주석)", () => {
    const cases = [
      [`.a\\'b{color:red} p::before{content:'/*'} ${EVIL}`, "문자열 밖 백슬래시+작은따옴표 셀렉터"],
      [`p{x:\\"} p::before{content:"/*"} ${EVIL}`, "문자열 밖 백슬래시+큰따옴표"],
      [`p{background:\\75 rl(assets/a/*)} ${EVIL}`, "이스케이프한 url( 안의 /*"],
      [`.a\\'b{color:red} p::before{content:'/*'} ${EVIL} i::after{content:'*/'}`, "백슬래시+작은따옴표 + */로 닫음"],
      [`p{x:\\"} p::before{content:"/*"} ${EVIL} i::after{content:"*/"}`, "백슬래시+큰따옴표 + */로 닫음"],
      [`p{background:\\75 rl(assets/a/*)} ${EVIL} i{content:"*/"}`, "이스케이프한 url( + */로 닫음"],
      [`p{background:url(${" ".repeat(80)}assets/a/*.png)} ${EVIL}`, "url( 뒤 공백 64자 넘음"],
      [`p{background:url(assets/a\\)/*.png)} ${EVIL}`, "따옴표 없는 url 안 백슬래시+닫는 괄호"],
    ];

    it.each(cases)("%s → 외부 참조를 찾는다 (%s)", (css) => {
      expect(findCssProblems(css)).not.toEqual([]);
      expect(() => assertSelfContained(page("<p>x</p>", `<style>${css}</style>`))).toThrow(/실행·외부 참조/);
    });

    it("shadcn이 만드는 이스케이프 셀렉터와 라이선스 주석은 오탐하지 않는다", () => {
      const css =
        "/*! tailwindcss v4.3.3 | MIT License | https://tailwindcss.com */\n" +
        String.raw`.\[\&_svg\:not\(\[class\*\=\'size-\'\]\)\]\:size-4 svg:not([class*='size-']){width:1rem}` +
        ' a::before{content:"/*"} b{src:url("assets/a.woff2")} c{background:url(assets/b.png)}';
      expect(findCssProblems(css)).toEqual([]);
    });

    it("토크나이저: 문자열 밖 이스케이프·url 안 백슬래시 괄호·긴 앞 공백에서 주석을 만들지 않는다", () => {
      expect(splitCssComments(`.a\\'b{color:red} p::before{content:'/*'} x{}`).comments).toEqual([]);
      expect(splitCssComments(`p{x:\\"} p::before{content:"/*"} x{}`).comments).toEqual([]);
      expect(splitCssComments(`p{background:url(assets/a\\)/*.png)} x{}`).comments).toEqual([]);
      expect(splitCssComments(`p{background:url(${" ".repeat(80)}assets/a/*.png)} x{}`).comments).toEqual([]);
      expect(splitCssComments("a{} /* 진짜 */ b{} /* 닫히지 않음").comments).toEqual(["/* 진짜 */", "/* 닫히지 않음"]);
    });

    it("주석 안에 url(·image-set(·@import가 있으면(이스케이프 해제 후 포함) 문제로 본다(fail-closed)", () => {
      expect(findCssProblems("/* url(assets/a.png) */ a{color:red}")).not.toEqual([]);
      expect(findCssProblems(String.raw`/* \75 rl(x) */ a{color:red}`)).not.toEqual([]);
      expect(findCssProblems("/* @import x */")).not.toEqual([]);
      expect(findCssProblems("/* image-set(x) */")).not.toEqual([]);
    });
  });

  describe("리뷰 2 — 포트 없는 호스트명의 authority 자리", () => {
    it.each([
      ['<a href="http://user@127.0.0.1/x">x</a>', "127.0.0.1", "사용자 정보 뒤"],
      [String.raw`<a href="http:/\127.0.0.1/x">x</a>`, "127.0.0.1", "슬래시+백슬래시"],
      [String.raw`<a href="http:\/127.0.0.1/x">x</a>`, "127.0.0.1", "백슬래시+슬래시"],
      [String.raw`<a href="http:\\127.0.0.1/x">x</a>`, "127.0.0.1", "백슬래시 두 개"],
      ['<a href="http://127.0.0.1./x">x</a>', "127.0.0.1", "끝 점"],
      ['<p data-x="http://user@127.0.0.1/a">x</p>', "127.0.0.1", "임의 속성"],
      ['<a href="HTTP://DEV/x">x</a>', "dev", "대문자"],
      ['<a href="http://[::1]/x">x</a>', "[::1]", "IPv6"],
      ['<a href="http://user@127.0.0.1:3001/x">x</a>', "127.0.0.1:3001", "user@host:port"],
    ])("%s 에 %s 참조가 있다 (%s)", (html, host) => {
      expect(findHostReference(html, host)).toBe(true);
    });

    it.each([
      ["<p>127.0.0.1:30001</p>", "127.0.0.1:3001"],
      ["<p>a127.0.0.1:3000</p>", "127.0.0.1:3000"],
      ["<p>//127.0.0.10/x</p>", "127.0.0.1"],
      ["<p>//127.0.0.1.5/x</p>", "127.0.0.1"],
      ["<p>dev@서버 dev 환경</p>", "dev"],
      ['<a href="mailto:me@dev.example">x</a>', "dev"],
    ])("%s 에는 %s 참조가 없다", (html, host) => {
      expect(findHostReference(html, host)).toBe(false);
    });
  });

  describe("리뷰 3 — SVG 프레젠테이션 속성의 url()", () => {
    it.each([
      ["fill", '<svg><rect fill="url(https://evil.example/p.svg#g)"></rect></svg>'],
      ["stroke", '<svg><rect stroke="url(//evil.example/p.svg#g)"></rect></svg>'],
      ["filter", '<svg><rect filter="url(https://evil.example/f.svg#f)"></rect></svg>'],
      ["mask", '<svg><rect mask="url(/m.svg#m)"></rect></svg>'],
      ["clip-path", '<svg><rect clip-path="url(https://evil.example/c.svg#c)"></rect></svg>'],
      ["marker-start", '<svg><path marker-start="url(https://evil.example/m.svg#a)"></path></svg>'],
      ["marker-mid", '<svg><path marker-mid="url(https://evil.example/m.svg#a)"></path></svg>'],
      ["marker-end", '<svg><path marker-end="url(https://evil.example/m.svg#a)"></path></svg>'],
    ])("%s → throw", (_name, body) => {
      expect(() => assertSelfContained(page(body))).toThrow(/실행·외부 참조/);
    });

    it("url(#조각)·none·currentColor는 통과한다", () => {
      const body =
        '<svg><defs><linearGradient id="g"></linearGradient></defs><rect fill="url(#g)" stroke="currentColor" mask="url(#m)"></rect>' +
        '<path fill="none" stroke="currentColor" marker-end="url(#a)"></path></svg>';
      expect(() => assertSelfContained(page(body))).not.toThrow();
    });
  });
});

describe("P2 기능 5 — <form action> 실행 URL 안내 문구(생성 실패 동작은 그대로)", () => {
  const page = (body) => `<!DOCTYPE html><html><head></head><body>${body}</body></html>`;

  it("React form action이 남긴 action=\"javascript:throw…\"는 throw하고 onSubmit 안내가 붙는다", () => {
    const html = page(`<form action="javascript:throw new Error('React form unexpectedly submitted.')"><button>x</button></form>`);
    expect(() => assertSelfContained(html)).toThrow(/실행 URL <form action> — React form action\(action=\{함수\}\)은 쓰지 않는다: <form onSubmit> \+ mutation 훅/);
  });

  it("button formaction도 같은 안내가 붙는다", () => {
    const html = page(`<form><button formaction="javascript:throw new Error('x')">x</button></form>`);
    expect(() => assertSelfContained(html)).toThrow(/실행 URL <button formaction> — React form action/);
  });

  it("폼과 무관한 실행 URL에는 안내를 붙이지 않는다", () => {
    let message = "";
    try {
      assertSelfContained(page(`<a href="javascript:void 0">x</a>`));
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("실행 URL <a href>");
    expect(message).not.toContain("onSubmit");
  });
});

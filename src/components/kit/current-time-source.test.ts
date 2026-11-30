// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * cacheComponents 제약(ARCHITECTURE 「Next.js 설정 제약」 4항): 렌더 중에 현재 시각·난수를 스스로 읽지 않는다.
 * 기준일은 호출자가 넘긴다(DdayBadge의 today prop, todayInSeoul의 Date 인자). 소스 문자열로 고정한다.
 *
 * 대상: src/components/kit/*.ts·*.tsx 전체(테스트 제외, PR #16 권고 4) + 순수 함수 모듈(dday·theme·use-theme).
 * 클라이언트 컴포넌트라도 이벤트 핸들러 안에서만 쓰는 경우는 Next 제약 밖이지만, 정규식으로는 렌더 중 사용과
 * 구별할 수 없다. 그런 사용이 필요해지면 파일·패턴·근거를 적은 허용 목록을 이 파일에 추가한다(지금은 없음).
 * 한계: `const D = Date; new D()` 같은 별칭은 정규식으로 잡지 않는다(TS 파서 기반 검사는 P5 메모).
 */
const KIT_DIR = "src/components/kit";
const EXTRA_FILES = ["src/lib/dday.ts", "src/lib/theme.ts", "src/lib/use-theme.ts"] as const;

const KIT_FILES = readdirSync(path.resolve(process.cwd(), KIT_DIR))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
  .sort()
  .map((name) => `${KIT_DIR}/${name}`);

const FILES = [...EXTRA_FILES, ...KIT_FILES];

const CURRENT_TIME_PATTERNS: ReadonlyArray<[label: string, re: RegExp]> = [
  ["인자 없는 new Date()", /new\s+Date\s*\(\s*\)/],
  ["Date.now(", /Date\s*\.\s*now\s*\(/],
  ["인자 없는 Date()", /(?<![\w.])Date\s*\(\s*\)/],
  ["performance.now(", /performance\s*\.\s*now\s*\(/],
  // PR #14 리뷰 보강
  ["괄호 없는 new Date", /\bnew\s+(?:[\w$]+\s*\.\s*)*Date\b(?!\s*\()/],
  ["전역 객체를 거친 Date", /\b(?:globalThis|window|self|global)\s*(?:\.\s*|\[\s*["'`])Date\b/],
  ["new 없는 Date(…) 호출(인자와 무관하게 현재 시각 문자열)", /(?<!\bnew\s+)(?<![\w$.])Date\s*\(/],
  ["Reflect.construct/apply(Date", /Reflect\s*\.\s*(?:construct|apply)\s*\(\s*(?:[\w$]+\s*\.\s*)*Date\b/],
  ["Date.now 참조", /Date\s*\.\s*now\b/],
  ["Temporal.Now", /Temporal\s*\.\s*Now\b/],
  ["performance.timeOrigin", /performance\s*\.\s*timeOrigin\b/],
  ["Math.random(", /Math\s*\.\s*random\s*\(/],
  ["crypto 난수", /crypto\s*\.\s*(?:randomUUID|getRandomValues)\s*\(/],
  // PR #16 권고 4 보강
  ["인자 없는 format()·formatToParts()(Intl 날짜 형식은 인자가 없으면 현재 시각)", /\.\s*format(?:ToParts)?\s*\(\s*\)/],
  ["process.hrtime", /process\s*\.\s*hrtime\b/],
  ["이벤트 timeStamp", /\.\s*timeStamp\b/],
  ["document.timeline.currentTime", /\btimeline\s*\.\s*currentTime\b/],
];

const matchesAny = (code: string) => CURRENT_TIME_PATTERNS.some(([, re]) => re.test(code));

describe("현재 시각을 읽지 않는 kit 컴포넌트와 순수 함수 모듈", () => {
  it("검사 패턴이 현재 시각 호출을 잡고 인자 있는 Date는 통과시킨다", () => {
    const bads = ["new Date()", "new Date( )", "Date.now()", "Date . now ()", "String(Date())", "performance.now()"];
    for (const bad of bads) {
      expect(matchesAny(bad), bad).toBe(true);
    }
    const oks = ["new Date(ms)", 'new Date("2026-11-30")', "Date.UTC(2026, 10, 30)", "now: Date"];
    for (const ok of oks) {
      expect(matchesAny(ok), ok).toBe(false);
    }
  });

  it("우회 경로도 잡는다 (PR #14 리뷰)", () => {
    const bads = [
      "const d = new Date;",
      "(new Date).getTime()",
      "new Date\n",
      "new globalThis.Date()",
      "new globalThis.Date(ms)",
      "new window.Date()",
      "window.Date.now()",
      "self.Date",
      'globalThis["Date"]',
      "Date(1)",
      "String(Date(ms))",
      "Reflect.construct(Date, [])",
      "Reflect.construct(globalThis.Date, [])",
      "Reflect.apply(Date, null, [])",
      "const now = Date.now;",
      "Temporal.Now.instant()",
      "Temporal . Now",
      "performance.timeOrigin",
      "Math.random()",
      "Math . random ()",
      "crypto.randomUUID()",
      "crypto.getRandomValues(buf)",
    ];
    for (const bad of bads) {
      expect(matchesAny(bad), bad).toBe(true);
    }
    const oks = [
      "new Date(ms)",
      "new Date(Number.NaN)",
      "parsed.getUTCDate()",
      "toDate(value)",
      "isValidDate(x)",
      "now instanceof Date",
      "type T = Date;",
      "function f(now: Date): string",
      "Intl.DateTimeFormat(\"en-CA\")",
      "dateTime={dueDate}",
      "Math.max(1, 2)",
    ];
    for (const ok of oks) {
      expect(matchesAny(ok), ok).toBe(false);
    }
  });

  it("인자 없는 Intl 형식·hrtime·timeStamp·timeline 시각도 잡는다 (PR #16 권고 4)", () => {
    const bads = [
      "Intl.DateTimeFormat().format()",
      'new Intl.DateTimeFormat("ko-KR").format()',
      "fmt.format( )",
      "SEOUL.formatToParts()",
      "process.hrtime()",
      "process.hrtime.bigint()",
      "event.timeStamp",
      "e . timeStamp",
      "document.timeline.currentTime",
    ];
    for (const bad of bads) {
      expect(matchesAny(bad), bad).toBe(true);
    }
    const oks = [
      "SEOUL_DATE_FORMAT.formatToParts(now)",
      'fmt.format(new Intl.Locale("ko"))',
      "formatDday(days)",
      "formatCutLabel(index)",
      "audio.currentTime",
      "timeStampLabel",
    ];
    for (const ok of oks) {
      expect(matchesAny(ok), ok).toBe(false);
    }
  });

  it("검사 대상에 kit 컴포넌트 전체(상태 컴포넌트·ThemeSync 포함)가 들어 있다", () => {
    expect(KIT_FILES).toEqual(
      expect.arrayContaining([
        "src/components/kit/DdayBadge.tsx",
        "src/components/kit/EmptyState.tsx",
        "src/components/kit/LoadingState.tsx",
        "src/components/kit/ThemeSync.tsx",
        "src/components/kit/Button.tsx",
        // .ts 모듈도 자동 수집(PR #16 권고 4)
        "src/components/kit/cut-status.ts",
        "src/components/kit/focus-ring.ts",
        "src/components/kit/nav-items.ts",
      ]),
    );
    expect(KIT_FILES.some((f) => /\.test\.tsx?$/.test(f))).toBe(false);
  });

  it.each(FILES)("%s에 현재 시각·난수 호출이 없다", (file) => {
    const source = readFileSync(path.resolve(process.cwd(), file), "utf8");
    for (const [label, re] of CURRENT_TIME_PATTERNS) {
      expect(source, `${file}: ${label}`).not.toMatch(re);
    }
  });
});

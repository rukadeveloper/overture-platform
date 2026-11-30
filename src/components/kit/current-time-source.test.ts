// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * cacheComponents 제약(ARCHITECTURE 「Next.js 설정 제약」 4항): 렌더 중에 현재 시각을 스스로 읽지 않는다.
 * 기준일은 호출자가 넘긴다(DdayBadge의 today prop, todayInSeoul의 Date 인자). 소스 문자열로 고정한다.
 */
const FILES = [
  "src/lib/dday.ts",
  "src/components/kit/DdayBadge.tsx",
  "src/components/kit/EmptyState.tsx",
  "src/components/kit/LoadingState.tsx",
] as const;

const CURRENT_TIME_PATTERNS: ReadonlyArray<[label: string, re: RegExp]> = [
  ["인자 없는 new Date()", /new\s+Date\s*\(\s*\)/],
  ["Date.now(", /Date\s*\.\s*now\s*\(/],
  ["인자 없는 Date()", /(?<![\w.])Date\s*\(\s*\)/],
  ["performance.now(", /performance\s*\.\s*now\s*\(/],
];

describe("현재 시각을 읽지 않는 kit 상태 컴포넌트와 dday.ts", () => {
  it("검사 패턴이 현재 시각 호출을 잡고 인자 있는 Date는 통과시킨다", () => {
    const bads = ["new Date()", "new Date( )", "Date.now()", "Date . now ()", "String(Date())", "performance.now()"];
    for (const bad of bads) {
      expect(CURRENT_TIME_PATTERNS.some(([, re]) => re.test(bad)), bad).toBe(true);
    }
    const oks = ["new Date(ms)", 'new Date("2026-11-30")', "Date.UTC(2026, 10, 30)", "now: Date"];
    for (const ok of oks) {
      expect(CURRENT_TIME_PATTERNS.some(([, re]) => re.test(ok)), ok).toBe(false);
    }
  });

  it.each(FILES)("%s에 현재 시각 호출이 없다", (file) => {
    const source = readFileSync(path.resolve(process.cwd(), file), "utf8");
    for (const [label, re] of CURRENT_TIME_PATTERNS) {
      expect(source, `${file}: ${label}`).not.toMatch(re);
    }
  });
});

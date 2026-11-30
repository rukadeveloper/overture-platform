// @vitest-environment node
import { describe, expect, it } from "vitest";
import { judgeBirthYear } from "@/mocks/auth/age-policy";

const TODAY = "2026-12-01";

describe("judgeBirthYear — 결정 2 A안 표(기준일 2026-12-01)", () => {
  it.each([
    [1899, { result: "invalid" }],
    [1900, { result: "ok", isMinor: false }],
    [1999, { result: "ok", isMinor: false }],
    [2006, { result: "ok", isMinor: false }], // diff 20
    [2007, { result: "ok", isMinor: true }], // diff 19 — 생일 전이면 만 18세 → 미성년
    [2008, { result: "ok", isMinor: true }],
    [2011, { result: "ok", isMinor: true }], // diff 15
    [2012, { result: "under_min_age" }], // diff 14 — 생일 전이면 만 13세 → 차단
    [2013, { result: "under_min_age" }],
    [2026, { result: "under_min_age" }], // 올해
    [2027, { result: "invalid" }], // 미래
  ] as const)("%i → %j", (birthYear, expected) => {
    expect(judgeBirthYear(birthYear, TODAY)).toEqual(expected);
  });

  it("해가 바뀌면 판정이 바뀐다(2027-01-01: 2012 → 미성년 가입, 2007 → 성인)", () => {
    expect(judgeBirthYear(2012, "2027-01-01")).toEqual({ result: "ok", isMinor: true });
    expect(judgeBirthYear(2007, "2027-01-01")).toEqual({ result: "ok", isMinor: false });
    expect(judgeBirthYear(2027, "2027-01-01")).toEqual({ result: "under_min_age" });
  });

  it("같은 해 안에서는 날짜와 관계없다(연도만 본다)", () => {
    expect(judgeBirthYear(2012, "2026-01-01")).toEqual(judgeBirthYear(2012, "2026-12-31"));
  });

  it.each([2001.5, Number.NaN, Number.POSITIVE_INFINITY])("정수가 아닌 출생연도(%s)는 invalid", (v) => {
    expect(judgeBirthYear(v, TODAY)).toEqual({ result: "invalid" });
  });

  it.each(["2026-12", "2026/12/01", "2026-02-30", "2026-13-01", "", "0999-01-01", " 2026-12-01"])(
    "today 형식 오류(%j)는 RangeError",
    (today) => {
      expect(() => judgeBirthYear(2000, today)).toThrow(RangeError);
    },
  );
});

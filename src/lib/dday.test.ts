import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { daysUntil, ddayTone, formatDday, todayInSeoul, type DdayTone } from "./dday";

const SOURCE_PATH = path.resolve(process.cwd(), "src/lib/dday.ts");

describe("daysUntil", () => {
  it("마감이 뒤면 양수", () => {
    expect(daysUntil("2026-12-03", "2026-11-30")).toBe(3);
  });

  it("같은 날이면 0", () => {
    expect(daysUntil("2026-11-30", "2026-11-30")).toBe(0);
  });

  it("지난 날이면 음수", () => {
    expect(daysUntil("2026-11-28", "2026-11-30")).toBe(-2);
  });

  it("연·월 경계를 넘는다", () => {
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
  });

  it("윤년 2월 29일을 센다", () => {
    expect(daysUntil("2028-03-01", "2028-02-28")).toBe(2);
    expect(daysUntil("2027-03-01", "2027-02-28")).toBe(1);
  });

  it("긴 기간도 정수 일수", () => {
    expect(daysUntil("2027-11-30", "2026-11-30")).toBe(365);
  });

  it.each(["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "2026-11-00"])(
    "존재하지 않는 날짜 %s → RangeError",
    (value) => {
      expect(() => daysUntil(value, "2026-11-30")).toThrow(RangeError);
      expect(() => daysUntil("2026-11-30", value)).toThrow(RangeError);
    },
  );

  it.each([
    "2026/12/01",
    "",
    "2026-1-01",
    "2026-12-1",
    " 2026-12-01",
    "2026-12-01T00:00:00Z",
    "20261201",
  ])("형식이 아닌 값 %j → RangeError", (value) => {
    expect(() => daysUntil(value, "2026-11-30")).toThrow(RangeError);
    expect(() => daysUntil("2026-11-30", value)).toThrow(RangeError);
  });
});

describe("formatDday", () => {
  it.each([
    [0, "D-DAY"],
    [3, "D-3"],
    [-2, "D+2"],
    [14, "D-14"],
    [-0, "D-DAY"],
  ])("%d → %s", (days, expected) => {
    expect(formatDday(days)).toBe(expected);
  });

  it.each([1.5, -0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "정수가 아닌 값 %d → RangeError",
    (days) => {
      expect(() => formatDday(days)).toThrow(RangeError);
    },
  );
});

describe("ddayTone (FR-15 위험 구간 = 3일 이내, /explore 마감 7일)", () => {
  it.each<[number, DdayTone]>([
    [-30, "past"],
    [-1, "past"],
    [0, "urgent"],
    [3, "urgent"],
    [4, "soon"],
    [7, "soon"],
    [8, "calm"],
    [365, "calm"],
  ])("%d → %s", (days, tone) => {
    expect(ddayTone(days)).toBe(tone);
  });

  it.each([3.5, Number.NaN, Number.POSITIVE_INFINITY])("정수가 아닌 값 %d → RangeError", (days) => {
    expect(() => ddayTone(days)).toThrow(RangeError);
  });
});

describe("todayInSeoul", () => {
  // 시작 시 실제로 쓰이던 시간대(IANA 이름)를 저장해 두고 그 값을 대입해 원복한다.
  // Windows Node 24에서는 `delete process.env.TZ`가 시간대를 되돌리지 않는다(직전 값이 남음, PR #14 리뷰).
  const originalZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const currentZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const restoreZone = () => {
    process.env.TZ = originalZone;
  };

  afterEach(restoreZone);

  it("실행 환경(jsdom/Node)의 Intl이 Asia/Seoul을 지원한다", () => {
    const options = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).resolvedOptions();
    expect(options.timeZone).toBe("Asia/Seoul");
  });

  it("UTC 14:59:59는 아직 서울 같은 날", () => {
    expect(todayInSeoul(new Date("2026-11-30T14:59:59Z"))).toBe("2026-11-30");
  });

  it("UTC 15:00:00은 서울 다음 날", () => {
    expect(todayInSeoul(new Date("2026-11-30T15:00:00Z"))).toBe("2026-12-01");
  });

  it("연 경계도 서울 기준", () => {
    expect(todayInSeoul(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });

  it.each(["UTC", "America/Los_Angeles", "Pacific/Kiritimati"])(
    "프로세스 시간대(%s)와 무관하다",
    (tz) => {
      process.env.TZ = tz;
      expect(todayInSeoul(new Date("2026-11-30T14:59:59Z"))).toBe("2026-11-30");
      expect(todayInSeoul(new Date("2026-11-30T15:00:00Z"))).toBe("2026-12-01");
      expect(daysUntil("2026-12-03", "2026-11-30")).toBe(3);
    },
  );

  it("시간대 원복이 실제로 된다(바꾼 뒤 restoreZone → 시작 시 시간대, 로컬 날짜 계산도 복귀)", () => {
    const probe = new Date("2026-11-30T15:00:00Z");
    const localDateBefore = probe.getDate();
    const other = originalZone === "Pacific/Kiritimati" ? "America/Los_Angeles" : "Pacific/Kiritimati";
    process.env.TZ = other;
    expect(currentZone()).toBe(other);
    restoreZone();
    expect(currentZone()).toBe(originalZone);
    expect(probe.getDate()).toBe(localDateBefore);
  });

  it("앞선 시간대 테스트들의 afterEach 원복 뒤 시작 시 시간대다", () => {
    expect(currentZone()).toBe(originalZone);
  });

  it("결과는 daysUntil에 그대로 넣을 수 있다", () => {
    const today = todayInSeoul(new Date("2026-11-30T15:00:00Z"));
    expect(daysUntil("2026-12-03", today)).toBe(2);
  });

  it("유효하지 않은 Date → RangeError", () => {
    expect(() => todayInSeoul(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("dday.ts 소스 (cacheComponents 제약 4: 현재 시각을 스스로 읽지 않음)", () => {
  const source = readFileSync(SOURCE_PATH, "utf8");

  it("인자 없는 new Date() 호출이 없다", () => {
    expect(source).not.toMatch(/new\s+Date\s*\(\s*\)/);
  });

  it("Date.now( 호출이 없다", () => {
    expect(source).not.toMatch(/Date\s*\.\s*now\s*\(/);
  });

  it("인자 없는 Date() 호출(현재 시각 문자열)도 없다", () => {
    expect(source).not.toMatch(/(?<![\w.])Date\s*\(\s*\)/);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { inRanges } from "@/features/auth/schemas/nickname-rules";
import {
  DEFAULT_IGNORABLE_RANGES,
  EXTENDED_PICTOGRAPHIC_RANGES,
  UNICODE_VERSION,
} from "@/features/auth/schemas/unicode-ranges";

/*
 * 범위표가 실행 엔진(Node)의 유니코드 속성과 같은지 대조한다.
 * 속성 이름은 번들러 파서가 읽지 못하므로 정규식 리터럴이 아니라 문자열로 RegExp를 만든다(테스트에서만).
 */

type Ranges = ReadonlyArray<readonly [number, number]>;

function engineRanges(property: string): Array<[number, number]> {
  const re = new RegExp(String.raw`^\p{` + property + "}$", "u");
  const out: Array<[number, number]> = [];
  let start = -1;
  for (let cp = 0; cp <= 0x10ffff; cp++) {
    const hit = re.test(String.fromCodePoint(cp));
    if (hit && start < 0) start = cp;
    if (!hit && start >= 0) {
      out.push([start, cp - 1]);
      start = -1;
    }
  }
  if (start >= 0) out.push([start, 0x10ffff]);
  return out;
}

const isSortedDisjoint = (ranges: Ranges) =>
  ranges.every(([a, b], i) => a <= b && (i === 0 || ranges[i - 1][1] < a));

/*
 * 엔진 대조는 실행 Node의 유니코드 판이 표의 판과 같을 때만 한다(qa 권고 4).
 * package.json engines(>=24.15.0 <25)의 낮은 패치는 더 오래된 ICU를 담을 수 있다 — 그때는 대조만 건너뛰고,
 * 아래 "판 확인" 테스트가 건너뛴 사실을 이름으로 남긴다. 두 표는 고정값이지만, 닉네임 규칙의 일반 범주 판정은
 * 실행 엔진의 유니코드 판을 따른다(nickname-rules.ts 머리 주석).
 */
const sameUnicode = process.versions.unicode === UNICODE_VERSION;

describe("unicode-ranges", () => {
  it(`표의 유니코드 판(${UNICODE_VERSION})과 실행 엔진 판(${process.versions.unicode}) 확인 — 다르면 엔진 대조를 건너뛴다`, () => {
    expect(UNICODE_VERSION).toMatch(/^\d+\.\d+$/);
    expect(typeof process.versions.unicode).toBe("string");
  });

  it.runIf(sameUnicode)("Default_Ignorable_Code_Point 표가 엔진 속성과 같다", () => {
    expect(DEFAULT_IGNORABLE_RANGES).toEqual(engineRanges("Default_Ignorable_Code_Point"));
  });

  it.runIf(sameUnicode)("Extended_Pictographic 표가 엔진 속성과 같다", () => {
    expect(EXTENDED_PICTOGRAPHIC_RANGES).toEqual(engineRanges("Extended_Pictographic"));
  });

  it("두 표 모두 오름차순이고 겹치지 않는다(이진 탐색 전제)", () => {
    expect(isSortedDisjoint(DEFAULT_IGNORABLE_RANGES)).toBe(true);
    expect(isSortedDisjoint(EXTENDED_PICTOGRAPHIC_RANGES)).toBe(true);
  });

  it("inRanges는 범위 양 끝을 포함하고 바깥은 제외한다", () => {
    const ranges = [
      [0x10, 0x20],
      [0x30, 0x30],
    ] as const;
    expect([0x0f, 0x10, 0x20, 0x21, 0x2f, 0x30, 0x31].map((cp) => inRanges(cp, ranges))).toEqual([
      false,
      true,
      true,
      false,
      false,
      true,
      false,
    ]);
    expect(inRanges(0x10, [])).toBe(false);
  });
});

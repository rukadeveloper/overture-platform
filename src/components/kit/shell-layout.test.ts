// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SHELL_GUTTER } from "./shell-layout";

/** 셸 좌우 여백이 기본값(모바일 1rem·데스크톱 2rem)과 가로 모드 노치 안전 영역 중 큰 값을 쓰는지 고정한다(PR #17 권고). */
describe("SHELL_GUTTER", () => {
  const classes = SHELL_GUTTER.split(/\s+/);

  it.each([
    ["pl-[max(1rem,env(safe-area-inset-left))]", "모바일 왼쪽"],
    ["pr-[max(1rem,env(safe-area-inset-right))]", "모바일 오른쪽"],
    ["lg:pl-[max(2rem,env(safe-area-inset-left))]", "데스크톱 왼쪽"],
    ["lg:pr-[max(2rem,env(safe-area-inset-right))]", "데스크톱 오른쪽"],
  ])("%s (%s)", (expected) => {
    expect(classes).toContain(expected);
  });

  it("좌우 각각 env(safe-area-inset-left)·env(safe-area-inset-right)를 쓰고 다른 여백 클래스는 없다", () => {
    expect(classes).toHaveLength(4);
    expect(classes.filter((c) => c.includes("env(safe-area-inset-left)"))).toHaveLength(2);
    expect(classes.filter((c) => c.includes("env(safe-area-inset-right)"))).toHaveLength(2);
  });
});

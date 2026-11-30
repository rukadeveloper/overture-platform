import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("충돌하는 Tailwind 클래스는 뒤의 것만 남긴다", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("false·undefined·null 같은 조건부 값은 버린다", () => {
    expect(cn("a", false && "b", undefined, null)).toBe("a");
  });

  it("커스텀 색상 토큰 클래스도 충돌로 보고 병합한다", () => {
    expect(cn("text-foreground", "text-primary")).toBe("text-primary");
  });
});

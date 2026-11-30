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

describe("cn — DESIGN 토큰 등록", () => {
  it("글자 크기 토큰과 글자색 토큰은 서로 다른 그룹이라 둘 다 남는다", () => {
    expect(cn("text-display", "text-foreground")).toBe(
      "text-display text-foreground",
    );
    expect(cn("text-caption", "text-muted-foreground")).toBe(
      "text-caption text-muted-foreground",
    );
  });

  it("글자 크기 토큰끼리는 뒤의 것만 남는다", () => {
    expect(cn("text-body", "text-display")).toBe("text-display");
    expect(cn("text-sm", "text-tag")).toBe("text-tag");
  });

  it("rounded-pill은 다른 반경 클래스와 충돌한다", () => {
    expect(cn("rounded-md", "rounded-pill")).toBe("rounded-pill");
    expect(cn("rounded-pill", "rounded-lg")).toBe("rounded-lg");
  });

  it("shadow-card·shadow-glow는 다른 그림자 클래스와 충돌한다", () => {
    expect(cn("shadow-card", "shadow-none")).toBe("shadow-none");
    expect(cn("shadow-glow", "shadow-card")).toBe("shadow-card");
  });

  it("컷 상태 색끼리는 뒤의 것만 남는다", () => {
    expect(cn("bg-cut-open", "bg-cut-done")).toBe("bg-cut-done");
  });

  it("shadcn의 bg-accent와 DESIGN의 bg-accent-cyan은 같은 배경색 그룹이다", () => {
    expect(cn("bg-accent", "bg-accent-cyan")).toBe("bg-accent-cyan");
  });
});

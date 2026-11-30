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

  it("text-field(P2 기능 5)도 글자 크기 그룹이다 — 다른 크기와는 충돌, 글자색과는 공존", () => {
    expect(cn("text-field", "text-body")).toBe("text-body");
    expect(cn("text-base", "text-field")).toBe("text-field");
    expect(cn("text-field", "text-foreground")).toBe("text-field text-foreground");
    expect(cn("md:text-sm", "md:text-field")).toBe("md:text-field");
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

  // PR #8 권고 7
  it("글자 크기 토큰과 글자 정렬은 서로 다른 그룹이라 둘 다 남는다", () => {
    expect(cn("text-display", "text-center")).toBe("text-display text-center");
  });

  it("shadow-card와 dark:shadow-none은 변형이 달라 둘 다 남는다(다크에서만 그림자를 끈다)", () => {
    expect(cn("shadow-card", "dark:shadow-none")).toBe("shadow-card dark:shadow-none");
  });

  it("Tailwind 기본 그림자 크기와 shadow-glow는 충돌한다", () => {
    expect(cn("shadow-lg", "shadow-glow")).toBe("shadow-glow");
  });

  // P1 기능 5: kit 래퍼가 shadcn 생성 파일의 클래스를 덮어쓰는 경우
  it("글자 크기 토큰은 shadcn text-sm을 지우고 글자색은 남긴다", () => {
    expect(cn("text-sm text-primary-foreground", "text-body")).toBe(
      "text-primary-foreground text-body",
    );
  });

  it("반경 토큰은 shadcn의 임의 반경 값(rounded-[min(var(--radius-md),12px)])을 대체한다", () => {
    expect(cn("rounded-[min(var(--radius-md),12px)]", "rounded-md")).toBe("rounded-md");
    expect(cn("rounded-lg", "rounded-sm")).toBe("rounded-sm");
  });
});

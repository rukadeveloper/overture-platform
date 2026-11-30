// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * shadcn CLI(4.23, radix-nova)는 생성 파일에 `import { cn } from "cn"`(패키지 기본 병합기)을 넣는다.
 * 기본 병합기는 DESIGN 토큰을 몰라 `cn("text-sm text-primary-foreground", "text-body")`가
 * "text-sm text-body"가 된다(text-body를 글자색으로 보고 글자색을 지움). 그래서 생성 파일의 import 한 줄을
 * `@/lib/utils`로 바꿨다(P1 기능 5, skeleton은 기능 7, input·label은 P2 기능 5). `shadcn add --overwrite`로 다시 생성하면 이 테스트가 알려 준다.
 */
const UI_DIR = path.resolve(process.cwd(), "src/components/ui");
const files = readdirSync(UI_DIR).filter((f) => f.endsWith(".tsx") && !f.includes(".test."));

describe("src/components/ui/* 의 cn import", () => {
  it("검사할 생성 파일이 있다", () => {
    expect(files).toEqual(expect.arrayContaining(["button.tsx", "card.tsx", "input.tsx", "label.tsx", "skeleton.tsx", "toggle.tsx"]));
  });

  it.each(files)("%s는 cn을 @/lib/utils에서만 가져온다", (file) => {
    const source = readFileSync(path.join(UI_DIR, file), "utf8");
    expect(source).not.toMatch(/from\s+["']cn(?:\/[\w-]+)?["']/);
    if (/\bcn\(/.test(source)) {
      expect(source).toMatch(/import\s*\{\s*cn\s*\}\s*from\s*["']@\/lib\/utils["']/);
    }
  });
});

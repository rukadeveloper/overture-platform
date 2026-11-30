// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAV_ITEMS, isNavItemActive } from "./nav-items";

/** UI.md 2절 「라우트·화면 목록」 표의 라우트 열에서 백틱 안 경로를 모두 읽는다. */
function readRouteTable(): Set<string> {
  const lines = readFileSync(path.resolve(process.cwd(), "docs/ui-structure/UI.md"), "utf8")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const start = lines.findIndex((l) => l.startsWith("## 2."));
  if (start < 0) throw new Error('UI.md에서 "## 2." 절을 찾지 못했습니다');
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith("## "));
  const rows = rest.slice(0, end < 0 ? undefined : end).filter((l) => l.trimStart().startsWith("|"));

  const routes = new Set<string>();
  for (const row of rows) {
    const routeCell = row.split("|")[2] ?? ""; // | Phase | 라우트 | …
    for (const m of routeCell.matchAll(/`(\/[^`\s]*)`/g)) routes.add(m[1]);
  }
  return routes;
}

describe("isNavItemActive", () => {
  it.each([
    ["/home", "/home", true],
    ["/home", "/homework", false],
    ["/collabs/new", "/collabs/new/rules", true],
    ["/me/collabs", "/me", false],
    ["/explore", "/explore/", true],
    ["/explore", "/", false],
  ])("(%s, %s) → %s", (href, pathname, expected) => {
    expect(isNavItemActive(href, pathname)).toBe(expected);
  });
});

describe("APP_NAV_ITEMS", () => {
  it("홈·둘러보기·개설하기·내 합작 4개, href가 겹치지 않는다", () => {
    expect(APP_NAV_ITEMS.map((i) => i.label)).toEqual(["홈", "둘러보기", "개설하기", "내 합작"]);
    expect(new Set(APP_NAV_ITEMS.map((i) => i.href)).size).toBe(4);
  });

  it("모든 href가 UI.md 2절 라우트 표에 있다(지어낸 라우트 방지)", () => {
    const routes = readRouteTable();
    expect(routes.size).toBeGreaterThan(10);
    for (const { href } of APP_NAV_ITEMS) {
      expect(routes.has(href), href).toBe(true);
    }
  });
});

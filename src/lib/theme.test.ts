import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyTheme,
  DEFAULT_THEME,
  readAppliedTheme,
  readStoredTheme,
  safeLocalStorage,
  setTheme,
  subscribeTheme,
  THEME_STORAGE_KEY,
  THEMES,
  themeInitScript,
  type Theme,
} from "./theme";

const html = () => document.documentElement;

/** 다른 탭의 localStorage 변경 이벤트. 실제 브라우저처럼 storageArea는 이 창의 localStorage다. */
function storageEvent(init: StorageEventInit): StorageEvent {
  return new StorageEvent("storage", { storageArea: localStorage, ...init });
}

beforeEach(() => {
  localStorage.clear();
  html().className = "dark";
});

afterEach(() => {
  // 전역 restoreMocks는 afterEach 뒤에 돈다. 차단된 저장소 흉내를 먼저 풀어야 정리할 수 있다.
  vi.restoreAllMocks();
  localStorage.clear();
  html().className = "";
});

describe("상수", () => {
  it("테마는 dark·light 두 개, 기본 dark, 저장 키 overture-theme", () => {
    expect(THEMES).toEqual(["dark", "light"]);
    expect(DEFAULT_THEME).toBe("dark");
    expect(THEME_STORAGE_KEY).toBe("overture-theme");
  });
});

describe("readStoredTheme", () => {
  const storageWith = (value: string | null): Pick<Storage, "getItem"> => ({
    getItem: (key) => (key === THEME_STORAGE_KEY ? value : null),
  });

  it.each<[string | null, Theme]>([
    [null, "dark"],
    ["light", "light"],
    ["dark", "dark"],
    ["blue", "dark"],
    ["", "dark"],
    ["LIGHT", "dark"],
    ["system", "dark"],
  ])("저장값 %j → %s", (value, expected) => {
    expect(readStoredTheme(storageWith(value))).toBe(expected);
  });

  it("getItem이 throw → dark", () => {
    const storage = {
      getItem: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    };
    expect(readStoredTheme(storage)).toBe("dark");
  });

  it("저장소가 없음(null·undefined) → dark", () => {
    expect(readStoredTheme(null)).toBe("dark");
    expect(readStoredTheme(undefined)).toBe("dark");
  });

  it("실제 localStorage의 overture-theme 키를 읽는다", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(readStoredTheme(localStorage)).toBe("light");
  });
});

describe("safeLocalStorage", () => {
  it("평소에는 window.localStorage", () => {
    expect(safeLocalStorage()).toBe(window.localStorage);
  });

  it("localStorage 접근 자체가 throw하면 null", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(safeLocalStorage()).toBeNull();
    expect(readStoredTheme(safeLocalStorage())).toBe("dark");
  });
});

describe("applyTheme", () => {
  it("light → <html>에서 dark 제거, 다른 클래스는 유지", () => {
    html().className = "dark h-full antialiased";
    applyTheme("light");
    expect(html().classList.contains("dark")).toBe(false);
    expect(html().className).toBe("h-full antialiased");
  });

  it("dark → dark 추가(이미 있으면 그대로 하나)", () => {
    html().className = "";
    applyTheme("dark");
    applyTheme("dark");
    expect(html().className).toBe("dark");
  });

  it("root를 주면 그 요소에 반영하고 문서 루트는 건드리지 않는다", () => {
    const el = document.createElement("div");
    applyTheme("dark", el);
    expect(el.classList.contains("dark")).toBe(true);
    applyTheme("light", el);
    expect(el.classList.contains("dark")).toBe(false);
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("문서 루트에 반영하면 구독자에게 알린다", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    applyTheme("light");
    expect(listener).toHaveBeenCalledTimes(1);
    applyTheme("light", document.createElement("div"));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("테마가 아닌 값 → RangeError, 클래스는 그대로", () => {
    expect(() => applyTheme("blue" as Theme)).toThrow(RangeError);
    expect(html().classList.contains("dark")).toBe(true);
  });
});

describe("readAppliedTheme", () => {
  it("<html>의 dark 클래스로 판단한다", () => {
    expect(readAppliedTheme()).toBe("dark");
    html().className = "h-full";
    expect(readAppliedTheme()).toBe("light");
  });
});

describe("setTheme", () => {
  it('setTheme("light") → 저장값 "light", <html>에 dark 없음', () => {
    setTheme("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(html().classList.contains("dark")).toBe(false);
  });

  it('setTheme("dark") → 저장값 "dark", <html>에 dark', () => {
    html().className = "";
    setTheme("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("setItem이 throw해도 클래스는 바뀌고 구독자에게 알린다", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    expect(() => setTheme("light")).not.toThrow();
    expect(html().classList.contains("dark")).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("localStorage 접근 자체가 throw해도 클래스는 바뀐다", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => setTheme("light")).not.toThrow();
    expect(html().classList.contains("dark")).toBe(false);
  });

  it("테마가 아닌 값 → RangeError, 저장하지 않는다", () => {
    expect(() => setTheme("system" as Theme)).toThrow(RangeError);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});

describe("subscribeTheme (다른 탭 storage 이벤트)", () => {
  it("구독 중이면 다른 탭의 변경을 <html>에 반영하고 알린다", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);

    window.dispatchEvent(storageEvent({ key: THEME_STORAGE_KEY, newValue: "light" }));
    expect(html().classList.contains("dark")).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    window.dispatchEvent(storageEvent({ key: THEME_STORAGE_KEY, newValue: "dark" }));
    expect(html().classList.contains("dark")).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("삭제(newValue null)·clear(key null)·잘못된 값 → dark", () => {
    const unsubscribe = subscribeTheme(() => {});
    for (const init of [
      { key: THEME_STORAGE_KEY, newValue: null },
      { key: null, newValue: null },
      { key: THEME_STORAGE_KEY, newValue: "blue" },
    ]) {
      html().className = "";
      window.dispatchEvent(storageEvent(init));
      expect(html().classList.contains("dark"), JSON.stringify(init)).toBe(true);
    }
    unsubscribe();
  });

  it("다른 키의 이벤트는 무시한다", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    window.dispatchEvent(storageEvent({ key: "other", newValue: "light" }));
    expect(html().classList.contains("dark")).toBe(true);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("localStorage가 아닌 저장소(sessionStorage)·저장소 없음(storageArea null) 이벤트는 무시한다 (PR #16 권고 1)", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    window.dispatchEvent(
      new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "light", storageArea: sessionStorage }),
    );
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "light" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null, storageArea: sessionStorage }));
    html().className = "";
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null, storageArea: sessionStorage }));
    expect(html().classList.contains("dark")).toBe(false); // sessionStorage.clear()가 다크로 되돌리지 않는다
    html().className = "dark";
    expect(listener).not.toHaveBeenCalled();

    // 같은 이벤트라도 localStorage면 반영한다
    window.dispatchEvent(storageEvent({ key: THEME_STORAGE_KEY, newValue: "light" }));
    expect(html().classList.contains("dark")).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("마지막 구독자가 빠지면 storage 이벤트를 더 듣지 않는다", () => {
    const a = vi.fn();
    const b = vi.fn();
    const offA = subscribeTheme(a);
    const offB = subscribeTheme(b);
    offA();
    window.dispatchEvent(storageEvent({ key: THEME_STORAGE_KEY, newValue: "light" }));
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
    offB();

    window.dispatchEvent(storageEvent({ key: THEME_STORAGE_KEY, newValue: "dark" }));
    expect(html().classList.contains("dark")).toBe(false);
  });
});

describe("themeInitScript", () => {
  const run = () => new Function(themeInitScript)();

  it("키 이름을 JSON.stringify(THEME_STORAGE_KEY)로 담는다", () => {
    expect(themeInitScript).toContain(JSON.stringify(THEME_STORAGE_KEY));
  });

  it('저장값 "light" → <html>에서 dark 제거', () => {
    html().className = "dark h-full";
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    run();
    expect(html().className).toBe("h-full");
  });

  it.each([null, "dark", "blue"])("저장값 %j → dark 유지", (value) => {
    if (value !== null) localStorage.setItem(THEME_STORAGE_KEY, value);
    run();
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("localStorage.getItem이 throw → 예외 없이 dark 유지", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(run).not.toThrow();
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("localStorage 접근 자체가 throw → 예외 없이 dark 유지", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(run).not.toThrow();
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("</script>로 태그를 닫을 수 있는 문자열이 없다(인라인 삽입 안전)", () => {
    expect(themeInitScript).not.toMatch(/<\/script/i);
    expect(themeInitScript).not.toContain("<!--");
  });
});

describe("theme.ts 소스", () => {
  const source = readFileSync(path.resolve(process.cwd(), "src/lib/theme.ts"), "utf8");

  it('서버 컴포넌트(layout)가 가져가므로 react를 import하지 않고 "use client"도 없다', () => {
    expect(source).not.toMatch(/from\s+["']react["']/);
    expect(source).not.toMatch(/^\s*["']use client["']/m);
  });

  /**
   * PR #16 권고 3: react 하위 경로·require·동적 import, 그리고 훅·컴포넌트를 끌어오는 경로도 막는다.
   * (`@/lib/use-theme`·`@/components/*`는 react를 import하므로 거쳐서 들어와도 같은 문제다.)
   */
  const FORBIDDEN_IMPORTS: ReadonlyArray<[label: string, re: RegExp]> = [
    ["react / react/* / react-dom", /from\s+["']react(?:-dom)?(?:\/[^"']*)?["']/],
    ["require(react…)", /require\s*\(\s*["']react(?:-dom)?(?:\/[^"']*)?["']\s*\)/],
    ["import(react…)", /import\s*\(\s*["']react(?:-dom)?(?:\/[^"']*)?["']\s*\)/],
    ["부수 효과 import react…", /import\s+["']react(?:-dom)?(?:\/[^"']*)?["']/],
    ["@/lib/use-theme", /["']@\/lib\/use-theme["']|["']\.\/use-theme["']/],
    ["@/components/*", /["']@\/components\/[^"']*["']/],
  ];

  it("검사 패턴이 금지 import를 잡고 허용 import는 통과시킨다", () => {
    const bads = [
      'import { useState } from "react";',
      'import { jsx } from "react/jsx-runtime";',
      "import { createPortal } from 'react-dom';",
      'const React = require("react");',
      "const r = require( 'react/compiler-runtime' );",
      'await import("react");',
      'import "react";',
      'import { useTheme } from "@/lib/use-theme";',
      "import { useTheme } from './use-theme';",
      'import { ThemeToggle } from "@/components/kit/ThemeToggle";',
      'export { Button } from "@/components/ui/button";',
    ];
    for (const bad of bads) {
      expect(FORBIDDEN_IMPORTS.some(([, re]) => re.test(bad)), bad).toBe(true);
    }
    const oks = ['import { cn } from "@/lib/utils";', 'import { x } from "./theme-helpers";', "// reactive"];
    for (const ok of oks) {
      expect(FORBIDDEN_IMPORTS.some(([, re]) => re.test(ok)), ok).toBe(false);
    }
  });

  it.each(FORBIDDEN_IMPORTS)("%s를 가져오지 않는다", (_label, re) => {
    expect(source).not.toMatch(re);
  });
});

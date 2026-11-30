import { act, StrictMode, type ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { AppHeader } from "./AppHeader";
import { AppShell } from "./AppShell";
import { ThemeSync } from "./ThemeSync";

/*
 * PR #16 권고 5: 헤더에 들어간 ThemeToggle 기준으로, 라이트가 저장된 브라우저에서 서버 HTML(다크 기준)을
 * hydrate해도 React 불일치 경고·복구 오류가 0이고, hydration 뒤 버튼이 실제 테마로 다시 그려지는지 고정한다.
 * (<html> 클래스는 인라인 스크립트가 바꾸고 root layout의 suppressHydrationWarning이 받아 준다 — 여기서는
 * 스크립트가 이미 실행된 상태를 `dark` 클래스 제거로 흉내 낸다.)
 */
vi.mock("next/navigation", () => ({ usePathname: () => "/home" }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  localStorage.clear();
  document.documentElement.className = "";
  document.body.innerHTML = "";
});

const CASES: ReadonlyArray<[name: string, tree: () => ReactNode]> = [
  ["공개 헤더", () => <AppHeader variant="public" />],
  ["가입 헤더(auth, P2 기능 6)", () => <AppHeader variant="auth" />],
  [
    "앱 셸(헤더 + 주 메뉴)",
    () => (
      <AppShell>
        <p>본문</p>
      </AppShell>
    ),
  ],
];

describe("헤더 ThemeToggle hydration (라이트 저장 상태)", () => {
  for (const [name, makeTree] of CASES) {
    for (const strict of [false, true]) {
      it(`${name} — StrictMode ${strict ? "켬" : "끔"}: 경고 0, hydration 뒤 "다크 모드로 전환"`, async () => {
        const app = (
          <>
            <ThemeSync />
            {makeTree()}
          </>
        );
        const tree = strict ? <StrictMode>{app}</StrictMode> : app;

        // 서버 HTML: 서버 스냅샷(다크) 기준
        document.documentElement.className = "dark";
        const html = renderToString(tree);
        expect(html).toContain("라이트 모드로 전환");

        // 브라우저: 라이트 저장 + 인라인 스크립트가 dark를 지운 상태
        localStorage.setItem(THEME_STORAGE_KEY, "light");
        document.documentElement.className = "";
        const container = document.createElement("div");
        container.innerHTML = html;
        document.body.appendChild(container);

        const logs: unknown[][] = [];
        const error = vi.spyOn(console, "error").mockImplementation((...args) => void logs.push(args));
        const warn = vi.spyOn(console, "warn").mockImplementation((...args) => void logs.push(args));
        const recoverable: unknown[] = [];
        await act(async () => {
          root = hydrateRoot(container, tree, { onRecoverableError: (e) => void recoverable.push(e) });
        });
        error.mockRestore();
        warn.mockRestore();

        expect(recoverable).toEqual([]);
        expect(logs).toEqual([]);
        const toggle = container.querySelector("button[data-theme]");
        expect(toggle).toHaveAttribute("aria-label", "다크 모드로 전환");
        expect(toggle).toHaveAttribute("data-theme", "light");
        expect(document.documentElement.classList.contains("dark")).toBe(false);
      });
    }
  }
});

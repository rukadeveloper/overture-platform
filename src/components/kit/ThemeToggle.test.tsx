import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setTheme, THEME_STORAGE_KEY } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const html = () => document.documentElement;
const isDark = () => html().classList.contains("dark");

beforeEach(() => {
  localStorage.clear();
  html().className = "dark";
});

afterEach(() => {
  localStorage.clear();
  html().className = "";
});

describe("kit ThemeToggle", () => {
  it('다크에서 시작 → 이름 "라이트 모드로 전환", 아이콘 버튼(ghost·icon)이고 아이콘은 aria-hidden', () => {
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: "라이트 모드로 전환" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-variant", "ghost");
    expect(button).toHaveAttribute("data-size", "icon");
    expect(button).toHaveAttribute("data-theme", "dark");
    const icon = button.querySelector("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon?.getAttribute("class")).toMatch(/lucide-sun/);
  });

  it('클릭 → 라이트로 즉시 전환, 저장값 "light", 이름·아이콘이 "다크 모드로 전환"·달로 바뀐다', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "라이트 모드로 전환" }));

    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    const button = screen.getByRole("button", { name: "다크 모드로 전환" });
    expect(button.querySelector("svg")?.getAttribute("class")).toMatch(/lucide-moon/);

    await user.click(button);
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
  });

  it("키보드(Enter·Space)로도 전환된다", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(isDark()).toBe(false);
    await user.keyboard(" ");
    expect(isDark()).toBe(true);
  });

  it("다른 탭의 storage 이벤트를 따라 이름이 바뀐다", () => {
    html().className = ""; // 이 탭은 라이트
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "다크 모드로 전환" })).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "dark", storageArea: localStorage }));
    });

    expect(isDark()).toBe(true);
    expect(screen.getByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
  });

  it("컴포넌트 밖에서 setTheme을 불러도 따라간다", () => {
    render(<ThemeToggle />);

    act(() => setTheme("light"));

    expect(screen.getByRole("button", { name: "다크 모드로 전환" })).toBeInTheDocument();
  });

  it("저장소가 막혀(setItem 예외) 있어도 화면은 전환된다", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "라이트 모드로 전환" }));

    expect(isDark()).toBe(false);
    expect(screen.getByRole("button", { name: "다크 모드로 전환" })).toBeInTheDocument();
  });

  it('서버 렌더(renderToString)는 서버 스냅샷 다크 기준 "라이트 모드로 전환"', () => {
    html().className = ""; // 클라이언트 값이 라이트여도 서버 결과는 다크 기준
    const markup = renderToString(<ThemeToggle />);

    expect(markup).toContain('aria-label="라이트 모드로 전환"');
    expect(markup).toContain('data-theme="dark"');
  });
});

import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";

function Probe() {
  const [theme, set] = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" onClick={() => set(next)}>
      {theme}
    </button>
  );
}

const html = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html().className = "dark";
});

afterEach(() => {
  localStorage.clear();
  html().className = "";
});

describe("useTheme", () => {
  it("서버 렌더는 서버 스냅샷 dark", () => {
    html().className = ""; // 클라이언트 값이 light여도 서버 렌더는 dark
    expect(renderToString(<Probe />)).toContain("dark");
  });

  it("클라이언트는 <html> 클래스에서 읽는다", () => {
    html().className = "h-full";
    render(<Probe />);
    expect(screen.getByRole("button")).toHaveTextContent("light");
  });

  it("반환한 변경 함수 → 저장·반영·다시 그림", () => {
    render(<Probe />);
    act(() => screen.getByRole("button").click());
    expect(screen.getByRole("button")).toHaveTextContent("light");
    expect(html().classList.contains("dark")).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("컴포넌트 밖의 setTheme도 따라간다", () => {
    render(<Probe />);
    act(() => setTheme("light"));
    expect(screen.getByRole("button")).toHaveTextContent("light");
  });

  it("다른 탭의 storage 이벤트를 따라간다", () => {
    render(<Probe />);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "light", storageArea: localStorage }),
      );
    });
    expect(screen.getByRole("button")).toHaveTextContent("light");
    expect(html().classList.contains("dark")).toBe(false);
  });

  it("언마운트하면 storage 이벤트 구독을 푼다", () => {
    const { unmount } = render(<Probe />);
    unmount();
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "light", storageArea: localStorage }));
    expect(html().classList.contains("dark")).toBe(true);
  });
});

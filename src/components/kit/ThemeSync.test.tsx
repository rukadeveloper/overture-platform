import { act, render } from "@testing-library/react";
import { StrictMode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeSync } from "@/components/kit/ThemeSync";
import { THEME_STORAGE_KEY } from "@/lib/theme";

const html = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  // 서버 HTML과 같은 상태(dev 재마운트가 JSX 값으로 되돌린 상태도 이와 같다)
  html().className = "dark h-full";
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  html().className = "";
});

describe("ThemeSync", () => {
  it("아무것도 그리지 않는다(서버·클라이언트)", () => {
    expect(renderToStaticMarkup(<ThemeSync />)).toBe("");
    const { container } = render(<ThemeSync />);
    expect(container).toBeEmptyDOMElement();
  });

  it('저장값 "light"를 마운트 때 <html>에 다시 적용한다(다른 클래스 유지)', () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(<ThemeSync />);
    expect(html().className).toBe("h-full");
  });

  // jsdom 렌더는 <html>을 소유하지 않아 Next dev의 "<html> 속성 되돌림" 자체는 재현되지 않는다(qa 수동 확인 몫).
  // 여기서는 StrictMode의 effect 이중 실행에서도 결과가 라이트로 남는지만 고정한다.
  it("StrictMode effect 이중 실행에서도 라이트가 남는다", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(
      <StrictMode>
        <ThemeSync />
      </StrictMode>,
    );
    expect(html().classList.contains("dark")).toBe(false);
  });

  it("저장값이 없거나 잘못되면 다크", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "blue");
    html().className = "h-full";
    render(<ThemeSync />);
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("localStorage 접근이 throw해도 오류 없이 다크", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => render(<ThemeSync />)).not.toThrow();
    expect(html().classList.contains("dark")).toBe(true);
  });

  it("ThemeToggle이 없어도 다른 탭의 변경을 따라간다", () => {
    render(<ThemeSync />);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "light", storageArea: localStorage }),
      );
    });
    expect(html().classList.contains("dark")).toBe(false);
  });
});

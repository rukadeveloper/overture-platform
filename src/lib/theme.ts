/**
 * 테마(다크·라이트) 저장·반영. 설계: p1 계획 0-7 표.
 *
 * - 서버 HTML은 항상 `<html class="dark">`. 라이트 저장 시 `<head>`의 `themeInitScript`가 첫 페인트 전에 `dark`를 지운다.
 * - dev Strict Mode 재마운트가 `<html>` 클래스를 JSX 값으로 되돌리므로 `ThemeSync`가 `useLayoutEffect`로 다시 적용한다.
 * - 이 파일은 서버 컴포넌트(`app/layout.tsx`)도 가져가므로 React 훅을 import하지 않는다.
 *   react-server 빌드에는 `useSyncExternalStore`가 없다. 훅(`useTheme`)은 `@/lib/use-theme`에 있다.
 */

export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "dark";
export const THEME_STORAGE_KEY = "overture-theme";

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

function assertTheme(theme: unknown, fn: string): asserts theme is Theme {
  if (!isTheme(theme)) {
    throw new RangeError(`${fn}: 테마는 ${THEMES.join(" | ")} 중 하나여야 합니다: ${String(theme)}`);
  }
}

/**
 * `window.localStorage`를 안전하게 꺼낸다. 서버·차단된 저장소(접근만 해도 SecurityError)면 null.
 */
export function safeLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** 저장소 값 → 테마. null·잘못된 값·예외 → "dark" */
export function readStoredTheme(storage: Pick<Storage, "getItem"> | null | undefined): Theme {
  if (!storage) return DEFAULT_THEME;
  try {
    const value = storage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** 현재 `<html>`에 반영된 테마. `dark` 클래스가 있으면 다크 */
export function readAppliedTheme(root?: HTMLElement): Theme {
  const el = root ?? document.documentElement;
  return el.classList.contains("dark") ? "dark" : "light";
}

const listeners = new Set<() => void>();

function notifyThemeListeners(): void {
  for (const listener of [...listeners]) listener();
}

function handleStorage(event: StorageEvent): void {
  // localStorage가 아닌 저장소(sessionStorage 등)의 이벤트는 테마와 무관하다(PR #16 권고 1).
  // 같은 키 이름을 sessionStorage에 쓰는 코드가 생겨도 다른 탭의 테마가 바뀌지 않게 한다.
  if (event.storageArea === null || event.storageArea !== safeLocalStorage()) return;
  // key가 null이면 다른 탭에서 localStorage.clear() → 저장값 없음 → 다크.
  if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
  // 이벤트가 알려 준 새 값을 기준으로 한다(이 탭의 저장소는 이미 같은 값이다).
  applyTheme(readStoredTheme({ getItem: () => event.newValue }));
}

/**
 * 테마 변화 구독(useSyncExternalStore의 subscribe 형태). 첫 구독자가 생기면 다른 탭의
 * `storage` 이벤트를 듣고, 마지막 구독자가 빠지면 멈춘다. 반환값은 구독 해지 함수.
 */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

/**
 * `<html>`에 반영: classList.toggle("dark", theme === "dark").
 * 문서 루트에 반영할 때는 구독자(useTheme)에게도 알린다(ThemeSync 재적용·다른 탭 변경이 버튼 라벨에 닿도록).
 */
export function applyTheme(theme: Theme, root?: HTMLElement): void {
  assertTheme(theme, "applyTheme");
  const el = root ?? document.documentElement;
  el.classList.toggle("dark", theme === "dark");
  if (el === document.documentElement) notifyThemeListeners();
}

/** 저장(실패는 무시) + 반영 + 구독자 알림 */
export function setTheme(theme: Theme): void {
  assertTheme(theme, "setTheme");
  try {
    safeLocalStorage()?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 저장소가 가득 찼거나 차단됨 — 이번 페이지에서만 바뀐다.
  }
  applyTheme(theme);
}

/**
 * `<head>`에 넣는 즉시 실행 스크립트. 키 이름은 THEME_STORAGE_KEY에서 JSON.stringify로 만든다(상수와 어긋나지 않게).
 * 사용자 입력이 섞이지 않은 상수다(layout.tsx의 dangerouslySetInnerHTML 유일 사용처).
 */
export const themeInitScript = `(function(){try{if(localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})==="light"){document.documentElement.classList.remove("dark")}}catch(e){}})()`;

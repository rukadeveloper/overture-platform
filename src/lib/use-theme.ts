import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, readAppliedTheme, setTheme, subscribeTheme, type Theme } from "@/lib/theme";

const getServerSnapshot = (): Theme => DEFAULT_THEME;
const getSnapshot = (): Theme => readAppliedTheme();

/**
 * 현재 테마와 변경 함수. 클라이언트 컴포넌트에서만 쓴다.
 * - 서버 렌더·hydration은 서버 스냅샷 "dark"(서버 HTML과 같음) → hydration 뒤 `<html>` 클래스 값으로 다시 그린다.
 * - 클라이언트 값은 `<html>`의 `dark` 클래스에서 읽는다(인라인 스크립트·ThemeSync가 반영한 실제 화면).
 * - 다른 탭의 변경은 `storage` 이벤트로 따라간다.
 */
export function useTheme(): readonly [Theme, (next: Theme) => void] {
  const theme = useSyncExternalStore(subscribeTheme, getSnapshot, getServerSnapshot);
  return [theme, setTheme] as const;
}

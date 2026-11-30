"use client";

import { useLayoutEffect } from "react";
import { applyTheme, readStoredTheme, safeLocalStorage } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";

/**
 * 저장된 테마를 `<html>`에 다시 적용한다. 화면에는 아무것도 그리지 않는다.
 * - dev Strict Mode 재마운트는 `<html>` 속성을 JSX 값(`dark`)으로 되돌린다 → paint 전에 다시 적용
 *   (Next 문서 preventing-flash-before-hydration.md 「Re-applying attributes in development」). production에서는 변화 없음.
 * - `useTheme`을 구독해 ThemeToggle이 없는 화면에서도 다른 탭의 변경(`storage` 이벤트)을 따라간다.
 */
export function ThemeSync() {
  useTheme();
  useLayoutEffect(() => {
    applyTheme(readStoredTheme(safeLocalStorage()));
  }, []);
  return null;
}

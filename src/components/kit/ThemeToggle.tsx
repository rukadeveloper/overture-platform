"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import type { Theme } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";
import { Button } from "./Button";

export type ThemeToggleProps = { className?: string };

/** 누르면 바뀔 테마와 그 안내 문구·아이콘(현재 테마의 반대) */
const NEXT: Record<Theme, { next: Theme; label: string; Icon: typeof SunIcon }> = {
  dark: { next: "light", label: "라이트 모드로 전환", Icon: SunIcon },
  light: { next: "dark", label: "다크 모드로 전환", Icon: MoonIcon },
};

/**
 * 테마 전환 버튼 — kit Button `ghost`·`icon`(40px). 이름은 누르면 일어날 일("라이트 모드로 전환")이고,
 * 아이콘은 그 목적지(해 = 라이트, 달 = 다크)를 그린다(aria-hidden).
 * - 서버 렌더·hydration 중에는 서버 스냅샷 "dark" 기준으로 그리고, hydration 뒤 실제 `<html>` 값으로 다시 그린다
 *   (`useTheme`, 0-7 표). 이름이 바뀌는 버튼이라 `aria-pressed`는 쓰지 않는다(상태와 동작을 이중으로 말하지 않게).
 * - 저장·반영·다른 구독자 갱신은 `setTheme`이 한다(저장 실패해도 화면은 바뀐다).
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [theme, setTheme] = useTheme();
  const { next, label, Icon } = NEXT[theme];

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      data-theme={theme}
      className={className}
      onClick={() => setTheme(next)}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}

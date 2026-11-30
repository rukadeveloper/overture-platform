/**
 * kit 견본 — ThemeToggle. 이 파일은 서버 컴포넌트이고 `"use client"`는 ThemeToggle 자신에만 있다.
 * 정적 스냅샷(스크립트 제거)에서는 라이트 변형에서도 서버 렌더 기준 이름 "라이트 모드로 전환"·해 아이콘이 보인다.
 */
import { ThemeToggle } from "@/components/kit/ThemeToggle";

const CAPTION = "font-mono text-caption text-muted-foreground";
const PANEL = "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4";

export function ThemeSamples() {
  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-center gap-3">
        <ThemeToggle />
        <p className="min-w-0 flex-1 text-body">
          누르면 다크와 라이트가 바로 바뀌고, 이 브라우저에 기억해 둬요. 처음 오면 다크로 시작합니다.
        </p>
      </div>
      <p className={CAPTION}>
        다크: 해 아이콘 · &quot;라이트 모드로 전환&quot; / 라이트: 달 아이콘 · &quot;다크 모드로 전환&quot; · 저장 키
        overture-theme
      </p>
    </div>
  );
}

import { cn } from "@/lib/utils";
import { CutTimeline, type CutTimelineSegment } from "./CutTimeline";

/** 로고의 작은 컷 칩 3개(고정 예시) — DESIGN 5절 컷 타임라인 모티프 */
const LOGO_SEGMENTS: readonly CutTimelineSegment[] = [
  { id: "logo-1", weight: 2, status: "done" },
  { id: "logo-2", weight: 1.2, status: "color" },
  { id: "logo-3", weight: 1.6, status: "open" },
];

export type LogoProps = { className?: string };

/**
 * 워드마크 "오버추어" + 작은 컷 칩 3개(꾸밈, aria-hidden). 접근 가능한 이름은 워드마크 글자다.
 * 칩(CutTimeline)이 div라서 바깥도 div로 둔다(링크 `<a>` 안의 div는 HTML에서 허용).
 */
export function Logo({ className }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="w-8 shrink-0">
        <CutTimeline segments={LOGO_SEGMENTS} size="sm" />
      </div>
      <span className="text-heading font-bold whitespace-nowrap text-foreground">오버추어</span>
    </div>
  );
}

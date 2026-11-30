import { cn } from "@/lib/utils";
import { CUT_STATUS_BG, CUT_STATUS_LABEL, CUT_STATUSES, type CutStatus } from "./cut-status";

/** 타임라인의 칸 하나. weight는 다른 칸과 비교한 상대 폭(0보다 큰 유한한 수). */
export type CutTimelineSegment = { id: string; weight: number; status: CutStatus };

export type CutTimelineSize = "sm" | "md" | "lg";

export type CutTimelineProps = {
  segments: readonly CutTimelineSegment[];
  /** 0~1 비율(현재 시점·D-day). 범위를 벗어나면 0·1로 자른다. 없으면 그리지 않는다. NaN이면 RangeError */
  playhead?: number;
  /**
   * 기본 true → `aria-hidden="true"`(홈·빈 상태 일러스트처럼 꾸밈으로 쓸 때).
   * false → `role="img"` + `aria-label={summarizeCuts(segments)}`.
   * 정보로 쓸 때는 칸의 상태가 색으로만 보이므로, 화면에도 요약이나 범례 글자를 함께 둔다(DESIGN 1-2 색약 대응).
   */
  decorative?: boolean;
  /** 칩 높이 sm h-2 / md h-3 / lg h-5. 기본 md */
  size?: CutTimelineSize;
  className?: string;
};

/** "컷 6개 · 모집 중 1 · 완성 2 · 빈 구간 3" — CUT_STATUSES 순서, 0개인 상태는 뺀다. */
export function summarizeCuts(segments: readonly CutTimelineSegment[]): string {
  const counts = new Map<CutStatus, number>();
  for (const { status } of segments) counts.set(status, (counts.get(status) ?? 0) + 1);

  const parts = CUT_STATUSES.filter((s) => counts.has(s)).map(
    (s) => `${CUT_STATUS_LABEL[s]} ${counts.get(s)}`,
  );
  return [`컷 ${segments.length}개`, ...parts].join(" · ");
}

/** 고정 예시 8칸(여러 상태·폭) — 홈·빈 상태 일러스트용. 실제 합작 데이터가 아니다. */
export const DEMO_CUT_SEGMENTS: readonly CutTimelineSegment[] = [
  { id: "demo-1", weight: 3, status: "approved" },
  { id: "demo-2", weight: 2, status: "done" },
  { id: "demo-3", weight: 2.5, status: "color" },
  { id: "demo-4", weight: 1.5, status: "lineart" },
  { id: "demo-5", weight: 2, status: "rough" },
  { id: "demo-6", weight: 1.5, status: "assigned" },
  { id: "demo-7", weight: 1, status: "open" },
  { id: "demo-8", weight: 2, status: "empty" },
];

const SIZE_CLASS: Record<CutTimelineSize, string> = {
  sm: "h-2",
  md: "h-3",
  lg: "h-5",
};

function assertWeight(segment: CutTimelineSegment) {
  if (!(Number.isFinite(segment.weight) && segment.weight > 0)) {
    throw new RangeError(`컷 타임라인 칸의 폭(weight)은 0보다 큰 유한한 수여야 해요: ${segment.id}=${segment.weight}`);
  }
}

function clampPlayhead(playhead: number): number {
  if (Number.isNaN(playhead)) {
    throw new RangeError("플레이헤드 위치가 숫자가 아니에요(NaN)");
  }
  return Math.min(1, Math.max(0, playhead));
}

/**
 * 컷 타임라인 칩 — 폭이 다른 둥근 칩이 나란히 놓인 PV 타임라인(DESIGN 5절).
 * - 칩 색은 `CUT_STATUS_BG` 정적 맵. 폭은 `flex-grow: weight`(색이 아닌 레이아웃 값).
 * - 라이트 배경의 밝은 칩(선화·러프)은 안쪽 테두리 `ring-foreground/10`으로 윤곽을 준다(DESIGN 1-2).
 * - 플레이헤드는 기본 글자색 세로선. 칩보다 위아래로 4px 길게 그려 배경 위에서도 보이게 하고,
 *   배경색 1px 테두리로 밝은 칩 위에서도 구분되게 한다.
 * - 칩 위에 글자를 올리지 않는다(DESIGN 1-1 색 사용 규칙).
 */
export function CutTimeline({
  segments,
  playhead,
  decorative = true,
  size = "md",
  className,
}: CutTimelineProps) {
  segments.forEach(assertWeight);
  const position = playhead === undefined ? undefined : clampPlayhead(playhead);
  if (segments.length === 0) return null;

  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": summarizeCuts(segments) } as const);

  return (
    <div
      {...a11y}
      data-size={size}
      className={cn("relative flex w-full min-w-0 gap-1", SIZE_CLASS[size], className)}
    >
      {segments.map((segment) => (
        <span
          key={segment.id}
          data-status={segment.status}
          data-cut-chip=""
          className={cn(
            "h-full min-w-1 basis-0 rounded-pill ring-1 ring-foreground/10 ring-inset",
            CUT_STATUS_BG[segment.status],
          )}
          style={{ flexGrow: segment.weight }}
        />
      ))}
      {position === undefined ? null : (
        <span
          data-playhead=""
          className="pointer-events-none absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-pill bg-foreground ring-1 ring-background"
          style={{ left: `${position * 100}%` }}
        />
      )}
    </div>
  );
}

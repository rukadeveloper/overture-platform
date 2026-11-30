import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CutTimeline, DEMO_CUT_SEGMENTS, type CutTimelineSegment } from "./CutTimeline";

export type EmptyStateVariant = "empty" | "error";

export type EmptyStateProps = {
  title: string;
  description?: string;
  /** 보통 kit Button(asChild + Link) */
  action?: ReactNode;
  /** 기본 empty. error → role="alert"(나타나는 즉시 스크린리더가 읽는다) */
  variant?: EmptyStateVariant;
  /** 기본 timeline: 컷 칩 모티프(꾸밈, 스크린리더에서 숨김). AI 이미지를 쓰지 않는다 */
  illustration?: "timeline" | "none";
  /** 기본 2. 화면 전체를 대신하는 상태(찾을 수 없음·셸 오류)는 1 */
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/** 오류 일러스트 — 규격 확인·빈 구간 칩만으로 "멈춘 타임라인"을 그린다(고정 예시). */
const ERROR_CUT_SEGMENTS: readonly CutTimelineSegment[] = [
  { id: "error-1", weight: 2, status: "empty" },
  { id: "error-2", weight: 1, status: "alert" },
  { id: "error-3", weight: 2.5, status: "empty" },
  { id: "error-4", weight: 1.5, status: "empty" },
  { id: "error-5", weight: 1, status: "alert" },
  { id: "error-6", weight: 2, status: "empty" },
];

const HEADING_TAG = { 1: "h1", 2: "h2", 3: "h3" } as const;

/**
 * 빈 상태·오류 상태 — 컷 칩 모티프 + 제목 + 설명 + 행동. 서버 컴포넌트.
 * 문구는 책망하지 않는 말로 쓴다(예: "아직 참가한 합작이 없어요", "잠시 후 다시 시도해 주세요").
 */
export function EmptyState({
  title,
  description,
  action,
  variant = "empty",
  illustration = "timeline",
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = HEADING_TAG[headingLevel];

  return (
    <div
      role={variant === "error" ? "alert" : undefined}
      data-variant={variant}
      className={cn(
        "flex w-full min-w-0 flex-col items-center gap-4 rounded-md border border-dashed border-border px-6 py-10 text-center",
        className,
      )}
    >
      {illustration === "timeline" ? (
        <div aria-hidden="true" data-illustration="" className="w-full max-w-60">
          <CutTimeline
            segments={variant === "error" ? ERROR_CUT_SEGMENTS : DEMO_CUT_SEGMENTS}
            size="md"
            playhead={variant === "error" ? undefined : 0.4}
          />
        </div>
      ) : null}
      <div className="flex max-w-md flex-col gap-1">
        <Heading className="text-heading text-foreground">{title}</Heading>
        {description ? <p className="text-body text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

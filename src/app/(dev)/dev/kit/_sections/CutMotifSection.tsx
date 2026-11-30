/**
 * kit 견본 — StatusBadge, CutTag, CutTimeline. 서버 컴포넌트다(상호작용 없음).
 */
import { CUT_STATUSES } from "@/components/kit/cut-status";
import { CutTag } from "@/components/kit/CutTag";
import {
  CutTimeline,
  DEMO_CUT_SEGMENTS,
  summarizeCuts,
  type CutTimelineSegment,
  type CutTimelineSize,
} from "@/components/kit/CutTimeline";
import { StatusBadge } from "@/components/kit/StatusBadge";

const ROW = "flex flex-wrap items-center gap-2";
const CAPTION = "font-mono text-caption text-muted-foreground";
const PANEL = "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4";

const CUT_TAG_SAMPLES = [1, 9, 12, 120] as const;
const TIMELINE_SIZES: readonly CutTimelineSize[] = ["sm", "md", "lg"];
const PLAYHEAD_SAMPLES = [0, 0.4, 1] as const;

/** 밝은 칩(러프·선화)을 나란히 둔 예 — 라이트에서 안쪽 윤곽이 보이는지 확인용 */
const BRIGHT_SEGMENTS: readonly CutTimelineSegment[] = [
  { id: "bright-1", weight: 2, status: "lineart" },
  { id: "bright-2", weight: 1.5, status: "rough" },
  { id: "bright-3", weight: 2, status: "lineart" },
  { id: "bright-4", weight: 1, status: "color" },
  { id: "bright-5", weight: 1.5, status: "rough" },
];

/** 정보로 쓰는 예(decorative=false). 색만으로 구분되지 않게 같은 요약을 화면에도 적는다. */
const BOARD_SEGMENTS: readonly CutTimelineSegment[] = [
  { id: "board-1", weight: 2, status: "approved" },
  { id: "board-2", weight: 1.5, status: "done" },
  { id: "board-3", weight: 1, status: "alert" },
  { id: "board-4", weight: 2, status: "color" },
  { id: "board-5", weight: 1.5, status: "open" },
  { id: "board-6", weight: 2, status: "empty" },
];

export function CutMotifSamples() {
  return (
    <div className="flex flex-col gap-4">
      <div className={PANEL}>
        <p className="text-body">상태 배지 — 색 점과 라벨을 함께 둬요. 점 위에는 글자를 올리지 않습니다.</p>
        <ul className={ROW} aria-label="상태 배지 md">
          {CUT_STATUSES.map((status) => (
            <li key={status}>
              <StatusBadge status={status} />
            </li>
          ))}
        </ul>
        <ul className={ROW} aria-label="상태 배지 sm">
          {CUT_STATUSES.map((status) => (
            <li key={status}>
              <StatusBadge status={status} size="sm" />
            </li>
          ))}
        </ul>
        <div className={ROW}>
          <StatusBadge status="rough" label="제출 대기" />
          <StatusBadge status="alert" label="해상도 확인" size="sm" />
        </div>
        <p className={CAPTION}>size: md · sm / label로 문구만 바꾼 예: 제출 대기 · 해상도 확인</p>
      </div>

      <div className={PANEL}>
        <p className="text-body">CUT 태그 — 섹션·구간 번호. 두 자리까지 0을 채워요.</p>
        <div className={ROW}>
          {CUT_TAG_SAMPLES.map((index) => (
            <CutTag key={index} index={index} />
          ))}
        </div>
        <p className={CAPTION}>index: {CUT_TAG_SAMPLES.join(" · ")}</p>
      </div>

      <div className={PANEL}>
        <p className="text-body">
          컷 타임라인 — 폭이 다른 칩이 나란히 놓인 PV 타임라인. 홈·빈 상태 일러스트에 꾸밈으로 써요.
        </p>
        <ul className="flex flex-col gap-4">
          {TIMELINE_SIZES.map((size, i) => (
            <li key={size} className="flex flex-col gap-2">
              <CutTimeline segments={DEMO_CUT_SEGMENTS} size={size} playhead={PLAYHEAD_SAMPLES[i]} />
              <p className={CAPTION}>
                size=&quot;{size}&quot; · playhead={PLAYHEAD_SAMPLES[i]}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-body">
          페이지 배경 위의 밝은 칩(선화·러프) — 라이트에서도 안쪽 테두리로 윤곽이 보여요.
        </p>
        <CutTimeline segments={BRIGHT_SEGMENTS} size="lg" />
        <CutTimeline segments={BRIGHT_SEGMENTS} size="md" playhead={0.4} />
      </div>

      <div className={PANEL}>
        <p className="text-body">정보로 쓸 때(decorative=false) — 스크린리더에는 요약을 읽어 주고, 화면에도 같은 요약을 적어요.</p>
        <CutTimeline segments={BOARD_SEGMENTS} size="lg" decorative={false} playhead={0.4} />
        <p className="text-caption text-muted-foreground">{summarizeCuts(BOARD_SEGMENTS)}</p>
      </div>
    </div>
  );
}

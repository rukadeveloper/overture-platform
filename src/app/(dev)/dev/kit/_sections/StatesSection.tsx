/**
 * kit 견본 — DdayBadge, EmptyState, LoadingState. 서버 컴포넌트다(상호작용 없음).
 * 견본은 현재 시각을 읽지 않고 고정 기준일(SAMPLE_TODAY)을 쓴다 — 스냅샷이 날짜에 따라 바뀌지 않게.
 */
import { Button } from "@/components/kit/Button";
import { DdayBadge } from "@/components/kit/DdayBadge";
import { EmptyState } from "@/components/kit/EmptyState";
import { LoadingState } from "@/components/kit/LoadingState";

const SAMPLE_TODAY = "2026-11-30";

const DDAY_SAMPLES: ReadonlyArray<{ dueDate: string; label?: string }> = [
  { dueDate: "2026-11-28", label: "마감" },
  { dueDate: "2026-11-30", label: "마감" },
  { dueDate: "2026-12-01", label: "마감" },
  { dueDate: "2026-12-03", label: "마감" },
  { dueDate: "2026-12-05", label: "마감" },
  { dueDate: "2026-12-14", label: "공개" },
];

const ROW = "flex flex-wrap items-center gap-2";
const CAPTION = "font-mono text-caption text-muted-foreground";
const PANEL = "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4";
const GRID = "grid min-w-0 gap-4 md:grid-cols-2";

export function StateSamples() {
  return (
    <div className="flex flex-col gap-4">
      <div className={PANEL}>
        <p className="text-body">
          D-day 배지 — 마감 3일 이내는 급함(분홍 점), 4~7일은 곧(주황 점), 그 뒤는 여유(청록 점), 지난 마감은 흐린 글자예요.
          스크린리더에는 톤도 글자로 읽어 줘요.
        </p>
        <ul className={ROW} aria-label="D-day 배지">
          {DDAY_SAMPLES.map(({ dueDate, label }) => (
            <li key={dueDate}>
              <DdayBadge dueDate={dueDate} today={SAMPLE_TODAY} label={label} />
            </li>
          ))}
        </ul>
        <p className={CAPTION}>today=&quot;{SAMPLE_TODAY}&quot; · D+2 · D-DAY · D-1 · D-3 · D-5 · D-14</p>
      </div>

      <div className={GRID}>
        <EmptyState
          headingLevel={3}
          title="아직 참가한 합작이 없어요"
          description="마음에 드는 모집을 찾으면 여기에서 내 구간을 볼 수 있어요."
          action={
            <Button asChild variant="secondary">
              <a href="#cut-motif">모집 둘러보기</a>
            </Button>
          }
        />
        <EmptyState
          headingLevel={3}
          title="공지가 아직 없어요"
          description="주최자가 공지를 올리면 알려 드릴게요."
        />
        <EmptyState
          headingLevel={3}
          variant="error"
          title="구간 보드를 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요. 올린 파일은 그대로 남아 있어요."
          action={
            <Button asChild variant="outline">
              <a href="#states">다시 불러오기</a>
            </Button>
          }
        />
        <EmptyState
          headingLevel={3}
          variant="error"
          illustration="none"
          title="연결이 잠시 끊겼어요"
          description="인터넷 연결을 확인해 주세요."
        />
      </div>
      <p className={CAPTION}>
        EmptyState: empty(행동 있음·없음) · error(role=alert, 행동 있음·일러스트 없음)
      </p>

      <div className={GRID}>
        <div className={PANEL}>
          <LoadingState />
          <p className={CAPTION}>rows=3 (기본)</p>
        </div>
        <div className={PANEL}>
          <LoadingState rows={6} label="구간 보드를 불러오는 중이에요" />
          <p className={CAPTION}>rows=6 · label 바꿈</p>
        </div>
      </div>
      <p className={CAPTION}>
        LoadingState: role=status로 문구를 알리고, 동작 줄이기 설정에서는 문구가 화면에도 보여요.
      </p>
    </div>
  );
}

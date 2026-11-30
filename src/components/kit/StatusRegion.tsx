import { cn } from "@/lib/utils";

export type StatusRegionProps = {
  message: string;
  /** 기본 false → 화면에서 숨기고(sr-only) 보조기기에만 알린다 */
  visible?: boolean;
  className?: string;
};

/**
 * 지속되는 상태 알림 영역 — `role="status"` + `aria-live="polite"` + `aria-atomic="true"`.
 * 사용 규칙("영역 먼저, 문구 교체", PR #14 리뷰 3): 상태가 바뀌는 화면(가드·콜백·온보딩)은 **첫 렌더부터** 이 영역을
 * 두고 `message`만 바꾼다. 영역을 새로 끼워 넣으면 일부 스크린리더가 처음 문구를 읽지 않는다.
 * 안의 `LoadingState`는 `announce={false}`로 둔다(두 번 읽히지 않게).
 */
export function StatusRegion({ message, visible = false, className }: StatusRegionProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-visible={visible}
      className={cn(visible ? "text-body text-foreground" : "sr-only", className)}
    >
      {message}
    </div>
  );
}

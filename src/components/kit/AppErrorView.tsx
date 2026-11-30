import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

export type AppErrorViewProps = {
  /** 있을 때만 "다시 시도" 버튼을 보인다(서버 컴포넌트 미리보기에서는 함수를 넘길 수 없어 생략) */
  onRetry?: () => void;
  className?: string;
};

/**
 * 셸 본문 오류 화면 — 오류 경계(`(app)/error.tsx`)가 페이지 대신 그린다. 헤더·주 메뉴는 그대로 남는다.
 * 페이지 자리를 통째로 대신하므로 제목은 h1이다. 문구는 사용자를 탓하지 않는다.
 */
export function AppErrorView({ onRetry, className }: AppErrorViewProps) {
  return (
    <EmptyState
      variant="error"
      headingLevel={1}
      title="화면을 불러오지 못했어요"
      description="잠시 뒤 다시 시도해 주세요."
      action={
        onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            다시 시도
          </Button>
        ) : undefined
      }
      className={className}
    />
  );
}

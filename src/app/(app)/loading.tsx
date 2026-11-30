import { LoadingState } from "@/components/kit/LoadingState";

/** `(app)` 그룹 로딩 — 셸은 그대로, 본문 자리에 스켈레톤 4줄 + 상태 문구(role=status). */
export default function AppLoading() {
  return <LoadingState rows={4} className="max-w-2xl" />;
}

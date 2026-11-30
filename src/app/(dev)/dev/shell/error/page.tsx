import type { Metadata } from "next";
import { AppErrorView } from "@/components/kit/AppErrorView";
import { AppShell } from "@/components/kit/AppShell";
import { assertDevOnly } from "../../../dev-only";

export function generateMetadata(): Metadata {
  assertDevOnly();
  return { title: "셸 오류 미리보기 (개발)", robots: { index: false } };
}

/**
 * 개발 전용: `(app)` 셸 안 오류 화면 미리보기(스냅샷용). production 빌드에서는 404다.
 * 서버 컴포넌트라 함수(onRetry)를 넘길 수 없어 "다시 시도" 버튼은 보이지 않는다(실제 오류 경계에서는 보인다).
 */
export default function ShellErrorPreview() {
  assertDevOnly();
  return (
    <AppShell>
      <AppErrorView />
    </AppShell>
  );
}

import type { Metadata } from "next";
import { AppShell } from "@/components/kit/AppShell";
import { LoadingState } from "@/components/kit/LoadingState";
import { assertDevOnly } from "../../../dev-only";

export function generateMetadata(): Metadata {
  assertDevOnly();
  return { title: "셸 로딩 미리보기 (개발)", robots: { index: false } };
}

/** 개발 전용: `(app)` 셸 안 로딩 상태 미리보기(스냅샷용). production 빌드에서는 404다. */
export default function ShellLoadingPreview() {
  assertDevOnly();
  return (
    <AppShell>
      <LoadingState rows={4} className="max-w-2xl" />
    </AppShell>
  );
}

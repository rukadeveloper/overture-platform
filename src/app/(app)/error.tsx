"use client";

import { useEffect } from "react";
import { AppErrorView } from "@/components/kit/AppErrorView";

export type AppErrorPageProps = {
  /** 던져진 값. 서버 컴포넌트에서 온 오류는 Error, 클라이언트 오류는 그대로(Next 16 error.md) */
  error: unknown;
  /** Next 16.3+ 안정 prop. 경계 안을 다시 불러와 그린다(Next 16 error.md 「retry」) */
  retry: () => void;
};

/** `(app)` 그룹 오류 경계 — 셸(헤더·주 메뉴)은 남기고 본문만 오류 화면으로 바꾼다. */
export default function AppError({ error, retry }: AppErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <AppErrorView onRetry={retry} />;
}

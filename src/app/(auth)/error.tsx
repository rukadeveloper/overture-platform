"use client";

import { useEffect } from "react";
import { AppErrorView } from "@/components/kit/AppErrorView";

export type AuthErrorPageProps = {
  /** 던져진 값. 서버 컴포넌트에서 온 오류는 Error, 클라이언트는 던진 값 그대로(Next 16 error.md) */
  error: unknown;
  /** Next 16.3+ 안정 prop. 경계 안을 다시 불러와 그린다 */
  retry: () => void;
};

/** `(auth)` 그룹 오류 경계 — 가입 셸(헤더)은 남기고 본문만 오류 화면으로 바꾼다. `(app)/error.tsx`와 같은 형태. */
export default function AuthError({ error, retry }: AuthErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <AppErrorView onRetry={retry} />;
}

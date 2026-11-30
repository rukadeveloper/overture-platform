import type { ReactNode } from "react";
import { AppShell } from "@/components/kit/AppShell";

/** 로그인 뒤 화면 공통 셸(헤더 + 주 메뉴). 토큰 라우트(/gift, /kit/[token])는 이 그룹 밖이라 셸을 쓰지 않는다. */
export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <AppShell>{children}</AppShell>;
}

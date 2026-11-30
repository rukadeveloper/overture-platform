"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import type { ReactNode } from "react";
import { getQueryClient } from "@/lib/query-client";

export type ProvidersProps = Readonly<{
  children: ReactNode;
}>;

/** 앱 전역 클라이언트 Provider. layout.tsx가 모든 페이지를 감싼다. */
export function Providers({ children }: ProvidersProps) {
  // useState로 만들지 않는다: 이 컴포넌트와 suspend하는 코드 사이에 Suspense 경계가 없으면
  // 첫 렌더가 버려질 때 state도 함께 버려진다. 브라우저 싱글턴은 getQueryClient()가 보장한다.
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* NODE_ENV가 development가 아니면 패키지가 null 컴포넌트로 바꾼다(production 번들 제외). */}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

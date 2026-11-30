import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { makeQueryClient } from "@/lib/query-client";

/*
 * 테스트 전용 QueryClientProvider. 제품 코드에서 import하지 않는다.
 * 테스트마다 새 클라이언트(캐시가 테스트 사이에 새지 않음) + 재시도 끔(오류 경로를 바로 확인).
 * 두 도메인 이상이 쓸 예정이라 lib에 둔다.
 */

export type QueryWrapper = {
  client: QueryClient;
  wrapper: ({ children }: { children: ReactNode }) => ReactNode;
};

export function createQueryWrapper(): QueryWrapper {
  const client = makeQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    queries: { ...defaults.queries, retry: false },
    mutations: { ...defaults.mutations, retry: false },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

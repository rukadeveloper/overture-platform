import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { fetchSession } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { SessionResponse } from "@/features/auth/schemas/auth";

/**
 * 현재 세션(서버 상태의 유일한 창구 — Zustand에 복사하지 않는다).
 * 비로그인(401)은 오류가 아니라 data: null. staleTime·retry는 query-client.ts 기본값.
 */
export function useSessionQuery(): UseQueryResult<SessionResponse | null> {
  return useQuery({
    queryKey: authKeys.session(),
    queryFn: ({ signal }) => fetchSession(signal),
  });
}

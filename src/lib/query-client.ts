import { environmentManager, QueryClient } from "@tanstack/react-query";
import { ApiError, ApiSchemaError, FetcherUsageError } from "@/lib/fetcher";

/** 첫 실패 뒤 최대 재시도 횟수(요청은 최대 3번). */
const MAX_RETRIES = 2;

/**
 * React Query `retry` 판단.
 * - ApiSchemaError: 계약 불일치는 재시도해도 같다 → false
 * - FetcherUsageError: 호출 코드의 잘못(예: GET에 json 본문)이라 재시도해도 같다 → false
 * - ApiError 400~499: 요청 자체의 문제 → false. 단 408(시간 초과)·429(요청 과다)는 재시도
 * - 그 외(5xx, 네트워크 TypeError): failureCount < 2
 *
 * failureCount는 React Query가 넘기는 "지금까지 재시도한 횟수"다(첫 실패 때 0).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiSchemaError) return false;
  if (error instanceof FetcherUsageError) return false;
  if (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  ) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // SSR 직후 클라이언트에서 바로 다시 요청하지 않도록 0보다 크게 둔다.
        staleTime: 60_000,
        retry: shouldRetry,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * TanStack Query의 Next App Router 가이드 패턴.
 * - 서버: 호출마다 새 인스턴스 — 요청(사용자) 간 캐시가 섞이지 않게
 * - 브라우저: 모듈 단위 싱글턴 — Suspense로 다시 렌더될 때 캐시를 잃지 않게
 */
export function getQueryClient(): QueryClient {
  // isServer 상수는 5.x에서 deprecated → environmentManager.isServer()를 쓴다.
  if (environmentManager.isServer()) {
    return makeQueryClient();
  }
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

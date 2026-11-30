import type { z } from "zod";
import { env } from "@/lib/env";

/**
 * 기본 URL(끝 슬래시 제거됨) + path. 슬래시가 겹치지 않는다.
 * 운영 빌드에서 기본 URL을 설정하지 않았으면(env가 null) FetcherUsageError를 던진다 —
 * localhost로 조용히 요청하지 않고, 설정 누락이라 재시도하지 않는다(query-client.ts shouldRetry).
 */
export function buildApiUrl(path: `/${string}`): string {
  const base = env.NEXT_PUBLIC_API_BASE_URL;
  if (base === null) {
    throw new FetcherUsageError(
      "API 기본 URL(NEXT_PUBLIC_API_BASE_URL)이 설정되지 않았습니다",
    );
  }
  return `${base}/${path.replace(/^\/+/, "")}`;
}

/** HTTP 응답이 ok가 아닐 때 던진다. */
export class ApiError extends Error {
  readonly status: number;
  /** JSON이면 파싱한 값, 아니면 text */
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`API 요청 실패 (HTTP ${status})`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export type ApiSchemaIssue = { path: PropertyKey[]; message: string };

/** 응답이 스키마와 맞지 않을 때 던진다. */
export class ApiSchemaError extends Error {
  readonly url: string;
  readonly issues: ReadonlyArray<ApiSchemaIssue>;

  constructor(url: string, issues: ReadonlyArray<ApiSchemaIssue>) {
    super(`API 응답 스키마 불일치: ${url}`);
    this.name = "ApiSchemaError";
    this.url = url;
    this.issues = issues;
  }
}

/**
 * fetcher를 잘못 호출했거나 설정이 빠져 요청을 보낼 수 없을 때 요청 전에 던진다
 * (예: GET에 json 본문, 운영 빌드의 API 기본 URL 누락).
 * 네트워크 오류(TypeError)와 구분되어야 React Query가 재시도하지 않는다(query-client.ts shouldRetry).
 */
export class FetcherUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FetcherUsageError";
  }
}

export type FetcherInit = Omit<RequestInit, "body"> & { json?: unknown };

const NOT_JSON = Symbol("not-json");

/**
 * 목 API가 켜져 있으면 첫 요청 전에 브라우저 MSW worker가 준비될 때까지 기다린다.
 * Provider에서 렌더를 막지 않으므로 hydration 불일치가 없고, 첫 요청이 worker보다 먼저 나가는 경합도 없다.
 */
let mockingReady: Promise<void> | null = null;

function prepareMocking(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve(); // 서버에서는 목을 쓰지 않는다
  if (env.NEXT_PUBLIC_API_MOCKING !== "enabled") return Promise.resolve();
  // 동적 import — 목이 꺼져 있으면 msw 청크를 내려받지 않는다.
  // 실패하면 이 캐시를 비워 다음 요청에서 다시 시도한다. 실패 원인에 따라 결과가 다르다.
  // - 동적 import(청크 로드) 실패: 일시적 네트워크 문제일 수 있으므로 다음 요청에서 import를 다시 시도한다.
  // - startMockWorker 실패: browser.ts가 같은 rejected Promise를 계속 돌려주므로(msw 3은 worker를
  //   다시 시작할 수 없다) 다음 요청도 원래 오류로 실패한다. worker.start()가 다시 불리지는 않는다.
  mockingReady ??= import("@/mocks/browser")
    .then((m) => m.startMockWorker())
    .catch((error: unknown) => {
      mockingReady = null;
      throw error;
    });
  return mockingReady;
}

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return NOT_JSON;
  }
}

function schemaMismatch(
  url: string,
  issues: ReadonlyArray<ApiSchemaIssue>,
): ApiSchemaError {
  // fe-conventions 3절: 콘솔에는 어긋난 경로(issues[].path)를 남긴다.
  // path에 symbol이 섞일 수 있으므로 String으로 바꾼 뒤 잇는다.
  console.error(
    "[api] 응답 스키마 불일치",
    url,
    issues.map((i) => i.path.map(String).join(".")),
  );
  return new ApiSchemaError(url, issues);
}

/**
 * 공용 fetcher. 컴포넌트에서 직접 부르지 않고 features/<domain>/hooks 를 거친다.
 * - 네트워크 오류(TypeError)와 abort(AbortError)는 감싸지 않고 그대로 던진다.
 * - 세션은 백엔드가 설정한 HttpOnly 쿠키다. 인증 헤더·토큰을 붙이지 않고 기본 `credentials: "include"`로
 *   쿠키를 함께 보낸다(API가 다른 origin). 호출자가 credentials를 주면("omit"·"same-origin") 그 값을 쓴다.
 */
export async function fetcher<S extends z.ZodType>(
  path: `/${string}`,
  schema: S,
  init: FetcherInit = {},
): Promise<z.infer<S>> {
  const { json, headers, ...rest } = init;
  const url = buildApiUrl(path);

  const method = (rest.method ?? "GET").toUpperCase();
  if (json !== undefined && (method === "GET" || method === "HEAD")) {
    // fetch는 GET·HEAD 본문에 TypeError를 던지는데, 네트워크 오류와 구분되지 않아 재시도된다.
    throw new FetcherUsageError(
      `json 옵션은 ${method} 요청에 쓸 수 없습니다. method를 POST·PUT·PATCH·DELETE 중 하나로 지정하세요: ${url}`,
    );
  }

  const requestHeaders = new Headers(headers);
  // 호출자가 준 Accept·Content-Type은 덮어쓰지 않는다.
  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  let body: string | undefined;
  if (json !== undefined) {
    body = JSON.stringify(json);
    if (!requestHeaders.has("Content-Type")) {
      requestHeaders.set("Content-Type", "application/json");
    }
  }

  await prepareMocking();

  // rest에 signal이 그대로 들어 있다(React Query 취소용).
  const res = await fetch(url, {
    ...rest,
    credentials: rest.credentials ?? "include",
    headers: requestHeaders,
    body,
  });

  // 본문은 한 번만 읽을 수 있으므로 text로 읽은 뒤 JSON 파싱을 시도한다.
  const text = await res.text();

  if (!res.ok) {
    const parsed = text === "" ? NOT_JSON : parseJsonText(text);
    throw new ApiError(res.status, parsed === NOT_JSON ? text : parsed);
  }

  let data: unknown;
  if (res.status === 204 || text === "") {
    // 본문 없는 응답은 엔드포인트 스키마가 z.undefined()/z.void()로 받는다.
    data = undefined;
  } else {
    data = parseJsonText(text);
    if (data === NOT_JSON) {
      throw schemaMismatch(url, [
        { path: [], message: "응답 본문이 JSON이 아닙니다" },
      ]);
    }
  }

  const result = schema.safeParse(data);
  if (!result.success) {
    throw schemaMismatch(
      url,
      result.error.issues.map((i) => ({ path: i.path, message: i.message })),
    );
  }
  return result.data;
}

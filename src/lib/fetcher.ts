import type { z } from "zod";
import { env } from "@/lib/env";

/** 기본 URL(끝 슬래시 제거됨) + path. 슬래시가 겹치지 않는다. */
export function buildApiUrl(path: `/${string}`): string {
  return `${env.NEXT_PUBLIC_API_BASE_URL}/${path.replace(/^\/+/, "")}`;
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

export type FetcherInit = Omit<RequestInit, "body"> & { json?: unknown };

const NOT_JSON = Symbol("not-json");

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
 * - 인증 헤더는 P2에서 추가한다.
 */
export async function fetcher<S extends z.ZodType>(
  path: `/${string}`,
  schema: S,
  init: FetcherInit = {},
): Promise<z.infer<S>> {
  const { json, headers, ...rest } = init;
  const url = buildApiUrl(path);

  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  let body: string | undefined;
  if (json !== undefined) {
    body = JSON.stringify(json);
    requestHeaders.set("Content-Type", "application/json");
  }

  // rest에 signal이 그대로 들어 있다(React Query 취소용).
  const res = await fetch(url, { ...rest, headers: requestHeaders, body });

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

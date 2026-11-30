import { environmentManager } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  ApiError,
  ApiSchemaError,
  FetcherUsageError,
} from "@/lib/fetcher";
import {
  getQueryClient,
  makeQueryClient,
  shouldRetry,
} from "@/lib/query-client";

describe("shouldRetry", () => {
  it("ApiSchemaError는 재시도하지 않는다", () => {
    expect(shouldRetry(0, new ApiSchemaError("/x", []))).toBe(false);
  });

  it("FetcherUsageError(GET·HEAD에 json 본문 등)는 재시도하지 않는다", () => {
    expect(shouldRetry(0, new FetcherUsageError("잘못된 호출"))).toBe(false);
  });

  it.each([400, 401, 403, 404, 499])("ApiError %i는 재시도하지 않는다", (status) => {
    expect(shouldRetry(0, new ApiError(status, null))).toBe(false);
  });

  it.each([408, 429])("ApiError %i는 재시도 대상이다", (status) => {
    expect(shouldRetry(0, new ApiError(status, null))).toBe(true);
    expect(shouldRetry(1, new ApiError(status, null))).toBe(true);
    expect(shouldRetry(2, new ApiError(status, null))).toBe(false);
  });

  it("ApiError 500은 failureCount 0·1에서 재시도하고 2에서 멈춘다", () => {
    const error = new ApiError(500, "Internal Server Error");
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });

  it("네트워크 오류(TypeError)는 failureCount < 2까지 재시도한다", () => {
    const error = new TypeError("Failed to fetch");
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });
});

describe("makeQueryClient", () => {
  it("호출할 때마다 새 인스턴스를 만든다", () => {
    expect(makeQueryClient()).not.toBe(makeQueryClient());
  });

  it("queries는 staleTime 60초·shouldRetry, mutations는 재시도 없음", () => {
    const defaults = makeQueryClient().getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(60_000);
    expect(defaults.queries?.retry).toBe(shouldRetry);
    expect(defaults.mutations?.retry).toBe(false);
  });
});

describe("getQueryClient", () => {
  it("브라우저(jsdom)에서는 같은 인스턴스를 돌려준다", () => {
    expect(environmentManager.isServer()).toBe(false);
    expect(getQueryClient()).toBe(getQueryClient());
  });

  it("서버에서는 호출할 때마다 새 인스턴스를 돌려준다", () => {
    // restoreMocks: true(vitest.config.mts)가 테스트 뒤 원래 판단으로 되돌린다.
    vi.spyOn(environmentManager, "isServer").mockReturnValue(true);
    const a = getQueryClient();
    const b = getQueryClient();
    expect(a).not.toBe(b);
    // 서버 인스턴스는 브라우저 싱글턴과도 다르다.
    vi.mocked(environmentManager.isServer).mockReturnValue(false);
    expect(getQueryClient()).not.toBe(a);
  });
});

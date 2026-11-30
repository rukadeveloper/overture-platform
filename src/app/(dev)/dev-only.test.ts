import { notFound } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assertDevOnly } from "./dev-only";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

describe("assertDevOnly", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    // restoreMocks는 vi.fn의 호출 기록을 지우지 않으므로 직접 지운다.
    vi.clearAllMocks();
  });

  it("production에서는 notFound를 1회 호출해 404로 끝낸다", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(() => assertDevOnly()).toThrow("NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it.each(["development", "test"])("%s에서는 그대로 통과한다", (mode) => {
    vi.stubEnv("NODE_ENV", mode);

    expect(() => assertDevOnly()).not.toThrow();
    expect(notFound).not.toHaveBeenCalled();
  });
});

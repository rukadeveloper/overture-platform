// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { parsePublicEnv } from "@/lib/env";

describe("parsePublicEnv — 정상 입력", () => {
  it("두 값을 모두 지정하면 그대로 파싱한다", () => {
    expect(
      parsePublicEnv({
        NEXT_PUBLIC_API_BASE_URL: "https://api.example.test",
        NEXT_PUBLIC_API_MOCKING: "enabled",
      }),
    ).toEqual({
      NEXT_PUBLIC_API_BASE_URL: "https://api.example.test",
      NEXT_PUBLIC_API_MOCKING: "enabled",
    });
  });

  it("둘 다 undefined면 기본값을 쓴다", () => {
    expect(
      parsePublicEnv({
        NEXT_PUBLIC_API_BASE_URL: undefined,
        NEXT_PUBLIC_API_MOCKING: undefined,
      }),
    ).toEqual({
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
      NEXT_PUBLIC_API_MOCKING: "disabled",
    });
  });

  it("키가 아예 없어도 기본값을 쓴다", () => {
    expect(parsePublicEnv({})).toEqual({
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
      NEXT_PUBLIC_API_MOCKING: "disabled",
    });
  });

  it("빈 문자열이면 기본값을 쓴다", () => {
    expect(
      parsePublicEnv({
        NEXT_PUBLIC_API_BASE_URL: "",
        NEXT_PUBLIC_API_MOCKING: "",
      }),
    ).toEqual({
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
      NEXT_PUBLIC_API_MOCKING: "disabled",
    });
  });

  it("URL 끝 슬래시를 제거한다", () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "http://api.example.test/" })
        .NEXT_PUBLIC_API_BASE_URL,
    ).toBe("http://api.example.test");
    expect(
      parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "http://api.example.test/v1//" })
        .NEXT_PUBLIC_API_BASE_URL,
    ).toBe("http://api.example.test/v1");
  });
});

describe("parsePublicEnv — 비정상 입력", () => {
  it("URL 형식이 아니면 ZodError를 던진다", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "not-a-url" }),
    ).toThrow(ZodError);
  });

  it("http·https가 아닌 프로토콜이면 ZodError를 던진다", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "ftp://x.test" }),
    ).toThrow(ZodError);
  });

  it("MOCKING이 enabled·disabled가 아니면 ZodError를 던진다", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_MOCKING: "yes" })).toThrow(
      ZodError,
    );
  });
});

describe("env 객체", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it(".env.local 등으로 값을 주지 않으면 기본값이다", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", undefined);
    vi.resetModules();
    const { env } = await import("@/lib/env");
    expect(env.NEXT_PUBLIC_API_BASE_URL).toBe("http://localhost:8080");
    expect(env.NEXT_PUBLIC_API_MOCKING).toBe("disabled");
  });

  it("process.env 값을 읽어 검증한다", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test/");
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", "enabled");
    vi.resetModules();
    const { env } = await import("@/lib/env");
    expect(env.NEXT_PUBLIC_API_BASE_URL).toBe("https://api.example.test");
    expect(env.NEXT_PUBLIC_API_MOCKING).toBe("enabled");
  });
});

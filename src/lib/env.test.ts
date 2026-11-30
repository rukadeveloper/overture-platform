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
      NEXT_PUBLIC_AUTH_PROVIDERS: ["x", "discord", "google", "kakao"],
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
      NEXT_PUBLIC_AUTH_PROVIDERS: ["x", "discord", "google", "kakao"],
    });
  });

  it("키가 아예 없어도 기본값을 쓴다", () => {
    expect(parsePublicEnv({})).toEqual({
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
      NEXT_PUBLIC_API_MOCKING: "disabled",
      NEXT_PUBLIC_AUTH_PROVIDERS: ["x", "discord", "google", "kakao"],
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
      NEXT_PUBLIC_AUTH_PROVIDERS: ["x", "discord", "google", "kakao"],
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

  it.each([
    ["인증정보(username·password)", "http://u:p@api.example.test"],
    ["인증정보(username만)", "http://u@api.example.test"],
    ["query", "http://api.example.test/v1?x=1"],
    ["빈 query", "http://api.example.test/v1?"],
    ["hash", "http://api.example.test/v1#top"],
    ["빈 hash", "http://api.example.test/v1#"],
  ])("URL에 %s가 있으면 ZodError를 던진다", (_label, url) => {
    const result = (() => {
      try {
        parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: url });
        return null;
      } catch (e) {
        return e;
      }
    })();
    expect(result).toBeInstanceOf(ZodError);
    // z.url() 형식 오류가 아니라 이 규칙(refine)에 걸렸는지 메시지로 확인한다.
    expect((result as ZodError).issues[0].message).toContain("인증정보");
  });

  it("MOCKING이 enabled·disabled가 아니면 ZodError를 던진다", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_MOCKING: "yes" })).toThrow(
      ZodError,
    );
  });
});

describe("parsePublicEnv — API 기본 URL과 nodeEnv", () => {
  it.each([
    ["키 없음", {}],
    ["undefined", { NEXT_PUBLIC_API_BASE_URL: undefined }],
    ["빈 문자열", { NEXT_PUBLIC_API_BASE_URL: "" }],
  ])(
    "운영(production)에서 값이 없으면(%s) localhost가 아니라 null이다",
    (_label, raw) => {
      expect(
        parsePublicEnv(raw, "production").NEXT_PUBLIC_API_BASE_URL,
      ).toBeNull();
    },
  );

  it("운영에서 값이 없어도 throw하지 않는다(모듈 로드 때 앱이 깨지지 않게)", () => {
    expect(() => parsePublicEnv({}, "production")).not.toThrow();
  });

  it.each(["development", "test", undefined])(
    "운영이 아니면(%s) 값이 없을 때 http://localhost:8080을 쓴다",
    (nodeEnv) => {
      expect(parsePublicEnv({}, nodeEnv).NEXT_PUBLIC_API_BASE_URL).toBe(
        "http://localhost:8080",
      );
    },
  );

  it.each(["production", "development"])(
    "값이 있으면 %s에서도 그 값을 쓴다(끝 슬래시 제거)",
    (nodeEnv) => {
      expect(
        parsePublicEnv(
          { NEXT_PUBLIC_API_BASE_URL: "https://api.example.test/v1/" },
          nodeEnv,
        ).NEXT_PUBLIC_API_BASE_URL,
      ).toBe("https://api.example.test/v1");
    },
  );

  it("운영에서도 형식이 틀린 값은 ZodError를 던진다(null로 숨기지 않는다)", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: "not-a-url" }, "production"),
    ).toThrow(ZodError);
    expect(() =>
      parsePublicEnv(
        { NEXT_PUBLIC_API_BASE_URL: "https://api.example.test?x=1" },
        "production",
      ),
    ).toThrow(ZodError);
  });
});

describe("parsePublicEnv — NEXT_PUBLIC_AUTH_PROVIDERS", () => {
  const ALL = ["x", "discord", "google", "kakao"];

  it.each([
    ["미설정(키 없음)", {}],
    ["undefined", { NEXT_PUBLIC_AUTH_PROVIDERS: undefined }],
    ["빈 문자열", { NEXT_PUBLIC_AUTH_PROVIDERS: "" }],
    ["공백뿐", { NEXT_PUBLIC_AUTH_PROVIDERS: "   " }],
  ])("%s이면 4종 전부다", (_label, raw) => {
    expect(parsePublicEnv(raw).NEXT_PUBLIC_AUTH_PROVIDERS).toEqual(ALL);
  });

  it("앞뒤 공백을 지우고 중복을 없앤다(처음 순서 유지)", () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_AUTH_PROVIDERS: " kakao , google ,kakao" })
        .NEXT_PUBLIC_AUTH_PROVIDERS,
    ).toEqual(["kakao", "google"]);
  });

  it("빈 조각은 무시한다", () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_AUTH_PROVIDERS: ",discord,, ,x," })
        .NEXT_PUBLIC_AUTH_PROVIDERS,
    ).toEqual(["discord", "x"]);
  });

  it("알 수 없는 id도 형식만 맞으면 통과한다(거르기는 features/auth)", () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_AUTH_PROVIDERS: "google,line" })
        .NEXT_PUBLIC_AUTH_PROVIDERS,
    ).toEqual(["google", "line"]);
  });

  it.each([
    ["대문자", "Kakao"],
    ["쉼표가 아닌 구분자", "x;y"],
    ["숫자", "x2"],
    ["하이픈", "kakao-talk"],
  ])("%s(%s)가 있으면 ZodError를 던진다", (_label, value) => {
    const error = (() => {
      try {
        parsePublicEnv({ NEXT_PUBLIC_AUTH_PROVIDERS: value });
        return null;
      } catch (e) {
        return e;
      }
    })();
    expect(error).toBeInstanceOf(ZodError);
    expect((error as ZodError).issues[0].message).toContain(
      "NEXT_PUBLIC_AUTH_PROVIDERS",
    );
  });

  it("쉼표만 있어 id가 하나도 없으면 ZodError를 던진다", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_AUTH_PROVIDERS: " , ," }),
    ).toThrow(ZodError);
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
    vi.stubEnv("NEXT_PUBLIC_AUTH_PROVIDERS", undefined);
    vi.resetModules();
    const { env } = await import("@/lib/env");
    expect(env.NEXT_PUBLIC_API_BASE_URL).toBe("http://localhost:8080");
    expect(env.NEXT_PUBLIC_API_MOCKING).toBe("disabled");
    expect(env.NEXT_PUBLIC_AUTH_PROVIDERS).toEqual([
      "x",
      "discord",
      "google",
      "kakao",
    ]);
  });

  it("process.env 값을 읽어 검증한다", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test/");
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", "enabled");
    vi.stubEnv("NEXT_PUBLIC_AUTH_PROVIDERS", "kakao,google");
    vi.resetModules();
    const { env } = await import("@/lib/env");
    expect(env.NEXT_PUBLIC_API_BASE_URL).toBe("https://api.example.test");
    expect(env.NEXT_PUBLIC_API_MOCKING).toBe("enabled");
    expect(env.NEXT_PUBLIC_AUTH_PROVIDERS).toEqual(["kakao", "google"]);
  });

  it("운영(NODE_ENV=production)에서 기본 URL이 없으면 모듈 로드는 성공하고 값은 null이다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", undefined);
    vi.resetModules();
    const { env } = await import("@/lib/env");
    expect(env.NEXT_PUBLIC_API_BASE_URL).toBeNull();
  });
});

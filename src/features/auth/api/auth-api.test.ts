// @vitest-environment node
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import {
  deleteSession,
  fetchSession,
  loginStartUrl,
  mockSignIn,
  postBirthYear,
  postNickname,
  readAuthErrorCode,
} from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { BirthYearRequest } from "@/features/auth/schemas/auth";
import { ApiError, ApiSchemaError, buildApiUrl } from "@/lib/fetcher";
import { server } from "@/mocks/node";

// 기능 3(목 핸들러) 전이라 테스트마다 server.use로 핸들러를 넣는다(onUnhandledFrame: "error").

const sessionBody = (overrides: Record<string, unknown> = {}) => ({
  user: {
    id: "usr_mock_discord",
    provider: "discord",
    nickname: "새벽컷",
    onboarding: "complete",
    protection: { isMinor: false },
    ...overrides,
  },
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("authKeys", () => {
  it("session 키는 auth 아래에 있다(무효화 범위)", () => {
    expect(authKeys.all).toEqual(["auth"]);
    expect(authKeys.session()).toEqual(["auth", "session"]);
  });
});

describe("fetchSession", () => {
  it("200이면 파싱된 세션을 돌려주고, 모르는 키는 버린다", async () => {
    server.use(
      http.get(buildApiUrl("/auth/session"), () =>
        HttpResponse.json({ user: { ...sessionBody().user, phone: "x" } }),
      ),
    );
    const session = await fetchSession();
    expect(session).toEqual(sessionBody());
  });

  it("401이면 오류가 아니라 null(비로그인)", async () => {
    server.use(
      http.get(buildApiUrl("/auth/session"), () =>
        HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 }),
      ),
    );
    await expect(fetchSession()).resolves.toBeNull();
  });

  it("500이면 ApiError를 그대로 던진다", async () => {
    server.use(
      http.get(buildApiUrl("/auth/session"), () =>
        HttpResponse.text("down", { status: 500 }),
      ),
    );
    const error = await fetchSession().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });

  it("403도 null로 바꾸지 않는다(401만 비로그인)", async () => {
    server.use(
      http.get(buildApiUrl("/auth/session"), () =>
        HttpResponse.json({ code: "UNDER_MIN_AGE" }, { status: 403 }),
      ),
    );
    await expect(fetchSession()).rejects.toBeInstanceOf(ApiError);
  });

  it("스키마 불일치(needs_birth_year인데 isMinor false)면 ApiSchemaError", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get(buildApiUrl("/auth/session"), () =>
        HttpResponse.json(
          sessionBody({ onboarding: "needs_birth_year", nickname: null, protection: { isMinor: false } }),
        ),
      ),
    );
    await expect(fetchSession()).rejects.toBeInstanceOf(ApiSchemaError);
  });

  it("signal을 fetch까지 넘기고, 쿠키 세션이라 credentials는 include다", async () => {
    server.use(
      http.get(buildApiUrl("/auth/session"), () => HttpResponse.json(sessionBody())),
    );
    const spy = vi.spyOn(globalThis, "fetch");
    const controller = new AbortController();
    await fetchSession(controller.signal);
    const [input, init] = spy.mock.calls[0];
    const request = new Request(input, init);
    expect(init?.signal).toBe(controller.signal);
    expect(request.credentials).toBe("include");
    expect(request.method).toBe("GET");
  });
});

describe("postBirthYear", () => {
  it("POST /onboarding/birth-year로 { birthYear }를 보내고 세션을 돌려준다", async () => {
    let received: unknown;
    server.use(
      http.post(buildApiUrl("/onboarding/birth-year"), async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(sessionBody({ onboarding: "needs_nickname", nickname: null }));
      }),
    );
    const session = await postBirthYear({ birthYear: 2001 });
    expect(received).toEqual({ birthYear: 2001 });
    expect(session.user.onboarding).toBe("needs_nickname");
  });

  it("정의 밖 키(phone)가 있으면 요청을 보내지 않고 ZodError", async () => {
    let requested = false;
    server.use(
      http.post(buildApiUrl("/onboarding/birth-year"), () => {
        requested = true;
        return HttpResponse.json(sessionBody());
      }),
    );
    const body = { birthYear: 2001, phone: "x" } as unknown as BirthYearRequest;
    await expect(postBirthYear(body)).rejects.toBeInstanceOf(ZodError);
    expect(requested).toBe(false);
  });

  it("403 UNDER_MIN_AGE는 ApiError로 오고 readAuthErrorCode로 읽힌다", async () => {
    server.use(
      http.post(buildApiUrl("/onboarding/birth-year"), () =>
        HttpResponse.json({ code: "UNDER_MIN_AGE" }, { status: 403 }),
      ),
    );
    const error = await postBirthYear({ birthYear: 2013 }).catch((e: unknown) => e);
    expect(readAuthErrorCode(error)).toBe("UNDER_MIN_AGE");
  });
});

describe("postNickname", () => {
  it("앞뒤 공백을 지운 닉네임을 보낸다", async () => {
    let received: unknown;
    server.use(
      http.post(buildApiUrl("/onboarding/nickname"), async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(sessionBody());
      }),
    );
    const session = await postNickname({ nickname: " 새벽컷 " });
    expect(received).toEqual({ nickname: "새벽컷" });
    expect(session.user.nickname).toBe("새벽컷");
  });

  it("409 NICKNAME_TAKEN은 readAuthErrorCode로 읽힌다", async () => {
    server.use(
      http.post(buildApiUrl("/onboarding/nickname"), () =>
        HttpResponse.json({ code: "NICKNAME_TAKEN" }, { status: 409 }),
      ),
    );
    const error = await postNickname({ nickname: "새벽컷" }).catch((e: unknown) => e);
    expect(readAuthErrorCode(error)).toBe("NICKNAME_TAKEN");
  });
});

describe("deleteSession", () => {
  it("DELETE /auth/session 204면 undefined", async () => {
    let method = "";
    server.use(
      http.delete(buildApiUrl("/auth/session"), ({ request }) => {
        method = request.method;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await expect(deleteSession()).resolves.toBeUndefined();
    expect(method).toBe("DELETE");
  });
});

describe("mockSignIn", () => {
  it("POST /__mock/auth/sign-in으로 { provider }를 보낸다", async () => {
    let received: unknown;
    server.use(
      http.post(buildApiUrl("/__mock/auth/sign-in"), async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          sessionBody({
            id: "usr_mock_kakao",
            provider: "kakao",
            onboarding: "needs_birth_year",
            nickname: null,
            protection: { isMinor: true },
          }),
        );
      }),
    );
    const session = await mockSignIn("kakao");
    expect(received).toEqual({ provider: "kakao" });
    expect(session.user.protection.isMinor).toBe(true);
  });
});

describe("loginStartUrl", () => {
  it("백엔드 시작 경로에 return_to(콜백 주소)를 인코딩해 붙인다", () => {
    expect(loginStartUrl("kakao", "http://localhost:3000")).toBe(
      `${buildApiUrl("/auth/kakao/start")}?return_to=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fcallback`,
    );
  });

  it("return_to는 쿼리 하나로 온전히 되돌려 읽힌다", () => {
    const url = new URL(loginStartUrl("x", "https://overture.example"));
    expect(url.pathname.endsWith("/auth/x/start")).toBe(true);
    expect([...url.searchParams.keys()]).toEqual(["return_to"]);
    expect(url.searchParams.get("return_to")).toBe("https://overture.example/auth/callback");
  });

  it.each([
    ["경로가 붙은 주소", "http://localhost:3000/home"],
    ["끝 슬래시", "http://localhost:3000/"],
    ["쿼리를 끼워 넣은 주소", "http://localhost:3000?x=1&return_to=https://evil.example"],
    ["URL이 아님", "localhost:3000"],
    ["빈 문자열", ""],
  ])("origin에 %s를 넘기면 RangeError", (_label, origin) => {
    expect(() => loginStartUrl("google", origin)).toThrow(RangeError);
  });
});

describe("readAuthErrorCode", () => {
  it("ApiError + 올바른 본문이면 code", () => {
    expect(readAuthErrorCode(new ApiError(422, { code: "INVALID_BIRTH_YEAR", message: "x" }))).toBe(
      "INVALID_BIRTH_YEAR",
    );
  });

  it.each([
    ["ApiError + 모르는 code", new ApiError(400, { code: "SOMETHING" })],
    ["ApiError + 문자열 본문", new ApiError(500, "Internal Server Error")],
    ["일반 Error", new Error("x")],
    ["값이 아닌 것", null],
  ])("%s이면 null", (_label, error) => {
    expect(readAuthErrorCode(error)).toBeNull();
  });
});

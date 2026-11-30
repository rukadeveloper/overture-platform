// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  deleteSession,
  fetchSession,
  mockSignIn,
  postBirthYear,
  postNickname,
} from "@/features/auth/api/auth-api";
import {
  authErrorBodySchema,
  sessionResponseSchema,
  type AuthErrorBody,
  type BirthYearRequest,
} from "@/features/auth/schemas/auth";
import { ApiError, buildApiUrl, fetcher } from "@/lib/fetcher";
import { getSessionAccount } from "@/mocks/auth/db";
import { createAuthHandlers, MOCK_TAKEN_NICKNAME } from "@/mocks/auth/handlers";
import { handlers } from "@/mocks/handlers";
import { server } from "@/mocks/node";

// 기준일 고정(결정 2 표와 같은 날). 핸들러는 요청마다 today()를 부른다.
const TODAY = "2026-12-01";
const today = vi.fn(() => TODAY);

beforeEach(() => {
  // 테스트 중간에 기준일을 바꾼 테스트가 실패해도 다음 테스트는 항상 고정 기준일로 시작한다(PR #23 권고 5).
  today.mockImplementation(() => TODAY);
  server.use(...createAuthHandlers({ today }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** 요청을 보내 ApiError면 status와 (authErrorBodySchema로 파싱한) 본문을 돌려준다 */
async function expectAuthError(
  promise: Promise<unknown>,
): Promise<{ status: number; body: AuthErrorBody }> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  const apiError = error as ApiError;
  return { status: apiError.status, body: authErrorBodySchema.parse(apiError.body) };
}

const scenario = (body: Record<string, unknown>) =>
  fetcher("/__mock/auth/scenario", sessionResponseSchema.or(z.undefined()), {
    method: "POST",
    json: body,
  });

/** 새 계정으로 로그인해 needs_birth_year 상태를 만든다 */
const signInNew = (provider: "discord" | "kakao" = "discord") => mockSignIn(provider);

describe("GET /auth/session", () => {
  it("세션이 없으면 401 UNAUTHENTICATED(fetchSession은 null)", async () => {
    const { status, body } = await expectAuthError(
      fetcher("/auth/session", sessionResponseSchema),
    );
    expect(status).toBe(401);
    expect(body.code).toBe("UNAUTHENTICATED");
    await expect(fetchSession()).resolves.toBeNull();
  });

  it("신규 로그인 직후: needs_birth_year, 닉네임 없음, 출생연도를 모르므로 미성년 보호", async () => {
    await signInNew("discord");
    expect(await fetchSession()).toEqual({
      user: {
        id: "usr_mock_discord",
        provider: "discord",
        nickname: null,
        onboarding: "needs_birth_year",
        protection: { isMinor: true },
      },
    });
  });

  it("가입 완료(성인) 시나리오", async () => {
    await scenario({ scenario: "adult", provider: "google" });
    expect(await fetchSession()).toEqual({
      user: {
        id: "usr_mock_google",
        provider: "google",
        nickname: "새벽컷",
        onboarding: "complete",
        protection: { isMinor: false },
      },
    });
  });

  it("isMinor는 요청마다 기준일로 다시 계산한다(해가 바뀌면 바뀜)", async () => {
    await signInNew();
    await postBirthYear({ birthYear: 2007 }); // 2026년 기준 diff 19 → 미성년
    expect((await fetchSession())!.user.protection.isMinor).toBe(true);
    today.mockReturnValue("2027-01-01"); // diff 20 → 성인
    expect((await fetchSession())!.user.protection.isMinor).toBe(false);
  });
});

describe("POST /onboarding/birth-year", () => {
  it.each([
    [1999, false],
    [2008, true], // diff 18
    [2011, true], // diff 15
  ])("%i → 200 needs_nickname, isMinor %s", async (birthYear, isMinor) => {
    await signInNew();
    const session = await postBirthYear({ birthYear });
    expect(session.user.onboarding).toBe("needs_nickname");
    expect(session.user.protection.isMinor).toBe(isMinor);
  });

  it.each([2012, 2013])(
    "%i → 403 UNDER_MIN_AGE, 결정 3 B안: 계정·세션 폐기(이후 세션 401)",
    async (birthYear) => {
      await signInNew("kakao");
      const { status, body } = await expectAuthError(postBirthYear({ birthYear }));
      expect(status).toBe(403);
      expect(body.code).toBe("UNDER_MIN_AGE");

      await expect(fetchSession()).resolves.toBeNull();
      expect(getSessionAccount()).toBeNull();
      // 아무 기록도 남기지 않았으므로 같은 제공자로 다시 로그인하면 새 계정(재시도는 막지 않는다).
      const again = await signInNew("kakao");
      expect(again.user.onboarding).toBe("needs_birth_year");
      expect(again.user.protection.isMinor).toBe(true);
    },
  );

  it.each([2027, 1899])("%i → 422 INVALID_BIRTH_YEAR(계정은 그대로)", async (birthYear) => {
    await signInNew();
    // 1899는 클라이언트 요청 스키마(min 1900)가 먼저 막으므로 서버 판정을 보려고 fetcher로 직접 보낸다.
    const { status, body } = await expectAuthError(
      fetcher("/onboarding/birth-year", sessionResponseSchema, {
        method: "POST",
        json: { birthYear },
      }),
    );
    expect(status).toBe(422);
    expect(body.code).toBe("INVALID_BIRTH_YEAR");
    expect((await fetchSession())!.user.onboarding).toBe("needs_birth_year");
  });

  it.each([
    ["정의 밖 키(phone)", { birthYear: 2001, phone: "x" }],
    ["문자열 연도", { birthYear: "2001" }],
    ["본문 없음", undefined],
  ])("본문이 strict 스키마 위반(%s)이면 422 INVALID_BIRTH_YEAR", async (_label, json) => {
    await signInNew();
    // 클라이언트 검사를 거치지 않고 보낸다(postBirthYear는 보내기 전에 막는다).
    const { status, body } = await expectAuthError(
      fetcher("/onboarding/birth-year", sessionResponseSchema, { method: "POST", json }),
    );
    expect(status).toBe(422);
    expect(body.code).toBe("INVALID_BIRTH_YEAR");
  });

  it("깨진 JSON 본문도 422 INVALID_BIRTH_YEAR", async () => {
    await signInNew();
    // fetcher는 json 옵션만 본문으로 보내므로 fetch를 직접 쓴다.
    const res = await fetch(buildApiUrl("/onboarding/birth-year"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    expect(res.status).toBe(422);
    expect(authErrorBodySchema.parse(await res.json()).code).toBe("INVALID_BIRTH_YEAR");
  });

  it("세션이 없으면 401 UNAUTHENTICATED", async () => {
    const { status, body } = await expectAuthError(postBirthYear({ birthYear: 1999 }));
    expect(status).toBe(401);
    expect(body.code).toBe("UNAUTHENTICATED");
  });

  it.each(["needs_nickname", "adult"] as const)(
    "이미 지난 단계(%s)면 409 ONBOARDING_STATE_MISMATCH",
    async (name) => {
      await scenario({ scenario: name });
      const { status, body } = await expectAuthError(postBirthYear({ birthYear: 1999 }));
      expect(status).toBe(409);
      expect(body.code).toBe("ONBOARDING_STATE_MISMATCH");
    },
  );

  it("가입을 마친 계정(complete)이 2013을 보내면 409이고 계정은 그대로다(차단·폐기 판정을 하지 않음)", async () => {
    await scenario({ scenario: "adult" });
    const before = getSessionAccount();
    const { status, body } = await expectAuthError(postBirthYear({ birthYear: 2013 }));
    expect(status).toBe(409);
    expect(body.code).toBe("ONBOARDING_STATE_MISMATCH");
    expect(getSessionAccount()).toEqual(before);
    expect(await fetchSession()).toMatchObject({
      user: { onboarding: "complete", protection: { isMinor: false } },
    });
  });

  it("기준일을 요청마다 읽는다(모듈 상수가 아님)", async () => {
    await signInNew();
    today.mockClear();
    await postBirthYear({ birthYear: 1999 });
    await fetchSession();
    expect(today.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe("POST /onboarding/nickname", () => {
  beforeEach(async () => {
    await scenario({ scenario: "needs_nickname" });
  });

  it("needs_nickname에서 { nickname } → 200 complete, 다듬은 닉네임 저장", async () => {
    const session = await postNickname({ nickname: " 새벽컷 " });
    expect(session.user).toMatchObject({ nickname: "새벽컷", onboarding: "complete" });
    expect((await fetchSession())!.user.nickname).toBe("새벽컷");
  });

  it("조합형 한글은 NFC로 저장한다(FE와 같은 nicknameSchema)", async () => {
    const decomposed = String.fromCodePoint(0x1100, 0x1161, 0x1102, 0x1161);
    const session = await postNickname({ nickname: decomposed });
    expect(session.user.nickname).toBe(String.fromCodePoint(0xac00, 0xb098));
  });

  it('"가" → 422 INVALID_NICKNAME + FE와 같은 문구', async () => {
    const { status, body } = await expectAuthError(
      fetcher("/onboarding/nickname", sessionResponseSchema, {
        method: "POST",
        json: { nickname: "가" },
      }),
    );
    expect(status).toBe(422);
    expect(body).toEqual({ code: "INVALID_NICKNAME", message: "닉네임은 2자 이상이에요" });
  });

  it.each([
    ["한글 채움 문자", String.fromCodePoint(0x3164, 0x3164)],
    ["폭 없는 공백", `가${String.fromCodePoint(0x200b)}나`],
    ["짝 없는 서로게이트", `가${String.fromCharCode(0xd800)}나`],
  ])("보이지 않는 문자(%s)는 422 INVALID_NICKNAME", async (_label, nickname) => {
    const { status, body } = await expectAuthError(
      fetcher("/onboarding/nickname", sessionResponseSchema, { method: "POST", json: { nickname } }),
    );
    expect(status).toBe(422);
    expect(body).toEqual({ code: "INVALID_NICKNAME", message: "닉네임에 쓸 수 없는 문자가 있어요" });
  });

  it("정의 밖 키(realName)는 422 INVALID_NICKNAME", async () => {
    const { status } = await expectAuthError(
      fetcher("/onboarding/nickname", sessionResponseSchema, {
        method: "POST",
        json: { nickname: "새벽컷", realName: "x" },
      }),
    );
    expect(status).toBe(422);
  });

  it(`예약값 "${MOCK_TAKEN_NICKNAME}" → 409 NICKNAME_TAKEN(상태 유지)`, async () => {
    const { status, body } = await expectAuthError(postNickname({ nickname: MOCK_TAKEN_NICKNAME }));
    expect(status).toBe(409);
    expect(body.code).toBe("NICKNAME_TAKEN");
    expect((await fetchSession())!.user.onboarding).toBe("needs_nickname");
  });

  it("needs_birth_year 상태면 409 ONBOARDING_STATE_MISMATCH", async () => {
    await scenario({ scenario: "new" });
    const { status, body } = await expectAuthError(postNickname({ nickname: "새벽컷" }));
    expect(status).toBe(409);
    expect(body.code).toBe("ONBOARDING_STATE_MISMATCH");
  });

  it("세션이 없으면 401", async () => {
    await scenario({ scenario: "anonymous" });
    const { status } = await expectAuthError(postNickname({ nickname: "새벽컷" }));
    expect(status).toBe(401);
  });
});

describe("DELETE /auth/session", () => {
  it("로그인 상태에서 204, 이후 세션 없음(계정은 남아 같은 제공자로 다시 들어오면 이어서)", async () => {
    await scenario({ scenario: "adult" });
    await expect(deleteSession()).resolves.toBeUndefined();
    await expect(fetchSession()).resolves.toBeNull();
    const again = await mockSignIn("discord");
    expect(again.user.onboarding).toBe("complete");
  });

  it("세션이 없어도 204", async () => {
    await expect(deleteSession()).resolves.toBeUndefined();
  });
});

describe("POST /__mock/auth/sign-in", () => {
  it("같은 제공자로 두 번 로그인하면 같은 id", async () => {
    const first = await mockSignIn("kakao");
    const second = await mockSignIn("kakao");
    expect(first.user.id).toBe("usr_mock_kakao");
    expect(second.user.id).toBe(first.user.id);
  });

  it("다른 제공자는 다른 계정", async () => {
    const kakao = await mockSignIn("kakao");
    const x = await mockSignIn("x");
    expect(x.user.id).not.toBe(kakao.user.id);
    expect((await fetchSession())!.user.provider).toBe("x");
  });

  it("알 수 없는 제공자·정의 밖 키는 400(요청을 거부)", async () => {
    for (const json of [{ provider: "line" }, { provider: "kakao", phone: "x" }]) {
      const error = await fetcher("/__mock/auth/sign-in", sessionResponseSchema, {
        method: "POST",
        json,
      }).catch((e: unknown) => e);
      expect((error as ApiError).status).toBe(400);
    }
  });
});

describe("POST /__mock/auth/scenario", () => {
  it('"minor" → complete, isMinor true', async () => {
    const session = await scenario({ scenario: "minor" });
    expect(session).toMatchObject({ user: { onboarding: "complete", protection: { isMinor: true } } });
  });

  it('"adult" → complete, isMinor false / "needs_nickname" → 성인 출생연도로 needs_nickname', async () => {
    expect(await scenario({ scenario: "adult" })).toMatchObject({
      user: { onboarding: "complete", protection: { isMinor: false } },
    });
    expect(await scenario({ scenario: "needs_nickname" })).toMatchObject({
      user: { onboarding: "needs_nickname", nickname: null, protection: { isMinor: false } },
    });
  });

  it('"new"는 기존 계정을 지우고 needs_birth_year로 시작한다', async () => {
    await scenario({ scenario: "adult" });
    expect(await scenario({ scenario: "new" })).toMatchObject({
      user: { onboarding: "needs_birth_year", nickname: null, protection: { isMinor: true } },
    });
  });

  it('"anonymous" → 204, 세션 없음', async () => {
    await scenario({ scenario: "adult" });
    await expect(scenario({ scenario: "anonymous" })).resolves.toBeUndefined();
    await expect(fetchSession()).resolves.toBeNull();
  });

  it("시나리오는 기준일에서 출생연도를 거꾸로 잡아 몇 년 뒤에도 뜻이 같다", async () => {
    today.mockReturnValue("2040-06-01");
    expect((await scenario({ scenario: "minor" }))!.user.protection.isMinor).toBe(true);
    expect((await scenario({ scenario: "adult" }))!.user.protection.isMinor).toBe(false);
  });

  it("알 수 없는 시나리오는 400", async () => {
    const error = await scenario({ scenario: "teen" }).catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(400);
  });
});

describe("등록된 기본 핸들러(src/mocks/handlers.ts)", () => {
  it("인증 핸들러가 들어 있고, server.use 없이도 세션 요청에 응답한다", async () => {
    server.resetHandlers(); // 위 beforeEach의 고정 기준일 핸들러를 빼고 기본 목록만
    expect(handlers.length).toBeGreaterThanOrEqual(6);
    await expect(fetchSession()).resolves.toBeNull();
    await mockSignIn("google");
    const body: BirthYearRequest = { birthYear: 1990 };
    const session = await postBirthYear(body);
    expect(session.user.protection.isMinor).toBe(false);
  });

  it("테스트(Node)에서는 지연 없이 응답한다", async () => {
    server.resetHandlers();
    const started = performance.now();
    await fetchSession();
    expect(performance.now() - started).toBeLessThan(300);
  });
});

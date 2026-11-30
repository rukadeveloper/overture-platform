import { delay, http, HttpResponse, type RequestHandler } from "msw";
import { z } from "zod";
import {
  authErrorBodySchema,
  authProviderSchema,
  birthYearRequestSchema,
  mockSignInRequestSchema,
  nicknameRequestSchema,
  sessionResponseSchema,
  type AuthErrorCode,
} from "@/features/auth/schemas/auth";
import { judgeBirthYear } from "@/mocks/auth/age-policy";
import {
  applyScenario,
  deleteSessionAccount,
  getSessionAccount,
  mockScenarioSchema,
  signIn,
  signOut,
  toSessionUser,
  updateAccount,
  type MockAccount,
} from "@/mocks/auth/db";
import { buildApiUrl } from "@/lib/fetcher";

/*
 * 인증 MSW 핸들러(백엔드 가정 계약의 대역 — ARCHITECTURE 「P2 결정 기록」 결정 1·2·3).
 * - 요청 본문은 기능 2의 strict 스키마로 검사한다(목도 같은 계약).
 * - 응답은 sessionResponseSchema·authErrorBodySchema로 만든다(계약 밖 응답을 보내지 않는다).
 * - 연령 판정 기준일은 요청을 처리할 때 options.today()로 얻는다(모듈 상수로 잡지 않는다 — 렌더가 아님).
 */

/** UI 경로(NICKNAME_TAKEN) 확인용 목 전용 예약 닉네임 */
export const MOCK_TAKEN_NICKNAME = "이미있는닉";

/** 개발 패널(기능 7)의 시나리오 전환 요청 */
export const mockScenarioRequestSchema = z.strictObject({
  scenario: mockScenarioSchema,
  provider: authProviderSchema.optional(),
});

export type AuthHandlerOptions = {
  /** 서울 날짜 "YYYY-MM-DD". 요청마다 부른다 */
  today: () => string;
  /** 응답 지연(ms). 브라우저 worker에서 로딩 상태를 눈으로 보려고 쓴다. 기본 0(테스트) */
  latencyMs?: number;
};

function authError(status: number, code: AuthErrorCode, message?: string) {
  return HttpResponse.json(authErrorBodySchema.parse({ code, message }), { status });
}

function sessionOk(account: MockAccount, today: string) {
  return HttpResponse.json(sessionResponseSchema.parse({ user: toSessionUser(account, today) }));
}

/** 본문 JSON. 깨진 JSON이면 undefined(스키마 검사에서 걸린다) */
async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export function createAuthHandlers(options: AuthHandlerOptions): RequestHandler[] {
  const { today, latencyMs = 0 } = options;
  const wait = () => (latencyMs > 0 ? delay(latencyMs) : Promise.resolve());

  return [
    http.get(buildApiUrl("/auth/session"), async () => {
      await wait();
      const account = getSessionAccount();
      if (!account) return authError(401, "UNAUTHENTICATED");
      return sessionOk(account, today());
    }),

    http.post(buildApiUrl("/onboarding/birth-year"), async ({ request }) => {
      await wait();
      const account = getSessionAccount();
      if (!account) return authError(401, "UNAUTHENTICATED");
      const body = birthYearRequestSchema.safeParse(await readJson(request));
      if (!body.success) return authError(422, "INVALID_BIRTH_YEAR");
      if (account.onboarding !== "needs_birth_year") {
        return authError(409, "ONBOARDING_STATE_MISMATCH");
      }
      const date = today();
      const judgement = judgeBirthYear(body.data.birthYear, date);
      if (judgement.result === "invalid") return authError(422, "INVALID_BIRTH_YEAR");
      if (judgement.result === "under_min_age") {
        // 결정 3 B안: 계정·소셜 식별자·세션을 폐기하고 아무것도 남기지 않는다.
        deleteSessionAccount();
        return authError(403, "UNDER_MIN_AGE");
      }
      const updated = updateAccount({
        birthYear: body.data.birthYear,
        onboarding: "needs_nickname",
      });
      return sessionOk(updated, date);
    }),

    http.post(buildApiUrl("/onboarding/nickname"), async ({ request }) => {
      await wait();
      const account = getSessionAccount();
      if (!account) return authError(401, "UNAUTHENTICATED");
      // 닉네임 규칙(NFC·길이·금지 문자)은 FE와 같은 nicknameSchema로 판정한다.
      const body = nicknameRequestSchema.safeParse(await readJson(request));
      if (!body.success) {
        return authError(422, "INVALID_NICKNAME", body.error.issues[0]?.message);
      }
      if (account.onboarding !== "needs_nickname") {
        return authError(409, "ONBOARDING_STATE_MISMATCH");
      }
      if (body.data.nickname === MOCK_TAKEN_NICKNAME) {
        return authError(409, "NICKNAME_TAKEN");
      }
      const updated = updateAccount({ nickname: body.data.nickname, onboarding: "complete" });
      return sessionOk(updated, today());
    }),

    http.delete(buildApiUrl("/auth/session"), async () => {
      await wait();
      signOut();
      return new HttpResponse(null, { status: 204 });
    }),

    // ── 목 전용(`/__mock/`) ─────────────────────────────────────────
    http.post(buildApiUrl("/__mock/auth/sign-in"), async ({ request }) => {
      await wait();
      const body = mockSignInRequestSchema.safeParse(await readJson(request));
      if (!body.success) return HttpResponse.text("목 로그인 요청 형식이 아닙니다", { status: 400 });
      return sessionOk(signIn(body.data.provider), today());
    }),

    http.post(buildApiUrl("/__mock/auth/scenario"), async ({ request }) => {
      await wait();
      const body = mockScenarioRequestSchema.safeParse(await readJson(request));
      if (!body.success) return HttpResponse.text("목 시나리오 요청 형식이 아닙니다", { status: 400 });
      const date = today();
      applyScenario(body.data.scenario, { today: date, provider: body.data.provider });
      const account = getSessionAccount();
      if (!account) return new HttpResponse(null, { status: 204 });
      return sessionOk(account, date);
    }),
  ];
}

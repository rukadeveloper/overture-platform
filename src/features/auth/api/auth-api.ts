import { z } from "zod";
import {
  authErrorBodySchema,
  birthYearRequestSchema,
  mockSignInRequestSchema,
  nicknameRequestSchema,
  sessionResponseSchema,
  type AuthErrorCode,
  type AuthProvider,
  type BirthYearRequest,
  type NicknameRequest,
  type SessionResponse,
} from "@/features/auth/schemas/auth";
import { ApiError, buildApiUrl, fetcher } from "@/lib/fetcher";

/*
 * 인증 API(가정 계약 — 백엔드 계약이 확정되면 경로·쿼리 이름만 여기서 고친다).
 * 세션은 백엔드의 HttpOnly 쿠키다. fetcher가 기본 credentials: "include"로 쿠키를 보낸다.
 * 컴포넌트에서 직접 부르지 않고 features/auth/hooks를 거친다(fe-conventions 2절).
 */

/** 로그인이 끝나면 백엔드가 돌려보낼 FE 경로(정적 라우트 + 쿼리) */
export const AUTH_CALLBACK_PATH = "/auth/callback";

/** 현재 세션. 비로그인(401)은 오류가 아니라 null */
export async function fetchSession(
  signal?: AbortSignal,
): Promise<SessionResponse | null> {
  try {
    return await fetcher("/auth/session", sessionResponseSchema, { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/**
 * 태어난 해 제출. 보내기 전에 요청 스키마로 검사한다(정의 밖 키가 있으면 ZodError로 reject, 요청을 보내지 않음).
 * async라 검사 오류도 던지지 않고 reject된다(mutation의 onError로 모인다).
 */
export async function postBirthYear(body: BirthYearRequest): Promise<SessionResponse> {
  return fetcher("/onboarding/birth-year", sessionResponseSchema, {
    method: "POST",
    json: birthYearRequestSchema.parse(body),
  });
}

/** 닉네임 제출. 요청 스키마가 앞뒤 공백을 지운 값을 보낸다 */
export async function postNickname(body: NicknameRequest): Promise<SessionResponse> {
  return fetcher("/onboarding/nickname", sessionResponseSchema, {
    method: "POST",
    json: nicknameRequestSchema.parse(body),
  });
}

/** 로그아웃. 204(본문 없음) */
export function deleteSession(): Promise<undefined> {
  return fetcher("/auth/session", z.undefined(), { method: "DELETE" });
}

/**
 * 백엔드 로그인 시작 URL. 외부 이동이라 router가 아니라 window.location.assign으로 쓴다.
 * origin은 `window.location.origin`처럼 경로 없는 출처만 받는다(경로·쿼리가 섞이면 RangeError).
 * 백엔드는 return_to를 허용 목록으로 검사해야 한다(오픈 리다이렉트 방지 — 계약 요구).
 */
export function loginStartUrl(provider: AuthProvider, origin: string): string {
  if (!URL.canParse(origin) || new URL(origin).origin !== origin) {
    throw new RangeError(
      `loginStartUrl의 origin은 경로 없는 출처여야 합니다(예: window.location.origin): ${origin}`,
    );
  }
  const returnTo = `${origin}${AUTH_CALLBACK_PATH}`;
  return `${buildApiUrl(`/auth/${provider}/start`)}?return_to=${encodeURIComponent(returnTo)}`;
}

/** 목 전용(MSW). NEXT_PUBLIC_API_MOCKING=enabled 분기 안에서만 호출한다 */
export async function mockSignIn(provider: AuthProvider): Promise<SessionResponse> {
  return fetcher("/__mock/auth/sign-in", sessionResponseSchema, {
    method: "POST",
    json: mockSignInRequestSchema.parse({ provider }),
  });
}

/** ApiError 본문이 authErrorBodySchema면 code, 아니면 null */
export function readAuthErrorCode(error: unknown): AuthErrorCode | null {
  if (!(error instanceof ApiError)) return null;
  const parsed = authErrorBodySchema.safeParse(error.body);
  return parsed.success ? parsed.data.code : null;
}

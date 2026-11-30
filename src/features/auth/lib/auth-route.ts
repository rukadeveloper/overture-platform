import type { SessionResponse } from "@/features/auth/schemas/auth";

/*
 * 인증 라우팅 판정(순수 함수 — 가드·콜백·온보딩 화면이 공유). 화면 이동은 호출자가 한다.
 * 결정 3 B안: 가입 불가(만 14세 미만)는 출생연도 제출의 403 `UNDER_MIN_AGE`로만 알려지고 그 순간 세션이 사라진다.
 * 그래서 세션에서 차단 화면(/onboarding/blocked)을 판정하는 경우는 없다 — 차단 화면 이동은 태어난 해 단계가 맡는다.
 * FE 가드는 UX용이다. 데이터 보호는 API의 401/403이 한다.
 */

/** onboarded: 가입을 마쳐야 볼 수 있는 앱 화면, onboarding: 가입 진행 화면 */
export type AuthRequirement = "onboarded" | "onboarding";
export type AuthRedirect = "/login" | "/onboarding" | "/home" | null;

/**
 * | 세션                                | onboarded     | onboarding |
 * |-------------------------------------|---------------|------------|
 * | null(비로그인·가입 제한 후 폐기)       | /login        | /login     |
 * | needs_birth_year·needs_nickname     | /onboarding   | null(머묾) |
 * | complete                            | null(통과)     | /home      |
 * complete + onboarding의 "/home"은 호출자가 `consumeNextPath() ?? "/home"`으로 바꾼다.
 */
export function resolveAuthRedirect(
  session: SessionResponse | null,
  requirement: AuthRequirement,
): AuthRedirect {
  if (session === null) return "/login";
  const done = session.user.onboarding === "complete";
  if (requirement === "onboarded") return done ? null : "/onboarding";
  return done ? "/home" : null;
}

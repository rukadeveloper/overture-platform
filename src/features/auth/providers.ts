import {
  AUTH_PROVIDER_IDS,
  type AuthProvider,
} from "@/features/auth/schemas/auth";

export type AuthProviderMeta = { id: AuthProvider; label: string };

/**
 * 버튼 문구(결정 4 A안, 각 가이드 원문 확인 2026-12-01 — DESIGN 1-4).
 * - 카카오: 디자인 가이드 완성형 국문 "카카오 로그인"(다른 문구 불가).
 * - Google: "Continue with Google"의 현지화(가이드가 현지화 허용).
 * - Discord: 버튼 문구 지침 없음 → 다른 버튼과 같은 "…로 계속하기".
 * - X: 가이드 미확인(결정 대기) → 같은 형식의 자리값.
 */
export const AUTH_PROVIDER_META: Record<AuthProvider, AuthProviderMeta> = {
  x: { id: "x", label: "X로 계속하기" },
  discord: { id: "discord", label: "Discord로 계속하기" },
  google: { id: "google", label: "Google로 계속하기" },
  kakao: { id: "kakao", label: "카카오 로그인" },
};

const isAuthProvider = (id: string): id is AuthProvider =>
  (AUTH_PROVIDER_IDS as readonly string[]).includes(id);

/**
 * env 목록(NEXT_PUBLIC_AUTH_PROVIDERS) → 알려진 제공자만, AUTH_PROVIDER_IDS 순서로.
 * 알 수 없는 id가 있거나 목록이 비면 RangeError(설정 오류 — 조용히 버튼을 빼지 않는다).
 */
export function enabledProviders(
  ids: readonly string[],
): readonly AuthProviderMeta[] {
  if (ids.length === 0) {
    throw new RangeError("NEXT_PUBLIC_AUTH_PROVIDERS에 로그인 제공자가 없습니다");
  }
  const unknown = ids.filter((id) => !isAuthProvider(id));
  if (unknown.length > 0) {
    throw new RangeError(
      `NEXT_PUBLIC_AUTH_PROVIDERS에 알 수 없는 제공자가 있습니다: ${unknown.join(", ")} (가능: ${AUTH_PROVIDER_IDS.join(", ")})`,
    );
  }
  const enabled = new Set(ids);
  return AUTH_PROVIDER_IDS.filter((id) => enabled.has(id)).map(
    (id) => AUTH_PROVIDER_META[id],
  );
}

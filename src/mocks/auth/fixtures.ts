import {
  sessionResponseSchema,
  sessionUserSchema,
  type SessionResponse,
  type SessionUser,
} from "@/features/auth/schemas/auth";

/*
 * 테스트·미리보기용 세션 픽스처. 같은 zod 스키마를 거쳐 만든다(fe-conventions 5절 — 목 응답도 계약을 통과).
 * id는 비밀값처럼 보이지 않게 `usr_mock_<provider>`.
 */

/** 기본: 디스코드로 가입을 마친 성인 */
export function mockUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return sessionUserSchema.parse({
    id: "usr_mock_discord",
    provider: "discord",
    nickname: "새벽컷",
    onboarding: "complete",
    protection: { isMinor: false },
    ...overrides,
  });
}

export function mockSession(overrides: Partial<SessionUser> = {}): SessionResponse {
  return sessionResponseSchema.parse({ user: mockUser(overrides) });
}

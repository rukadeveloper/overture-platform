// @vitest-environment node
import { describe, expect, it } from "vitest";
import { resolveAuthRedirect, type AuthRequirement } from "@/features/auth/lib/auth-route";
import { onboardingStatusSchema } from "@/features/auth/schemas/auth";
import { mockSession } from "@/mocks/auth/fixtures";

const needsBirthYear = mockSession({
  onboarding: "needs_birth_year",
  nickname: null,
  protection: { isMinor: true },
});
const needsNickname = mockSession({ onboarding: "needs_nickname", nickname: null });
const complete = mockSession();

describe("resolveAuthRedirect", () => {
  it.each([
    ["비로그인(null)", null, "onboarded", "/login"],
    ["비로그인(null)", null, "onboarding", "/login"],
    ["needs_birth_year", needsBirthYear, "onboarded", "/onboarding"],
    ["needs_birth_year", needsBirthYear, "onboarding", null],
    ["needs_nickname", needsNickname, "onboarded", "/onboarding"],
    ["needs_nickname", needsNickname, "onboarding", null],
    ["complete", complete, "onboarded", null],
    ["complete", complete, "onboarding", "/home"],
  ] as const)("%s + %s → %s", (_label, session, requirement, expected) => {
    expect(resolveAuthRedirect(session, requirement as AuthRequirement)).toBe(expected);
  });

  it("결정 3 B안: 온보딩 상태는 3종뿐이고 세션으로 차단 화면을 판정하지 않는다", () => {
    expect(onboardingStatusSchema.options).toEqual(["needs_birth_year", "needs_nickname", "complete"]);
    const results = new Set<string | null>();
    for (const session of [null, needsBirthYear, needsNickname, complete]) {
      for (const requirement of ["onboarded", "onboarding"] as const) {
        results.add(resolveAuthRedirect(session, requirement));
      }
    }
    expect(results.has("/onboarding/blocked")).toBe(false);
  });
});

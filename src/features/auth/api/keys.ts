/** 인증 도메인 query key 팩토리(fe-conventions 2절). 세션 상태는 이 캐시 하나에만 둔다 */
export const authKeys = {
  all: ["auth"] as const,
  session: () => [...authKeys.all, "session"] as const,
};

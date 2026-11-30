import { useSessionQuery } from "@/features/auth/hooks/use-session-query";

/** 본인 계정의 미성년 보호 상태(P2 완료 조건 ②의 읽기 창구) */
export type ViewerProtection = {
  /** 서버가 알려 준 값인가(false면 아직 모르거나 비로그인) */
  known: boolean;
  /** 미성년으로 보호하는가. 모르면 true(보수적) */
  isMinor: boolean;
};

const UNKNOWN: ViewerProtection = Object.freeze({ known: false, isMinor: true });

/**
 * pending·오류·비로그인 → { known: false, isMinor: true }(모르면 보호), 그 외 → 세션의 protection.isMinor.
 * 판정은 서버가 한 값만 쓴다(FE는 나이를 계산하지 않는다).
 */
export function useMinorProtection(): ViewerProtection {
  const { status, data } = useSessionQuery();
  if (status !== "success" || data === null) return UNKNOWN;
  return { known: true, isMinor: data.user.protection.isMinor };
}

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { postBirthYear, readAuthErrorCode } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { BirthYearRequest, SessionResponse } from "@/features/auth/schemas/auth";

export type BirthYearMutationOptions = {
  /**
   * 403 UNDER_MIN_AGE(가입 불가)일 때 캐시 세션을 null로 바꾸기 **전에** 동기로 한 번 부른다.
   * 화면은 여기서 `router.replace("/onboarding/blocked")`를 한다. mutation 옵션에 두므로
   * 부른 컴포넌트가 그 사이 언마운트돼도 불린다(mutate()의 콜백과 다름 — PR #24 리뷰 권고 1).
   */
  onBlocked?: () => void;
};

export type BirthYearMutationResult = UseMutationResult<
  SessionResponse,
  unknown,
  BirthYearRequest
> & {
  /** 마지막 제출이 403 UNDER_MIN_AGE로 끝났는가 */
  isBlocked: boolean;
  /**
   * 세션이 null이 되어도 "/login"으로 보내지 말아야 하는가(= 제출 중 또는 가입 불가로 끝남).
   * 403 처리 중에는 캐시 세션이 먼저 null이 되고(resolveAuthRedirect → "/login") mutation은 아직 pending이다.
   * 온보딩 화면은 이 값이 true인 동안 "/login" 이동을 보류해야 만 14세 미만이 차단 화면에 도착한다.
   */
  holdsLoginRedirect: boolean;
};

/**
 * 태어난 해 제출.
 * - 성공: 먼저 출발한 세션 요청을 취소하고(늦게 도착한 옛 세션이 덮어쓰지 않게), 서버가 돌려준 최신 세션(isMinor 포함)을
 *   그대로 캐시에 넣는다 — 다시 요청하지 않는다.
 * - 403 UNDER_MIN_AGE(결정 3 B안): onBlocked() → 캐시 세션 null → 다시 확인(401 → null). 서버가 계정·세션을 폐기했다.
 * - 그 밖의 오류(INVALID_BIRTH_YEAR 등): 캐시를 건드리지 않는다.
 */
export function useBirthYearMutation(
  options: BirthYearMutationOptions = {},
): BirthYearMutationResult {
  const queryClient = useQueryClient();
  const { onBlocked } = options;
  const mutation = useMutation({
    mutationFn: postBirthYear,
    onSuccess: async (data) => {
      await queryClient.cancelQueries({ queryKey: authKeys.session() });
      queryClient.setQueryData(authKeys.session(), data);
    },
    onError: async (error) => {
      if (readAuthErrorCode(error) !== "UNDER_MIN_AGE") return;
      // 순서가 중요하다: 차단 화면 이동을 먼저 시작한 뒤 세션을 비운다.
      onBlocked?.();
      queryClient.setQueryData(authKeys.session(), null);
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
  const isBlocked = mutation.isError && readAuthErrorCode(mutation.error) === "UNDER_MIN_AGE";
  return { ...mutation, isBlocked, holdsLoginRedirect: mutation.isPending || isBlocked };
}

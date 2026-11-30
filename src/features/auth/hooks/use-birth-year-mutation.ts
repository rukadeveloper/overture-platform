import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { postBirthYear, readAuthErrorCode } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { BirthYearRequest, SessionResponse } from "@/features/auth/schemas/auth";

/**
 * 태어난 해 제출.
 * - 성공: 서버가 돌려준 최신 세션(isMinor 포함)을 그대로 캐시에 넣는다 — 다시 요청하지 않는다.
 * - 403 UNDER_MIN_AGE(결정 3 B안): 서버가 계정·세션을 폐기했으므로 캐시 세션을 null로 바꾸고 다시 확인한다(401 → null).
 *   차단 화면 이동은 호출자(태어난 해 단계)가 오류 코드를 보고 한다.
 * - 그 밖의 오류(INVALID_BIRTH_YEAR 등): 캐시를 건드리지 않는다.
 */
export function useBirthYearMutation(): UseMutationResult<
  SessionResponse,
  unknown,
  BirthYearRequest
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: postBirthYear,
    onSuccess: (data) => {
      queryClient.setQueryData(authKeys.session(), data);
    },
    onError: async (error) => {
      if (readAuthErrorCode(error) !== "UNDER_MIN_AGE") return;
      queryClient.setQueryData(authKeys.session(), null);
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
}

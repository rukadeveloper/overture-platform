import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { postNickname } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { NicknameRequest, SessionResponse } from "@/features/auth/schemas/auth";

/**
 * 닉네임 제출. 성공하면 먼저 출발한 세션 요청(창 포커스 복귀 등)을 취소한 뒤 서버가 돌려준 세션(complete)을
 * 캐시에 넣는다 — 늦게 도착한 옛 세션(needs_nickname)이 덮어쓰지 않고, 다시 요청하지도 않는다(PR #24 리뷰 권고 2).
 * 실패(INVALID_NICKNAME·NICKNAME_TAKEN·ONBOARDING_STATE_MISMATCH)는 캐시를 건드리지 않는다.
 */
export function useNicknameMutation(): UseMutationResult<
  SessionResponse,
  unknown,
  NicknameRequest
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: postNickname,
    onSuccess: async (data) => {
      await queryClient.cancelQueries({ queryKey: authKeys.session() });
      queryClient.setQueryData(authKeys.session(), data);
    },
  });
}

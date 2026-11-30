import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { postNickname } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import type { NicknameRequest, SessionResponse } from "@/features/auth/schemas/auth";

/**
 * 닉네임 제출. 성공하면 서버가 돌려준 세션(complete)을 캐시에 넣는다(다시 요청하지 않음).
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
    onSuccess: (data) => {
      queryClient.setQueryData(authKeys.session(), data);
    },
  });
}

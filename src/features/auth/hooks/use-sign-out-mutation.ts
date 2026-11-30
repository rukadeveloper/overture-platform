import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { deleteSession } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";

/**
 * 로그아웃.
 * - 성공: 진행 중 요청을 취소하고, 세션을 null로 바꾼 뒤 세션 밖의 캐시(다른 사용자에게 보이면 안 되는 데이터)를 모두 지운다.
 *   계약의 "clear() 후 세션 null"과 결과는 같지만, 세션 query를 지우지 않고 값만 바꿔 이미 화면에 있는
 *   useSessionQuery 구독자(헤더·가드)가 바로 null을 받게 한다(clear()는 구독자에게 알리지 않는다).
 *   mutation 캐시는 지우지 않는다 — 지금 끝나는 이 mutation의 결과(isSuccess)를 화면이 받아야 한다.
 * - 실패: 캐시를 지우지 않는다(서버 세션이 남아 있을 수 있다).
 */
export function useSignOutMutation(): UseMutationResult<undefined, unknown, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteSession(),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.setQueryData(authKeys.session(), null);
      const sessionHash = JSON.stringify(authKeys.session());
      queryClient.removeQueries({
        predicate: (query) => JSON.stringify(query.queryKey) !== sessionHash,
      });
    },
  });
}

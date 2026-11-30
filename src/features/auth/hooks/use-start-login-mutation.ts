import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { loginStartUrl, mockSignIn } from "@/features/auth/api/auth-api";
import { rememberNextPath } from "@/features/auth/lib/next-path";
import { authProviderSchema, type AuthProvider } from "@/features/auth/schemas/auth";
import { env } from "@/lib/env";

/** 목 로그인 뒤 이동할 콜백 주소(실 API는 백엔드가 같은 주소로 돌려보낸다) */
export const mockCallbackPath = (provider: AuthProvider) =>
  `/auth/callback?status=success&provider=${provider}` as const;

/**
 * 뒤로 가기로 bfcache에서 페이지가 되살아나면(pageshow persisted) 끝난다.
 * 실 API 경로는 페이지를 떠나므로 보통 끝나지 않는다(버튼은 loading 유지) — 되돌아온 경우에만 다시 누를 수 있게 한다.
 */
function untilRestoredFromCache(): Promise<void> {
  return new Promise((resolve) => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      window.removeEventListener("pageshow", onPageShow);
      resolve();
    };
    window.addEventListener("pageshow", onPageShow);
  });
}

/**
 * 소셜 로그인 시작. 모든 읽기는 클릭 시점(mutationFn)에 한다 — 렌더 중에 쿼리·location을 읽지 않는다.
 * 1) `/login?next=…`의 next를 검사해 sessionStorage에 남긴다(없거나 위험하면 지난 값도 지운다).
 * 2) 목 모드: 목 로그인 → 콜백 화면으로 router.push(실 API와 같은 지점에서 합류).
 *    실 모드: 백엔드 로그인 시작 URL로 window.location.assign(외부 이동).
 */
export function useStartLoginMutation(): UseMutationResult<void, unknown, AuthProvider> {
  const router = useRouter();
  return useMutation({
    mutationFn: async (requested: AuthProvider) => {
      // 타입 밖 값(설정 실수·any 경유)이 외부 이동 URL에 들어가지 않게 실행 시점에도 검사한다(PR #24 리뷰 권고 8).
      const provider = authProviderSchema.parse(requested);
      rememberNextPath(new URLSearchParams(window.location.search).get("next"));
      if (env.NEXT_PUBLIC_API_MOCKING === "enabled") {
        await mockSignIn(provider);
        router.push(mockCallbackPath(provider));
        return;
      }
      window.location.assign(loginStartUrl(provider, window.location.origin));
      await untilRestoredFromCache();
    },
  });
}

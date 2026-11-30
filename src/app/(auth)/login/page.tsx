import type { Metadata } from "next";
import { LoginProviderList } from "@/features/auth/components/LoginProviderList";
import { enabledProviders } from "@/features/auth/providers";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "로그인 · 오버추어",
};

/**
 * 로그인(P2 기능 6). 서버 컴포넌트 — 활성 제공자는 env(NEXT_PUBLIC_AUTH_PROVIDERS)에서 여기서 계산해 넘긴다.
 * 렌더 중 쿼리·쿠키·세션을 읽지 않아 정적이다(`?next=`는 버튼을 누를 때 읽는다). 로그인된 사용자가 와도 그대로 보여 준다.
 * 실명·전화번호 입력란이 없다(FR-4, P2 완료 조건 ①).
 */
export default function LoginPage() {
  const providers = enabledProviders(env.NEXT_PUBLIC_AUTH_PROVIDERS);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-title">오버추어 시작하기</h1>
        <p className="text-body text-muted-foreground">
          닉네임만으로 합작에 참가할 수 있어요. 실명과 전화번호는 받지 않아요.
        </p>
      </div>
      <LoginProviderList providers={providers} />
      <p className="text-caption text-muted-foreground">만 14세 이상만 가입할 수 있어요.</p>
    </div>
  );
}

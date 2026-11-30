"use client";

import { useEffect } from "react";
import { Button } from "@/components/kit/Button";
import { FormAlert } from "@/components/kit/FormAlert";
import { useStartLoginMutation } from "@/features/auth/hooks/use-start-login-mutation";
import type { AuthProviderMeta } from "@/features/auth/providers";
import type { AuthProvider } from "@/features/auth/schemas/auth";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "./ProviderLogo";

export type LoginProviderListProps = {
  /** 페이지(서버 컴포넌트)가 env에서 계산한 활성 제공자(X·Discord·Google·카카오 순서) */
  providers: readonly AuthProviderMeta[];
};

/**
 * 제공자별 버튼 모양(결정 4 A안, DESIGN 1-4 — 각 공식 가이드 확인 2026-12-01).
 * - 카카오: 컨테이너 --brand-kakao-bg, 심볼 #000000(100%), 레이블 #000000 85%(`/85`), radius 12px(rounded-md).
 * - Google: 테마에 맞춰 라이트(#FFFFFF·테두리 #747775·글자 #1F1F1F) / 다크(#131314·#8E918F·#E3E3E3), 1px 안쪽 테두리.
 * - Discord: Blurple 배경 + 흰 심볼·글자(흰 글자 / Blurple 약 4.61:1).
 * - X: TODO(결정 대기) — 가이드 미확인이라 오버추어 secondary 버튼 + 글자만(로고 없음).
 * 호버에서도 배경을 바꾸지 않는다(브랜드 색 변경 금지). 포커스는 kit 공통 윤곽선.
 */
const PROVIDER_STYLE: Record<AuthProvider, { button: string; label?: string }> = {
  x: { button: "" },
  discord: {
    button:
      "border-transparent bg-brand-discord-bg text-brand-discord-fg hover:bg-brand-discord-bg dark:bg-brand-discord-bg dark:hover:bg-brand-discord-bg",
  },
  google: {
    button:
      "border border-brand-google-border bg-brand-google-bg text-brand-google-fg hover:bg-brand-google-bg dark:bg-brand-google-bg dark:hover:bg-brand-google-bg",
  },
  kakao: {
    button:
      "border-transparent bg-brand-kakao-bg text-brand-kakao-fg hover:bg-brand-kakao-bg dark:bg-brand-kakao-bg dark:hover:bg-brand-kakao-bg",
    label: "text-brand-kakao-fg/85",
  },
};

/**
 * 소셜 로그인 버튼 목록. 시작은 `useStartLoginMutation`(클릭 시점에 `?next=`를 검사·저장, 목/실 분기).
 * - 누른 버튼만 loading(aria-busy·aria-disabled), 나머지는 aria-disabled — 진행 중 다른 제공자를 시작하지 않는다.
 * - 실 모드는 외부 이동이라 페이지를 떠날 때까지 loading이 유지되는 것이 정상이다.
 * - 제공자 화면에서 뒤로 가기로 bfcache 복원(pageshow persisted)되면 mutation을 초기화해 버튼이 loading에 갇히지 않게 한다.
 * - 시작 실패는 FormAlert(제출 실패로 새로 붙는 경우만).
 */
export function LoginProviderList({ providers }: LoginProviderListProps) {
  const start = useStartLoginMutation();
  const { reset } = start;

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) reset();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [reset]);

  const pendingProvider = start.isPending ? start.variables : undefined;

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <ul className="flex flex-col gap-3" aria-label="로그인 방법">
        {providers.map(({ id, label }) => {
          const style = PROVIDER_STYLE[id];
          const loading = pendingProvider === id;
          const blocked = start.isPending && !loading;
          return (
            <li key={id}>
              <Button
                variant="secondary"
                size="lg"
                data-provider={id}
                loading={loading}
                // undefined를 넘기면 Button이 붙인 loading의 aria-disabled를 덮으므로 막을 때만 넘긴다
                {...(blocked ? { "aria-disabled": true } : {})}
                className={cn("w-full justify-center gap-2.5", style.button)}
                onClick={() => {
                  if (start.isPending) return;
                  start.mutate(id);
                }}
              >
                {loading ? null : <ProviderLogo provider={id} />}
                <span className={style.label}>{label}</span>
              </Button>
            </li>
          );
        })}
      </ul>
      {start.isError ? (
        <FormAlert title="로그인을 시작하지 못했어요" description="잠시 뒤 다시 시도해 주세요." />
      ) : null}
    </div>
  );
}

import { act, renderHook, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAuthErrorCode } from "@/features/auth/api/auth-api";
import { authKeys } from "@/features/auth/api/keys";
import { useBirthYearMutation } from "@/features/auth/hooks/use-birth-year-mutation";
import { useNicknameMutation } from "@/features/auth/hooks/use-nickname-mutation";
import { useSessionQuery } from "@/features/auth/hooks/use-session-query";
import { useSignOutMutation } from "@/features/auth/hooks/use-sign-out-mutation";
import { resolveAuthRedirect } from "@/features/auth/lib/auth-route";
import type { SessionResponse } from "@/features/auth/schemas/auth";
import { buildApiUrl } from "@/lib/fetcher";
import { todayInSeoul } from "@/lib/dday";
import { createQueryWrapper } from "@/lib/testing/query-wrapper";
import { applyScenario, getSessionAccount, signIn } from "@/mocks/auth/db";
import { server } from "@/mocks/node";

// 요청은 기본 등록된 목 인증 핸들러가 받는다(실제 판정·목 DB 경유). 목 DB는 테스트마다 비워진다.

const today = () => todayInSeoul(new Date());
const thisYear = () => Number(today().slice(0, 4));

/** GET /auth/session 요청 수(다시 요청하지 않음을 확인) */
function countSessionGets() {
  const spy = vi.spyOn(globalThis, "fetch");
  return () =>
    spy.mock.calls.filter(([input, init]) => {
      const request = new Request(input, init);
      return request.method === "GET" && request.url === buildApiUrl("/auth/session");
    }).length;
}

function render<T>(useMutationHook: () => T) {
  const { client, wrapper } = createQueryWrapper();
  const view = renderHook(() => ({ session: useSessionQuery(), mutation: useMutationHook() }), {
    wrapper,
  });
  return { client, ...view };
}

const cached = (client: ReturnType<typeof createQueryWrapper>["client"]) =>
  client.getQueryData<SessionResponse | null>(authKeys.session());

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useBirthYearMutation", () => {
  it.each([
    ["미성년 구간(올해 − 18)", -18, true],
    ["성인(올해 − 27, 예: 2026년 기준 1999)", -27, false],
  ])("%s → 성공, 다시 요청하지 않고 캐시의 isMinor가 %s", async (_label, offset, isMinor) => {
    signIn("discord");
    const { result, client } = render(useBirthYearMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    const gets = countSessionGets();

    await act(() => result.current.mutation.mutateAsync({ birthYear: thisYear() + offset }));

    expect(cached(client)?.user).toMatchObject({
      onboarding: "needs_nickname",
      protection: { isMinor },
    });
    expect(result.current.session.data?.user.protection.isMinor).toBe(isMinor);
    expect(gets()).toBe(0);
  });

  it("만 14세 미만(올해 − 13) → 오류 UNDER_MIN_AGE, 캐시 세션 null(결정 3 B안: 서버도 세션 폐기)", async () => {
    signIn("kakao");
    const { result, client } = render(useBirthYearMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));

    await act(async () => {
      await result.current.mutation.mutateAsync({ birthYear: thisYear() - 13 }).catch(() => {});
    });

    await waitFor(() => expect(result.current.mutation.isError).toBe(true));
    expect(readAuthErrorCode(result.current.mutation.error)).toBe("UNDER_MIN_AGE");
    expect(cached(client)).toBeNull();
    await waitFor(() => expect(result.current.session.isFetching).toBe(false));
    expect(result.current.session.data).toBeNull(); // 다시 확인해도 401 → null
    expect(getSessionAccount()).toBeNull();
  });

  it("403이면 다시 확인(재요청)을 기다리지 않고 캐시 세션을 곧바로 null로 바꾼다", async () => {
    signIn("kakao");
    const { result, client } = render(useBirthYearMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    // 403 응답은 바로, 그 뒤의 세션 재확인은 늦게(300ms) 오게 한다.
    let rejected = false;
    server.use(
      http.post(buildApiUrl("/onboarding/birth-year"), () => {
        rejected = true;
        return HttpResponse.json({ code: "UNDER_MIN_AGE" }, { status: 403 });
      }),
      http.get(buildApiUrl("/auth/session"), async () => {
        await delay(300);
        return HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
      }),
    );

    act(() => result.current.mutation.mutate({ birthYear: thisYear() - 13 }));
    await waitFor(() => expect(rejected).toBe(true));
    await act(() => new Promise((r) => setTimeout(r, 60)));

    // 재확인이 아직 끝나지 않았는데(mutation은 onError에서 기다리는 중) 캐시는 이미 null이다.
    expect(result.current.mutation.isPending).toBe(true);
    expect(cached(client)).toBeNull();
    expect(result.current.session.data).toBeNull();
    await waitFor(() => expect(result.current.mutation.isError).toBe(true), { timeout: 2000 });
  });

  it("미래 연도(올해 + 1) → INVALID_BIRTH_YEAR, 캐시 유지", async () => {
    signIn("discord");
    const { result, client } = render(useBirthYearMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    const before = cached(client);

    await act(async () => {
      await result.current.mutation.mutateAsync({ birthYear: thisYear() + 1 }).catch(() => {});
    });

    expect(readAuthErrorCode(result.current.mutation.error)).toBe("INVALID_BIRTH_YEAR");
    expect(cached(client)).toEqual(before);
    expect(cached(client)?.user.onboarding).toBe("needs_birth_year");
  });
});

describe("useBirthYearMutation — 403 뒤 최종 경로(PR #24 리뷰 권고 1)", () => {
  /**
   * 계획 「### 9.」 OnboardingFlow의 이동 규칙을 그대로 흉내 낸 훅:
   * - onBlocked → "/onboarding/blocked"
   * - resolveAuthRedirect(session, "onboarding")가 "/login"이어도 holdsLoginRedirect면 보류
   */
  function renderFlow(options: { honorHold: boolean }) {
    const { client, wrapper } = createQueryWrapper();
    const navigations: string[] = [];
    const redirects: Array<string | null> = [];
    const order: string[] = [];
    const view = renderHook(
      () => {
        const session = useSessionQuery();
        const mutation = useBirthYearMutation({
          onBlocked: () => {
            order.push(`onBlocked(cache=${cached(client) === null ? "null" : "session"})`);
            navigations.push("/onboarding/blocked");
          },
        });
        const redirect = session.isSuccess ? resolveAuthRedirect(session.data, "onboarding") : null;
        const hold = options.honorHold && mutation.holdsLoginRedirect;
        useEffect(() => {
          redirects.push(redirect);
          if (redirect === "/login" && !hold) navigations.push("/login");
        }, [redirect, hold]);
        return { session, mutation };
      },
      { wrapper },
    );
    return { client, navigations, redirects, order, ...view };
  }

  it("만 14세 미만 제출 → onBlocked가 세션 null보다 먼저 불리고, 최종 경로는 /onboarding/blocked(/login 이동 없음)", async () => {
    signIn("kakao");
    const { result, navigations, redirects, order } = renderFlow({ honorHold: true });
    await waitFor(() => expect(result.current.session.data?.user.onboarding).toBe("needs_birth_year"));

    act(() => result.current.mutation.mutate({ birthYear: thisYear() - 13 }));
    await waitFor(() => expect(result.current.mutation.isBlocked).toBe(true));
    await waitFor(() => expect(result.current.session.isFetching).toBe(false));

    expect(order).toEqual(["onBlocked(cache=session)"]);
    // 세션이 null이 되어 판정은 "/login"이었지만(보류가 필요했던 상황) 이동하지 않았다.
    expect(redirects).toContain("/login");
    expect(navigations).toEqual(["/onboarding/blocked"]);
    expect(navigations.at(-1)).toBe("/onboarding/blocked");
    expect(result.current.mutation.holdsLoginRedirect).toBe(true);
  });

  it("보류 규칙을 지키지 않는 화면이면 /login으로 잘못 간다(보류가 필요한 이유 고정)", async () => {
    signIn("kakao");
    const { result, navigations } = renderFlow({ honorHold: false });
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));

    act(() => result.current.mutation.mutate({ birthYear: thisYear() - 13 }));
    await waitFor(() => expect(result.current.mutation.isBlocked).toBe(true));

    expect(navigations).toContain("/login");
  });

  it("onBlocked는 mutation 옵션이라 화면이 그 사이 언마운트돼도 1회 불린다", async () => {
    signIn("kakao");
    const onBlocked = vi.fn();
    const { client, wrapper } = createQueryWrapper();
    const view = renderHook(() => useBirthYearMutation({ onBlocked }), { wrapper });

    act(() => view.result.current.mutate({ birthYear: thisYear() - 13 }));
    view.unmount();

    await waitFor(() => expect(onBlocked).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(client.getQueryData(authKeys.session())).toBeNull());
  });

  it("다른 오류(INVALID_BIRTH_YEAR)는 onBlocked를 부르지 않고 보류도 하지 않는다", async () => {
    signIn("discord");
    const onBlocked = vi.fn();
    const { wrapper } = createQueryWrapper();
    const view = renderHook(() => useBirthYearMutation({ onBlocked }), { wrapper });

    await act(async () => {
      await view.result.current.mutateAsync({ birthYear: thisYear() + 1 }).catch(() => {});
    });

    expect(onBlocked).not.toHaveBeenCalled();
    expect(view.result.current.isBlocked).toBe(false);
    expect(view.result.current.holdsLoginRedirect).toBe(false);
  });

  it("제출 중(pending)에는 holdsLoginRedirect가 true, 성공하면 false", async () => {
    signIn("discord");
    server.use(
      http.post(buildApiUrl("/onboarding/birth-year"), async () => {
        await delay(100);
        return HttpResponse.json({
          user: {
            id: "usr_mock_discord",
            provider: "discord",
            nickname: null,
            onboarding: "needs_nickname",
            protection: { isMinor: false },
          },
        });
      }),
    );
    const { wrapper } = createQueryWrapper();
    const view = renderHook(() => useBirthYearMutation(), { wrapper });

    act(() => view.result.current.mutate({ birthYear: 1999 }));
    await waitFor(() => expect(view.result.current.isPending).toBe(true));
    expect(view.result.current.holdsLoginRedirect).toBe(true);
    await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
    expect(view.result.current.holdsLoginRedirect).toBe(false);
  });
});

describe("성공 직후 늦게 도착한 세션 응답(PR #24 리뷰 권고 2)", () => {
  /** 먼저 출발한 세션 요청(창 포커스 복귀처럼 cancelRefetch: false)이 150ms 뒤 옛 세션을 돌려준다 */
  function delayStaleSession(stale: SessionResponse | null | undefined) {
    server.use(
      http.get(buildApiUrl("/auth/session"), async () => {
        await delay(150);
        return HttpResponse.json(stale);
      }),
    );
  }

  it("닉네임 성공 뒤 옛 세션(needs_nickname)이 늦게 와도 complete 유지", async () => {
    applyScenario("needs_nickname", { today: today() });
    const { result, client } = render(useNicknameMutation);
    await waitFor(() => expect(result.current.session.data?.user.onboarding).toBe("needs_nickname"));
    delayStaleSession(cached(client));

    act(() => {
      void result.current.session.refetch({ cancelRefetch: false });
    });
    await act(() => result.current.mutation.mutateAsync({ nickname: "새벽컷" }));
    await act(() => new Promise((r) => setTimeout(r, 250)));

    expect(cached(client)?.user.onboarding).toBe("complete");
    expect(result.current.session.data?.user.nickname).toBe("새벽컷");
  });

  it("출생연도 성공 뒤 옛 세션(needs_birth_year)이 늦게 와도 needs_nickname 유지", async () => {
    signIn("discord");
    const { result, client } = render(useBirthYearMutation);
    await waitFor(() => expect(result.current.session.data?.user.onboarding).toBe("needs_birth_year"));
    delayStaleSession(cached(client));

    act(() => {
      void result.current.session.refetch({ cancelRefetch: false });
    });
    await act(() => result.current.mutation.mutateAsync({ birthYear: thisYear() - 27 }));
    await act(() => new Promise((r) => setTimeout(r, 250)));

    expect(cached(client)?.user).toMatchObject({
      onboarding: "needs_nickname",
      protection: { isMinor: false },
    });
  });
});

describe("useNicknameMutation", () => {
  it("성공하면 complete 세션을 캐시에 넣는다(다시 요청하지 않음)", async () => {
    applyScenario("needs_nickname", { today: today() });
    const { result, client } = render(useNicknameMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    const gets = countSessionGets();

    await act(() => result.current.mutation.mutateAsync({ nickname: " 새벽컷 " }));

    expect(cached(client)?.user).toMatchObject({ nickname: "새벽컷", onboarding: "complete" });
    expect(gets()).toBe(0);
  });

  it("NICKNAME_TAKEN이면 오류 코드를 주고 캐시는 그대로", async () => {
    applyScenario("needs_nickname", { today: today() });
    const { result, client } = render(useNicknameMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    const before = cached(client);

    await act(async () => {
      await result.current.mutation.mutateAsync({ nickname: "이미있는닉" }).catch(() => {});
    });

    expect(readAuthErrorCode(result.current.mutation.error)).toBe("NICKNAME_TAKEN");
    expect(cached(client)).toEqual(before);
  });
});

describe("useSignOutMutation", () => {
  it("성공하면 다른 key의 데이터가 사라지고, 화면의 세션 구독자가 바로 null을 받는다", async () => {
    applyScenario("adult", { today: today() });
    const { result, client } = render(useSignOutMutation);
    await waitFor(() => expect(result.current.session.data?.user.onboarding).toBe("complete"));
    client.setQueryData(["probe"], { secret: "다른 사용자에게 보이면 안 되는 값" });

    await act(() => result.current.mutation.mutateAsync());

    expect(client.getQueryData(["probe"])).toBeUndefined();
    expect(client.getQueryCache().find({ queryKey: ["probe"] })).toBeUndefined();
    expect(cached(client)).toBeNull();
    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(result.current.mutation.isSuccess).toBe(true);
  });

  it("다른 컴포넌트의 세션 구독자(mutation과 따로 렌더)도 다시 렌더 없이 null을 받는다", async () => {
    applyScenario("adult", { today: today() });
    const { client, wrapper } = createQueryWrapper();
    // 헤더처럼 세션만 구독하는 화면과, 로그아웃 버튼 화면을 따로 렌더한다(같은 QueryClient).
    const header = renderHook(() => useSessionQuery(), { wrapper });
    const button = renderHook(() => useSignOutMutation(), { wrapper });
    await waitFor(() => expect(header.result.current.data?.user.onboarding).toBe("complete"));

    await act(() => button.result.current.mutateAsync());

    await waitFor(() => expect(header.result.current.data).toBeNull());
    expect(client.getQueryData(authKeys.session())).toBeNull();
  });

  it("로그아웃 전에 출발한 세션 요청이 늦게 도착해도 지난 사용자 세션으로 덮어쓰지 않는다", async () => {
    applyScenario("adult", { today: today() });
    const { result, client } = render(useSignOutMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    const stale = cached(client);
    server.use(
      http.get(buildApiUrl("/auth/session"), async () => {
        await delay(150);
        return HttpResponse.json(stale);
      }),
    );

    act(() => {
      void result.current.session.refetch();
    });
    await act(() => result.current.mutation.mutateAsync());
    await act(() => new Promise((r) => setTimeout(r, 250)));

    expect(cached(client)).toBeNull();
    expect(result.current.session.data).toBeNull();
  });

  it("DELETE 500이면 실패하고 캐시를 지우지 않는다(서버 세션이 남아 있을 수 있음)", async () => {
    applyScenario("adult", { today: today() });
    server.use(http.delete(buildApiUrl("/auth/session"), () => HttpResponse.text("down", { status: 500 })));
    const { result, client } = render(useSignOutMutation);
    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    client.setQueryData(["probe"], { value: 1 });

    await act(async () => {
      await result.current.mutation.mutateAsync().catch(() => {});
    });

    expect(result.current.mutation.isError).toBe(true);
    expect(client.getQueryData(["probe"])).toEqual({ value: 1 });
    expect(cached(client)?.user.onboarding).toBe("complete");
  });
});

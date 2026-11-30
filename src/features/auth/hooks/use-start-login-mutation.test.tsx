import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEXT_PATH_STORAGE_KEY } from "@/features/auth/lib/next-path";
import { buildApiUrl } from "@/lib/fetcher";
import type { AuthProvider } from "@/features/auth/schemas/auth";
import { getSessionAccount } from "@/mocks/auth/db";
import { server } from "@/mocks/node";

/*
 * 목/실 모드는 env 값으로 갈린다. env·fetcher는 vitest.setup.ts가 이미 불러 두었으므로 vi.mock이 닿지 않는다 →
 * 테스트마다 vi.resetModules() 뒤 vi.doMock으로 env·next/navigation·@/mocks/browser를 바꾸고,
 * React·Testing Library·훅을 모두 새 모듈 그래프에서 불러온다(React 인스턴스가 하나가 되도록).
 * 목 DB는 jsdom의 sessionStorage에 있으므로 setup의 목 핸들러와 이 파일이 같은 상태를 본다.
 */

const mocks = vi.hoisted(() => ({
  push: vi.fn<(href: string) => void>(),
  replace: vi.fn<(href: string) => void>(),
}));

const ORIGIN = "http://localhost:3000";
const originalLocation = window.location;
let cleanupRendered: (() => void) | null = null;

async function load(
  mocking: "enabled" | "disabled",
  baseUrl: string | null = "http://localhost:8080",
) {
  vi.resetModules();
  vi.doMock("@/lib/env", () => ({
    env: {
      NEXT_PUBLIC_API_BASE_URL: baseUrl,
      NEXT_PUBLIC_API_MOCKING: mocking,
      NEXT_PUBLIC_AUTH_PROVIDERS: ["x", "discord", "google", "kakao"],
    },
  }));
  vi.doMock("next/navigation", () => ({
    useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  }));
  // jsdom에는 Service Worker가 없다. 테스트에서는 Node MSW 서버(setup)가 요청을 받는다.
  vi.doMock("@/mocks/browser", () => ({ startMockWorker: () => Promise.resolve() }));

  const rtl = await import("@testing-library/react");
  const { createQueryWrapper } = await import("@/lib/testing/query-wrapper");
  const { useStartLoginMutation, mockCallbackPath } = await import(
    "@/features/auth/hooks/use-start-login-mutation"
  );
  const { loginStartUrl } = await import("@/features/auth/api/auth-api");
  const { wrapper } = createQueryWrapper();
  const view = rtl.renderHook(() => useStartLoginMutation(), { wrapper });
  cleanupRendered = rtl.cleanup;
  return { ...rtl, ...view, mockCallbackPath, loginStartUrl };
}

/** 실 모드: window.location을 가짜로(jsdom의 location.assign은 spyOn으로 바꿀 수 없다) */
function stubLocation(search: string) {
  const assign = vi.fn<(url: string) => void>();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, origin: ORIGIN, search, assign },
  });
  return assign;
}

/** fetch로 나간 요청 중 목 전용 로그인 요청 수 */
function countMockSignIns(spy: { mock: { calls: Array<Parameters<typeof fetch>> } }) {
  return spy.mock.calls.filter(([input, init]) =>
    new Request(input, init).url.startsWith(buildApiUrl("/__mock/auth/sign-in")),
  ).length;
}

beforeEach(() => {
  mocks.push.mockReset();
  mocks.replace.mockReset();
  window.sessionStorage.removeItem(NEXT_PATH_STORAGE_KEY);
});

afterEach(() => {
  cleanupRendered?.();
  cleanupRendered = null;
  Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.doUnmock("@/lib/env");
  vi.doUnmock("next/navigation");
  vi.doUnmock("@/mocks/browser");
});

describe("useStartLoginMutation — 목 모드(NEXT_PUBLIC_API_MOCKING=enabled)", () => {
  it("목 로그인 후 콜백으로 router.push, next는 클릭 시점에 검사해 저장", async () => {
    window.history.replaceState(null, "", "/login?next=%2Fc%2Fabc%3Fx%3D1");
    const { result, act, waitFor, mockCallbackPath } = await load("enabled");

    await act(() => result.current.mutateAsync("kakao"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.push).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith("/auth/callback?status=success&provider=kakao");
    expect(mockCallbackPath("kakao")).toBe("/auth/callback?status=success&provider=kakao");
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBe("/c/abc?x=1");
    // 목 서버에 kakao 계정 세션이 생겼다
    expect(getSessionAccount()).toMatchObject({ id: "usr_mock_kakao", onboarding: "needs_birth_year" });
  });

  it("next가 위험하면 저장하지 않고 지난 값도 지운다", async () => {
    window.sessionStorage.setItem(NEXT_PATH_STORAGE_KEY, "/old");
    window.history.replaceState(null, "", "/login?next=%2F%2Fevil.example");
    const { result, act } = await load("enabled");

    await act(() => result.current.mutateAsync("google"));

    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBeNull();
    expect(mocks.push).toHaveBeenCalledWith("/auth/callback?status=success&provider=google");
  });
});

describe("useStartLoginMutation — 실 모드(NEXT_PUBLIC_API_MOCKING=disabled)", () => {
  it("window.location.assign을 loginStartUrl 값으로 1회, 목 전용 요청은 0회, router는 쓰지 않음", async () => {
    const assign = stubLocation("?next=%2Fhome");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { result, act, waitFor, loginStartUrl } = await load("disabled");

    act(() => result.current.mutate("kakao"));

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(assign).toHaveBeenCalledWith(loginStartUrl("kakao", ORIGIN));
    expect(assign.mock.calls[0][0]).toBe(
      "http://localhost:8080/auth/kakao/start?return_to=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fcallback",
    );
    expect(countMockSignIns(fetchSpy)).toBe(0);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBe("/home");
    // 페이지를 떠나는 중이므로 끝나지 않는다(버튼 loading 유지)
    expect(result.current.isPending).toBe(true);
  });

  it("뒤로 가기로 bfcache에서 되살아나면(pageshow persisted) 끝나 다시 누를 수 있다", async () => {
    stubLocation("");
    const { result, act, waitFor } = await load("disabled");

    act(() => result.current.mutate("x"));
    await waitFor(() => expect(result.current.isPending).toBe(true));

    // persisted가 아닌 pageshow(첫 로드)는 무시한다
    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
      // mutation 상태 반영(Promise 해소 → 알림)까지 기다린 뒤 단언한다(qa 권고 1 — 동기 단언은 가드를 지워도 통과).
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(result.current.isPending).toBe(true);
    expect(result.current.isSuccess).toBe(false);

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});

describe("useStartLoginMutation — 실패(PR #24 리뷰 권고 5·8)", () => {
  it("목 모드: 목 로그인 500이면 isError, router.push 0회", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.post(buildApiUrl("/__mock/auth/sign-in"), () => HttpResponse.text("down", { status: 500 })),
    );
    const { result, act, waitFor } = await load("enabled");

    await act(async () => {
      await result.current.mutateAsync("kakao").catch(() => {});
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as { status?: number }).status).toBe(500);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(getSessionAccount()).toBeNull();
  });

  it("실 모드: API 기본 URL이 없으면(운영 설정 누락) FetcherUsageError로 isError, assign 0회", async () => {
    const assign = stubLocation("");
    const { result, act, waitFor } = await load("disabled", null);

    await act(async () => {
      await result.current.mutateAsync("google").catch(() => {});
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    // 새 모듈 그래프의 클래스라 instanceof 대신 이름으로 확인한다.
    expect((result.current.error as Error).name).toBe("FetcherUsageError");
    expect((result.current.error as Error).message).toContain("NEXT_PUBLIC_API_BASE_URL");
    expect(assign).not.toHaveBeenCalled();
  });

  it.each(["enabled", "disabled"] as const)(
    "%s 모드: 알 수 없는 제공자는 실행 시점에 거부(ZodError) — 이동·요청 없음",
    async (mode) => {
      const assign = stubLocation("");
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const { result, act, waitFor } = await load(mode);

      await act(async () => {
        await result.current.mutateAsync("line" as AuthProvider).catch(() => {});
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect((result.current.error as Error).name).toBe("ZodError");
      expect(assign).not.toHaveBeenCalled();
      expect(mocks.push).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );
});

import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authKeys } from "@/features/auth/api/keys";
import { useMinorProtection } from "@/features/auth/hooks/use-minor-protection";
import { useSessionQuery } from "@/features/auth/hooks/use-session-query";
import { buildApiUrl } from "@/lib/fetcher";
import { todayInSeoul } from "@/lib/dday";
import { createQueryWrapper } from "@/lib/testing/query-wrapper";
import { applyScenario, signIn } from "@/mocks/auth/db";
import { server } from "@/mocks/node";

// 요청은 기본 등록된 목 인증 핸들러(src/mocks/handlers.ts)가 받는다. 목 DB는 vitest.setup.ts가 테스트마다 비운다.

const today = () => todayInSeoul(new Date());

function renderSession() {
  const { client, wrapper } = createQueryWrapper();
  const view = renderHook(
    () => ({ query: useSessionQuery(), protection: useMinorProtection() }),
    { wrapper },
  );
  return { client, ...view };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useSessionQuery", () => {
  it("비로그인이면 오류가 아니라 status success, data null", async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.query.status).toBe("success"));
    expect(result.current.query.data).toBeNull();
    expect(result.current.query.error).toBeNull();
  });

  it("authKeys.session() 캐시에 세션을 둔다", async () => {
    applyScenario("adult", { today: today() });
    const { result, client } = renderSession();
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(client.getQueryData(authKeys.session())).toEqual(result.current.query.data);
    expect(result.current.query.data?.user.onboarding).toBe("complete");
  });

  it("500이면 오류 상태(재시도 끔)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(buildApiUrl("/auth/session"), () => HttpResponse.text("down", { status: 500 })));
    const { result } = renderSession();
    await waitFor(() => expect(result.current.query.isError).toBe(true));
  });
});

describe("useMinorProtection — 완료 조건 ②", () => {
  it("목 시나리오 minor: 세션 isMinor true, { known: true, isMinor: true }", async () => {
    applyScenario("minor", { today: today() });
    const { result } = renderSession();
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.query.data?.user.protection.isMinor).toBe(true);
    expect(result.current.protection).toEqual({ known: true, isMinor: true });
  });

  it("성인이면 { known: true, isMinor: false }", async () => {
    applyScenario("adult", { today: today() });
    const { result } = renderSession();
    await waitFor(() => expect(result.current.protection.known).toBe(true));
    expect(result.current.protection).toEqual({ known: true, isMinor: false });
  });

  it("출생연도 입력 전(신규)이면 서버 값 그대로 보호(known true, isMinor true)", async () => {
    signIn("kakao");
    const { result } = renderSession();
    await waitFor(() => expect(result.current.protection.known).toBe(true));
    expect(result.current.protection.isMinor).toBe(true);
  });

  it("pending 동안은 { known: false, isMinor: true }", () => {
    applyScenario("adult", { today: today() });
    const { result } = renderSession();
    expect(result.current.query.status).toBe("pending");
    expect(result.current.protection).toEqual({ known: false, isMinor: true });
  });

  it("비로그인이면 { known: false, isMinor: true }", async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.protection).toEqual({ known: false, isMinor: true });
  });

  it("성공 뒤 다시 받기가 실패하면(이전 data가 남아 있어도) { known: false, isMinor: true }", async () => {
    applyScenario("adult", { today: today() });
    const { result } = renderSession();
    await waitFor(() => expect(result.current.protection).toEqual({ known: true, isMinor: false }));

    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(buildApiUrl("/auth/session"), () => HttpResponse.text("down", { status: 500 })));
    await act(async () => {
      await result.current.query.refetch();
    });

    await waitFor(() => expect(result.current.query.status).toBe("error"));
    // TanStack Query는 다시 받기 실패에도 이전 data를 남긴다 — 그래도 서버 상태를 모르는 것으로 보고 보호한다.
    expect(result.current.query.data?.user.protection.isMinor).toBe(false);
    expect(result.current.protection).toEqual({ known: false, isMinor: true });
  });

  it("오류면 { known: false, isMinor: true }", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(buildApiUrl("/auth/session"), () => HttpResponse.text("down", { status: 500 })));
    const { result } = renderSession();
    await waitFor(() => expect(result.current.query.isError).toBe(true));
    expect(result.current.protection).toEqual({ known: false, isMinor: true });
  });
});

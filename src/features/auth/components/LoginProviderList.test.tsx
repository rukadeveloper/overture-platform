import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEXT_PATH_STORAGE_KEY } from "@/features/auth/lib/next-path";
import { buildApiUrl } from "@/lib/fetcher";
import { server } from "@/mocks/node";

/*
 * LoginProviderList를 실제 시작 훅(useStartLoginMutation)과 함께 그린다. 목/실 모드는 env로 갈리므로
 * 훅 테스트와 같이 vi.resetModules() 뒤 vi.doMock으로 env·next/navigation을 바꾸고 모듈 그래프를 새로 불러온다.
 */

const mocks = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }));
const ORIGIN = "http://localhost:3000";
const originalLocation = window.location;
let cleanupRendered: (() => void) | null = null;

type ProviderId = "x" | "discord" | "google" | "kakao";

async function renderList(mocking: "enabled" | "disabled", ids: ProviderId[] = ["kakao", "google", "x", "discord"]) {
  vi.resetModules();
  vi.doMock("@/lib/env", () => ({
    env: {
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
      NEXT_PUBLIC_API_MOCKING: mocking,
      NEXT_PUBLIC_AUTH_PROVIDERS: ids,
    },
  }));
  vi.doMock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, replace: vi.fn() }) }));
  vi.doMock("@/mocks/browser", () => ({ startMockWorker: () => Promise.resolve() }));

  const rtl = await import("@testing-library/react");
  const userEvent = (await import("@testing-library/user-event")).default;
  const { createQueryWrapper } = await import("@/lib/testing/query-wrapper");
  const { LoginProviderList } = await import("./LoginProviderList");
  const { enabledProviders } = await import("@/features/auth/providers");
  const { assertNoPiiInputs } = await import("@/features/auth/testing/assert-no-pii-inputs");
  const { wrapper: Wrapper } = createQueryWrapper();
  const view = rtl.render(
    <Wrapper>
      <LoginProviderList providers={enabledProviders(ids)} />
    </Wrapper>,
  );
  cleanupRendered = rtl.cleanup;
  return { ...rtl, view, user: userEvent.setup(), assertNoPiiInputs };
}

function stubLocation(search: string) {
  const assign = vi.fn<(url: string) => void>();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, origin: ORIGIN, search, assign },
  });
  return assign;
}

const buttonsOf = (screen: { getAllByRole: (role: string) => HTMLElement[] }) =>
  screen.getAllByRole("button");

beforeEach(() => {
  mocks.push.mockReset();
  window.sessionStorage.removeItem(NEXT_PATH_STORAGE_KEY);
  document.documentElement.className = "dark";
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
  document.documentElement.className = "";
});

describe("LoginProviderList — 표시", () => {
  it("env 순서와 무관하게 X·Discord·Google·카카오 순서, 접근 가능한 이름은 문구, 로고는 aria-hidden", async () => {
    const { screen } = await renderList("enabled");

    const buttons = buttonsOf(screen);
    expect(buttons.map((b) => b.getAttribute("data-provider"))).toEqual(["x", "discord", "google", "kakao"]);
    expect(buttons.map((b) => b.textContent)).toEqual([
      "X로 계속하기",
      "Discord로 계속하기",
      "Google로 계속하기",
      "카카오 로그인",
    ]);
    for (const name of ["X로 계속하기", "Discord로 계속하기", "Google로 계속하기", "카카오 로그인"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    for (const logo of document.querySelectorAll("[data-provider-logo]")) {
      expect(logo).toHaveAttribute("aria-hidden", "true");
    }
    // X는 공식 자산 확인 전이라 로고 없음(결정 대기), 나머지 셋은 로고 있음
    expect(screen.getByRole("button", { name: "X로 계속하기" }).querySelector("svg")).toBeNull();
    for (const id of ["discord", "google", "kakao"]) {
      expect(document.querySelector(`[data-provider="${id}"] [data-provider-logo="${id}"]`), id).not.toBeNull();
    }
  });

  it("설정된 제공자만 보인다(부분 목록)", async () => {
    const { screen } = await renderList("enabled", ["kakao", "google"]);

    expect(buttonsOf(screen).map((b) => b.getAttribute("data-provider"))).toEqual(["google", "kakao"]);
  });

  it("브랜드 색은 토큰 클래스로만(카카오 레이블 85%, Google 테두리), 버튼 높이 48px(size=lg)·전체 폭", async () => {
    const { screen } = await renderList("enabled");

    const kakao = screen.getByRole("button", { name: "카카오 로그인" });
    expect(kakao).toHaveClass("bg-brand-kakao-bg", "text-brand-kakao-fg", "w-full");
    expect(kakao.querySelector("span")).toHaveClass("text-brand-kakao-fg/85");
    expect(screen.getByRole("button", { name: "Google로 계속하기" })).toHaveClass(
      "bg-brand-google-bg",
      "text-brand-google-fg",
      "border-brand-google-border",
    );
    expect(screen.getByRole("button", { name: "Discord로 계속하기" })).toHaveClass("bg-brand-discord-bg");
    for (const b of buttonsOf(screen)) expect(b).toHaveAttribute("data-size", "lg");
  });

  it("호버·다크에서도 브랜드 배경을 바꾸지 않는다(가이드: 브랜드 색 변경 금지 — qa 권고 3)", async () => {
    const { screen } = await renderList("enabled");

    for (const [name, token] of [
      ["카카오 로그인", "kakao"],
      ["Google로 계속하기", "google"],
      ["Discord로 계속하기", "discord"],
    ] as const) {
      const button = screen.getByRole("button", { name });
      expect(button, name).toHaveClass(
        `hover:bg-brand-${token}-bg`,
        `dark:bg-brand-${token}-bg`,
        `dark:hover:bg-brand-${token}-bg`,
      );
    }
  });

  it('버튼 목록은 "로그인 방법" 이름의 목록이다', async () => {
    const { screen } = await renderList("enabled");

    const list = screen.getByRole("list", { name: "로그인 방법" });
    expect(list.querySelectorAll("li")).toHaveLength(4);
  });

  it("실명·전화번호 입력란이 없다(완료 조건 ①, document.body 전체 검사)", async () => {
    const { assertNoPiiInputs } = await renderList("enabled");

    expect(document.querySelectorAll("input, select, textarea")).toHaveLength(0);
    expect(() => assertNoPiiInputs(document.body)).not.toThrow();
  });
});

describe("LoginProviderList — 시작", () => {
  it("목 모드: 누른 버튼만 loading(aria-busy), 나머지는 aria-disabled → 목 로그인 1회 후 콜백으로 이동", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    let release: () => void = () => {};
    server.use(
      // 응답을 잠시 붙잡았다가(진행 중 상태 확인) 아무것도 돌려주지 않아 원래 목 핸들러로 넘긴다
      http.post(buildApiUrl("/__mock/auth/sign-in"), async () => {
        await new Promise<void>((r) => (release = r));
        return undefined;
      }),
    );
    const { screen, user, waitFor } = await renderList("enabled");

    await user.click(screen.getByRole("button", { name: "Google로 계속하기" }));

    const google = await screen.findByRole("button", { name: "Google로 계속하기" });
    expect(google).toHaveAttribute("aria-busy", "true");
    expect(google).toHaveAttribute("aria-disabled", "true");
    for (const name of ["X로 계속하기", "Discord로 계속하기", "카카오 로그인"]) {
      const other = screen.getByRole("button", { name });
      expect(other, name).toHaveAttribute("aria-disabled", "true");
      expect(other, name).not.toHaveAttribute("aria-busy");
      expect(other, name).not.toBeDisabled();
    }
    // 진행 중 다른 제공자를 눌러도 시작하지 않는다
    await user.click(screen.getByRole("button", { name: "카카오 로그인" }));

    release();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
    expect(mocks.push).toHaveBeenCalledWith("/auth/callback?status=success&provider=google");
    const signIns = fetchSpy.mock.calls.filter(([input, init]) =>
      new Request(input, init).url.startsWith(buildApiUrl("/__mock/auth/sign-in")),
    );
    expect(signIns).toHaveLength(1);
  });

  it("실 모드: window.location.assign(loginStartUrl) 1회, 페이지를 떠날 때까지 loading 유지", async () => {
    const assign = stubLocation("");
    const { screen, user, waitFor } = await renderList("disabled");

    await user.click(screen.getByRole("button", { name: "카카오 로그인" }));

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(assign.mock.calls[0][0]).toBe(
      "http://localhost:8080/auth/kakao/start?return_to=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fcallback",
    );
    expect(screen.getByRole("button", { name: "카카오 로그인" })).toHaveAttribute("aria-busy", "true");
  });

  it("bfcache 복원(pageshow persisted)이면 loading이 풀려 다시 누를 수 있다", async () => {
    stubLocation("");
    const { screen, user, act, waitFor } = await renderList("disabled");

    await user.click(screen.getByRole("button", { name: "Discord로 계속하기" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Discord로 계속하기" })).toHaveAttribute("aria-busy", "true"),
    );

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Discord로 계속하기" })).not.toHaveAttribute("aria-busy"),
    );
    for (const b of buttonsOf(screen)) expect(b).not.toHaveAttribute("aria-disabled");
  });

  it("목록 자체가 pageshow(persisted)에 반응한다: persisted=false는 유지, true면 loading 해제(qa 권고 1)", async () => {
    // 목 모드는 훅이 pageshow를 듣지 않는다 → 해제는 LoginProviderList의 reset()만으로 일어난다.
    let release: () => void = () => {};
    server.use(
      http.post(buildApiUrl("/__mock/auth/sign-in"), async () => {
        await new Promise<void>((r) => (release = r));
        return undefined;
      }),
    );
    const { screen, user, act, waitFor } = await renderList("enabled");
    const kakao = () => screen.getByRole("button", { name: "카카오 로그인" });

    await user.click(kakao());
    await waitFor(() => expect(kakao()).toHaveAttribute("aria-busy", "true"));

    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(kakao()).toHaveAttribute("aria-busy", "true");

    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(kakao()).not.toHaveAttribute("aria-busy");
    for (const b of buttonsOf(screen)) expect(b).not.toHaveAttribute("aria-disabled");
    // 붙잡아 둔 목 응답을 풀고 이 테스트 안에서 끝까지 기다린다(다음 테스트로 router.push가 새지 않게)
    release();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
  });

  it("loading 중인 버튼은 로고 대신 회전 아이콘만 보인다", async () => {
    let release: () => void = () => {};
    server.use(
      http.post(buildApiUrl("/__mock/auth/sign-in"), async () => {
        await new Promise<void>((r) => (release = r));
        return undefined;
      }),
    );
    const { screen, user, waitFor } = await renderList("enabled");

    await user.click(screen.getByRole("button", { name: "Discord로 계속하기" }));
    const discord = screen.getByRole("button", { name: "Discord로 계속하기" });
    await waitFor(() => expect(discord).toHaveAttribute("aria-busy", "true"));
    expect(discord.querySelector("[data-provider-logo]")).toBeNull();
    expect(discord.querySelectorAll("svg")).toHaveLength(1); // 회전 아이콘
    release();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
  });

  it("/login?next=/home → 클릭 때 sessionStorage에 /home, ?next=//evil.example → 저장 안 됨", async () => {
    window.history.replaceState(null, "", "/login?next=%2Fhome");
    const first = await renderList("enabled");
    await first.user.click(first.screen.getByRole("button", { name: "X로 계속하기" }));
    await first.waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBe("/home");
    cleanupRendered?.();

    window.sessionStorage.removeItem(NEXT_PATH_STORAGE_KEY);
    window.history.replaceState(null, "", "/login?next=%2F%2Fevil.example");
    const second = await renderList("enabled");
    await second.user.click(second.screen.getByRole("button", { name: "X로 계속하기" }));
    await second.waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(2));
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBeNull();
  });

  it("시작 실패 → FormAlert(role=alert) 새로 붙고, 버튼은 다시 누를 수 있다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.post(buildApiUrl("/__mock/auth/sign-in"), () => HttpResponse.text("down", { status: 500 })));
    const { screen, user } = await renderList("enabled");

    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "카카오 로그인" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("로그인을 시작하지 못했어요");
    expect(alert).toHaveTextContent("잠시 뒤 다시 시도해 주세요.");
    expect(mocks.push).not.toHaveBeenCalled();
    for (const b of buttonsOf(screen)) expect(b).not.toHaveAttribute("aria-disabled");
  });
});

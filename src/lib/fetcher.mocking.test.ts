// jsdom 환경(window 있음) — 브라우저에서 fetcher가 목 worker를 준비하는 경로를 검사한다.
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { server } from "@/mocks/node";

// vi.mock 팩토리는 파일 맨 위로 끌어올려지므로 공유 값은 vi.hoisted로 만든다.
const mocks = vi.hoisted(() => ({
  env: {
    NEXT_PUBLIC_API_BASE_URL: "http://localhost:8080",
    NEXT_PUBLIC_API_MOCKING: "disabled" as "enabled" | "disabled",
  },
  /** @/mocks/browser 모듈이 실제로 import된 횟수 */
  browserModuleLoads: 0,
  startMockWorker: vi.fn<() => Promise<void>>(),
}));

vi.mock("@/lib/env", () => ({ env: mocks.env }));

vi.mock("@/mocks/browser", () => {
  mocks.browserModuleLoads += 1;
  return { startMockWorker: mocks.startMockWorker };
});

const itemSchema = z.object({ id: z.string(), title: z.string() });
const ITEM_URL = "http://localhost:8080/__test/items/1";

/** 매번 새 모듈 상태(prepareMocking 캐시 포함)로 fetcher를 불러온다. */
async function loadFetcher() {
  vi.resetModules();
  return (await import("@/lib/fetcher")).fetcher;
}

beforeEach(() => {
  mocks.browserModuleLoads = 0;
  mocks.startMockWorker.mockReset();
  mocks.startMockWorker.mockResolvedValue(undefined);
  server.use(
    http.get(ITEM_URL, () => HttpResponse.json({ id: "1", title: "t" })),
  );
});

afterEach(() => {
  mocks.env.NEXT_PUBLIC_API_MOCKING = "disabled";
  vi.unstubAllGlobals();
});

describe("fetcher — 브라우저 목 준비(prepareMocking)", () => {
  it("MOCKING=disabled면 @/mocks/browser를 import하지 않는다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "disabled";
    const fetcher = await loadFetcher();

    await expect(fetcher("/__test/items/1", itemSchema)).resolves.toEqual({
      id: "1",
      title: "t",
    });
    expect(mocks.browserModuleLoads).toBe(0);
    expect(mocks.startMockWorker).not.toHaveBeenCalled();
  });

  it("MOCKING=enabled면 fetcher를 두 번 호출해도 startMockWorker는 한 번만 실행된다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    const fetcher = await loadFetcher();

    await fetcher("/__test/items/1", itemSchema);
    await fetcher("/__test/items/1", itemSchema);

    expect(mocks.browserModuleLoads).toBe(1);
    expect(mocks.startMockWorker).toHaveBeenCalledTimes(1);
  });

  it("MOCKING=enabled면 worker가 준비될 때까지 요청을 보내지 않는다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    let resolveStart: () => void = () => {};
    mocks.startMockWorker.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveStart = resolve;
      }),
    );
    let requested = false;
    server.use(
      http.get(ITEM_URL, () => {
        requested = true;
        return HttpResponse.json({ id: "1", title: "t" });
      }),
    );
    const fetcher = await loadFetcher();

    const pending = fetcher("/__test/items/1", itemSchema);
    await vi.waitFor(() => expect(mocks.startMockWorker).toHaveBeenCalled());
    // worker 시작이 끝나지 않았으므로 요청은 아직 나가지 않았다.
    await new Promise((r) => setTimeout(r, 20));
    expect(requested).toBe(false);

    resolveStart();
    await expect(pending).resolves.toEqual({ id: "1", title: "t" });
    expect(requested).toBe(true);
  });

  it("worker 시작이 실패하면 그 요청은 reject되고, 다음 호출에서 다시 시작해 성공한다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    const startError = new Error("worker 등록 실패");
    mocks.startMockWorker.mockRejectedValueOnce(startError);
    let requestCount = 0;
    server.use(
      http.get(ITEM_URL, () => {
        requestCount += 1;
        return HttpResponse.json({ id: "1", title: "t" });
      }),
    );
    const fetcher = await loadFetcher();

    await expect(fetcher("/__test/items/1", itemSchema)).rejects.toBe(
      startError,
    );
    // 목이 준비되지 않았으므로 요청은 나가지 않았다.
    expect(requestCount).toBe(0);

    await expect(fetcher("/__test/items/1", itemSchema)).resolves.toEqual({
      id: "1",
      title: "t",
    });
    expect(mocks.startMockWorker).toHaveBeenCalledTimes(2);
    expect(requestCount).toBe(1);

    // 성공한 뒤에는 다시 시작하지 않는다.
    await fetcher("/__test/items/1", itemSchema);
    expect(mocks.startMockWorker).toHaveBeenCalledTimes(2);
  });

  it("서버(window 없음)에서는 MOCKING=enabled여도 목을 준비하지 않는다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    vi.stubGlobal("window", undefined);
    const fetcher = await loadFetcher();

    await expect(fetcher("/__test/items/1", itemSchema)).resolves.toEqual({
      id: "1",
      title: "t",
    });
    expect(mocks.browserModuleLoads).toBe(0);
    expect(mocks.startMockWorker).not.toHaveBeenCalled();
  });
});

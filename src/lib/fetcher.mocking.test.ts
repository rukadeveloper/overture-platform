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
  /** @/mocks/browser 모듈이 실제로 import(성공)된 횟수 */
  browserModuleLoads: 0,
  /** @/mocks/browser 모듈 import를 시도한 횟수(실패 포함) */
  moduleLoadAttempts: 0,
  /** true면 다음 import 한 번을 청크 로드 실패처럼 던진다 */
  failNextModuleLoad: false,
  startMockWorker: vi.fn<() => Promise<void>>(),
}));

vi.mock("@/lib/env", () => ({ env: mocks.env }));

const CHUNK_LOAD_ERROR = "청크 로드 실패(테스트)";

const itemSchema = z.object({ id: z.string(), title: z.string() });
const ITEM_URL = "http://localhost:8080/__test/items/1";

/**
 * 매번 새 모듈 상태(prepareMocking 캐시 포함)로 fetcher를 불러온다.
 * 끌어올려지는 vi.mock 팩토리는 vi.resetModules() 뒤에도 다시 실행되지 않으므로(Vitest 5),
 * 테스트마다 vi.doMock으로 등록해 팩토리 실행 횟수 = 실제 import 횟수가 되게 한다.
 */
async function loadFetcher() {
  vi.resetModules();
  vi.doMock("@/mocks/browser", () => {
    mocks.moduleLoadAttempts += 1;
    if (mocks.failNextModuleLoad) {
      mocks.failNextModuleLoad = false;
      throw new Error(CHUNK_LOAD_ERROR);
    }
    mocks.browserModuleLoads += 1;
    return { startMockWorker: mocks.startMockWorker };
  });
  return (await import("@/lib/fetcher")).fetcher;
}

beforeEach(() => {
  mocks.browserModuleLoads = 0;
  mocks.moduleLoadAttempts = 0;
  mocks.failNextModuleLoad = false;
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

  it("동시에 두 번 호출해도 동적 import와 startMockWorker는 한 번만 실행된다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    const fetcher = await loadFetcher();

    await expect(
      Promise.all([
        fetcher("/__test/items/1", itemSchema),
        fetcher("/__test/items/1", itemSchema),
      ]),
    ).resolves.toEqual([
      { id: "1", title: "t" },
      { id: "1", title: "t" },
    ]);
    expect(mocks.browserModuleLoads).toBe(1);
    expect(mocks.startMockWorker).toHaveBeenCalledTimes(1);
  });

  it("동적 import(청크 로드)가 실패하면 그 요청은 reject되고, 다음 호출에서 import를 다시 시도해 성공한다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    mocks.failNextModuleLoad = true;
    let requestCount = 0;
    server.use(
      http.get(ITEM_URL, () => {
        requestCount += 1;
        return HttpResponse.json({ id: "1", title: "t" });
      }),
    );
    const fetcher = await loadFetcher();

    // Vitest는 팩토리가 던진 오류를 "error when mocking a module"로 감싸고 원래 오류를 cause에 둔다.
    const error = await fetcher("/__test/items/1", itemSchema).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).cause).toMatchObject({ message: CHUNK_LOAD_ERROR });
    // 목이 준비되지 않았으므로 요청은 나가지 않았다.
    expect(requestCount).toBe(0);
    expect(mocks.startMockWorker).not.toHaveBeenCalled();

    await expect(fetcher("/__test/items/1", itemSchema)).resolves.toEqual({
      id: "1",
      title: "t",
    });
    expect(mocks.moduleLoadAttempts).toBe(2);
    expect(mocks.startMockWorker).toHaveBeenCalledTimes(1);
    expect(requestCount).toBe(1);
  });

  it("worker 시작이 실패하면(같은 rejected Promise) 다음 요청도 같은 원래 오류로 reject된다", async () => {
    mocks.env.NEXT_PUBLIC_API_MOCKING = "enabled";
    // browser.ts는 시작 실패 후에도 같은 rejected Promise를 돌려준다(msw 3은 worker를 다시 시작할 수 없다).
    const startError = new Error("worker 등록 실패");
    const startedOnce = Promise.reject(startError);
    startedOnce.catch(() => {}); // 처리되지 않은 rejection 경고 방지
    mocks.startMockWorker.mockReturnValue(startedOnce);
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
    await expect(fetcher("/__test/items/1", itemSchema)).rejects.toBe(
      startError,
    );
    expect(requestCount).toBe(0);
    // 청크는 이미 받았으므로 다시 import(모듈 평가)하지 않는다.
    expect(mocks.moduleLoadAttempts).toBe(1);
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

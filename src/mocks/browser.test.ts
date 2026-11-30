import { beforeEach, describe, expect, it, vi } from "vitest";

// jsdom에는 Service Worker가 없으므로 msw/browser의 setupWorker를 가짜로 바꿔
// startMockWorker가 worker.start를 어떤 옵션으로, 몇 번 부르는지만 검사한다.
const mocks = vi.hoisted(() => ({
  start: vi.fn<(options?: unknown) => Promise<undefined>>(),
}));

vi.mock("msw/browser", () => ({
  setupWorker: () => ({ start: mocks.start }),
}));

async function loadBrowser() {
  vi.resetModules();
  return import("@/mocks/browser");
}

beforeEach(() => {
  mocks.start.mockReset();
  mocks.start.mockResolvedValue(undefined);
});

describe("startMockWorker", () => {
  it("핸들러가 없는 요청은 네트워크로 보내도록(bypass) worker를 시작한다", async () => {
    const { startMockWorker } = await loadBrowser();

    await startMockWorker();

    expect(mocks.start).toHaveBeenCalledWith({ onUnhandledFrame: "bypass" });
  });

  it("여러 번 호출해도 worker.start는 한 번만 실행하고 같은 Promise를 돌려준다", async () => {
    const { startMockWorker } = await loadBrowser();

    const first = startMockWorker();
    const second = startMockWorker();

    expect(second).toBe(first);
    await first;
    await startMockWorker();
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });

  it("첫 시작이 실패하면 그 호출은 reject되고, 다음 호출에서 다시 시작해 성공한다", async () => {
    const startError = new Error("worker 등록 실패");
    mocks.start.mockRejectedValueOnce(startError);
    const { startMockWorker } = await loadBrowser();

    await expect(startMockWorker()).rejects.toBe(startError);

    await expect(startMockWorker()).resolves.toBeUndefined();
    expect(mocks.start).toHaveBeenCalledTimes(2);

    // 성공한 뒤에는 다시 시작하지 않는다.
    await startMockWorker();
    expect(mocks.start).toHaveBeenCalledTimes(2);
  });
});

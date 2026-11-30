import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "@/mocks/node";

// MSW 3에서는 MSW 2의 onUnhandledRequest가 onUnhandledFrame으로 바뀌었다.
// 핸들러가 없는 요청은 오류로 처리해 테스트가 실제 네트워크로 나가지 않게 한다.
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  // globals: true를 쓰지 않으므로 Testing Library가 자동 cleanup을 등록하지 않는다.
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

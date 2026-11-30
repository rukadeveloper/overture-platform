import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// globals: true를 쓰지 않으므로 Testing Library가 자동 cleanup을 등록하지 않는다.
afterEach(() => {
  cleanup();
});

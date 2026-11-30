import type { RequestHandler } from "msw";
import { createAuthHandlers } from "@/mocks/auth/handlers";
import { todayInSeoul } from "@/lib/dday";

// 제품 엔드포인트 목 핸들러. 브라우저 worker(browser.ts)와 테스트 서버(node.ts)가 같은 목록을 쓴다.
// 추가할 때 규약:
// - URL은 반드시 buildApiUrl()로 만든다(기본 URL이 바뀌어도 fetcher와 같은 주소를 쓰도록).
// - 목 응답 픽스처도 같은 zod 스키마로 검증하는 테스트(schema.parse(fixture))를 함께 넣는다.
// - 현재 시각이 필요하면 모듈 상수로 잡지 말고 요청을 처리할 때 읽는다(아래 today).

/**
 * 실제 브라우저(Service Worker가 있는 환경)에서만 응답을 늦춰 로딩 상태를 눈으로 확인한다.
 * Node·jsdom(테스트)에는 navigator.serviceWorker가 없어 지연 없음. msw delay()의 기본값은 Node에서도 5ms라 쓰지 않는다.
 */
const MOCK_LATENCY_MS =
  typeof navigator !== "undefined" && "serviceWorker" in navigator ? 400 : 0;

export const handlers: RequestHandler[] = [
  ...createAuthHandlers({
    today: () => todayInSeoul(new Date()),
    latencyMs: MOCK_LATENCY_MS,
  }),
];

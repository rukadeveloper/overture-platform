import { setupWorker } from "msw/browser";
import { handlers } from "@/mocks/handlers";

// 브라우저(개발)용 MSW worker. fetcher의 prepareMocking()이 동적 import로만 불러온다.
// NEXT_PUBLIC_API_MOCKING=enabled일 때만 쓰이며, 배포 환경에서는 설정하지 않는다(기본값 disabled).
export const worker = setupWorker(...handlers);

let started: Promise<void> | null = null;

/**
 * 처음 호출할 때만 worker를 시작하고, 이후에는 같은 Promise를 돌려준다.
 * 시작에 실패하면 캐시를 비워 다음 호출에서 다시 시도한다(실패한 Promise를 계속 돌려주지 않는다).
 */
export function startMockWorker(): Promise<void> {
  // MSW 3: MSW 2의 onUnhandledRequest가 onUnhandledFrame으로 바뀌었다.
  // 핸들러가 없는 요청(정적 파일, Next 내부 요청, 아직 목이 없는 API)은 그대로 네트워크로 보낸다.
  started ??= worker.start({ onUnhandledFrame: "bypass" }).then(
    () => undefined,
    (error: unknown) => {
      started = null;
      throw error;
    },
  );
  return started;
}

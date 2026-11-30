import { setupServer } from "msw/node";
import { handlers } from "@/mocks/handlers";

// 테스트(Vitest)용 MSW 서버. 수명 주기는 vitest.setup.ts가 관리한다.
export const server = setupServer(...handlers);

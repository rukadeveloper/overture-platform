import type { RequestHandler } from "msw";

// 제품 엔드포인트 핸들러는 각 단계에서 도메인 계약이 정해질 때 추가한다.
// 추가할 때 규약:
// - URL은 반드시 buildApiUrl()로 만든다(기본 URL이 바뀌어도 fetcher와 같은 주소를 쓰도록).
// - 목 응답 픽스처도 같은 zod 스키마로 검증하는 테스트(schema.parse(fixture))를 함께 넣는다.
export const handlers: RequestHandler[] = [];

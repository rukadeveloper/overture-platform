import { z } from "zod";

// 빈 문자열(`NEXT_PUBLIC_X=`)은 "값 없음"으로 보고 기본값을 쓰게 한다.
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

export const publicEnvSchema = z.object({
  // 백엔드 계약 확정 전 임시 기본값. 확정 후 .env.local로 지정한다.
  // z.httpUrl()은 hostname을 도메인 형식으로 제한해 localhost를 거부하므로 protocol만 제한한다.
  NEXT_PUBLIC_API_BASE_URL: z
    .preprocess(
      emptyToUndefined,
      z.url({ protocol: /^https?$/ }).default("http://localhost:8080"),
    )
    .transform((u) => u.replace(/\/+$/, "")), // 끝 슬래시 제거
  NEXT_PUBLIC_API_MOCKING: z.preprocess(
    emptyToUndefined,
    z.enum(["enabled", "disabled"]).default("disabled"),
  ),
});
export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(
  raw: Record<string, string | undefined>,
): PublicEnv {
  return publicEnvSchema.parse(raw);
}

// Next는 process.env.NEXT_PUBLIC_X 를 "그 이름 그대로" 쓴 곳만 빌드 때 값으로 치환한다.
// process.env 전체를 넘기면 클라이언트 번들에서 값이 비므로 키를 하나씩 적는다.
export const env = parsePublicEnv({
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_API_MOCKING: process.env.NEXT_PUBLIC_API_MOCKING,
});

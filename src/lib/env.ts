import { z } from "zod";

// 빈 문자열(`NEXT_PUBLIC_X=`)은 "값 없음"으로 보고 기본값을 쓰게 한다.
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

/**
 * 기본 URL 뒤에 경로를 이어 붙이므로(buildApiUrl) 인증정보·query·hash가 있으면 안 된다.
 * - 인증정보: 클라이언트 번들에 그대로 노출된다.
 * - query·hash: `…?x=1` + `/path`처럼 경로가 query·hash 안으로 들어가 요청 주소가 깨진다.
 * 빈 `?`·`#`는 URL 객체에서 search·hash가 ""로 보이므로 원문 문자로도 검사한다.
 */
function isPlainBaseUrl(raw: string): boolean {
  // zod 4는 z.url() 검사가 실패해도 refine을 실행한다. 형식 오류는 z.url()이 이미 보고했으므로 넘긴다.
  if (!URL.canParse(raw)) return true;
  if (raw.includes("?") || raw.includes("#")) return false;
  const url = new URL(raw);
  return url.username === "" && url.password === "";
}

export const publicEnvSchema = z.object({
  // 백엔드 계약 확정 전 임시 기본값. 확정 후 .env.local로 지정한다.
  // z.httpUrl()은 hostname을 도메인 형식으로 제한해 localhost를 거부하므로 protocol만 제한한다.
  NEXT_PUBLIC_API_BASE_URL: z
    .preprocess(
      emptyToUndefined,
      z.url({ protocol: /^https?$/ }).default("http://localhost:8080"),
    )
    .refine(isPlainBaseUrl, {
      message: "API 기본 URL에 인증정보·query(?)·hash(#)를 넣을 수 없습니다",
    })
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

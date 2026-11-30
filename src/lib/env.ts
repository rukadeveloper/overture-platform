import { z } from "zod";

// 빈 문자열(`NEXT_PUBLIC_X=`)은 "값 없음"으로 보고 기본값을 쓰게 한다.
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

/** 개발·테스트에서 API 기본 URL을 지정하지 않았을 때 쓰는 값(백엔드 계약 확정 전 임시). */
export const DEV_API_BASE_URL = "http://localhost:8080";

/** NEXT_PUBLIC_AUTH_PROVIDERS를 지정하지 않았을 때 켜는 로그인 제공자(4종 전부). */
export const DEFAULT_AUTH_PROVIDERS = "x,discord,google,kakao";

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

/**
 * 쉼표 구분 문자열 → 제공자 id 배열. 앞뒤 공백 제거, 빈 조각 무시, 중복 제거(처음 나온 순서 유지).
 * 값이 없거나 공백뿐이면 기본값(4종). 문자열이 아니면 그대로 넘겨 스키마가 오류로 보고하게 한다.
 */
function splitProviderList(v: unknown): unknown {
  if (v === undefined) return splitProviderList(DEFAULT_AUTH_PROVIDERS);
  if (typeof v !== "string") return v;
  if (v.trim() === "") return splitProviderList(DEFAULT_AUTH_PROVIDERS);
  const ids = v
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "");
  return [...new Set(ids)];
}

/**
 * 공개 환경값 스키마.
 * NEXT_PUBLIC_API_BASE_URL은 값이 없으면 null이다. 개발·테스트의 localhost 기본값은
 * parsePublicEnv가 nodeEnv를 보고 넣는다 — 운영(production) 빌드는 localhost로 조용히 붙지 않는다(PR #5 리뷰 권고 1).
 */
export const publicEnvSchema = z.object({
  // z.httpUrl()은 hostname을 도메인 형식으로 제한해 localhost를 거부하므로 protocol만 제한한다.
  NEXT_PUBLIC_API_BASE_URL: z
    .preprocess(emptyToUndefined, z.url({ protocol: /^https?$/ }).optional())
    .refine((u) => u === undefined || isPlainBaseUrl(u), {
      message: "API 기본 URL에 인증정보·query(?)·hash(#)를 넣을 수 없습니다",
    })
    .transform((u) => (u === undefined ? null : u.replace(/\/+$/, ""))), // 끝 슬래시 제거
  NEXT_PUBLIC_API_MOCKING: z.preprocess(
    emptyToUndefined,
    z.enum(["enabled", "disabled"]).default("disabled"),
  ),
  /** 쉼표 구분 제공자 id. 비우면 4종 전부. 형식만 검사(소문자 영문), 알 수 없는 id는 features/auth에서 거른다 */
  NEXT_PUBLIC_AUTH_PROVIDERS: z.preprocess(
    splitProviderList,
    z
      .array(
        z.string().regex(/^[a-z]+$/, {
          message:
            "NEXT_PUBLIC_AUTH_PROVIDERS는 쉼표로 구분한 소문자 영문 id여야 합니다(예: x,discord,google,kakao)",
        }),
      )
      .min(1, {
        message: "NEXT_PUBLIC_AUTH_PROVIDERS에 제공자 id가 하나도 없습니다",
      }),
  ),
});
export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * 공개 환경값을 검증한다.
 * - API 기본 URL이 없을 때: nodeEnv가 "production"이면 null(요청 시점에 fetcher가 FetcherUsageError),
 *   아니면 DEV_API_BASE_URL. 값이 있으면 모드와 관계없이 그 값을 검증한다.
 * - 값이 없다는 이유로 throw하지 않는다 — 모듈 로드 때 던지면 클라이언트 번들에서 앱 전체가 깨진다.
 *   형식이 틀린 값은 지금처럼 ZodError를 던진다(설정 실수를 빌드·개발 중에 드러낸다).
 */
export function parsePublicEnv(
  raw: Record<string, string | undefined>,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): PublicEnv {
  const baseUrl = emptyToUndefined(raw.NEXT_PUBLIC_API_BASE_URL);
  return publicEnvSchema.parse({
    ...raw,
    NEXT_PUBLIC_API_BASE_URL:
      baseUrl === undefined && nodeEnv !== "production"
        ? DEV_API_BASE_URL
        : baseUrl,
  });
}

// Next는 process.env.NEXT_PUBLIC_X 를 "그 이름 그대로" 쓴 곳만 빌드 때 값으로 치환한다.
// process.env 전체를 넘기면 클라이언트 번들에서 값이 비므로 키를 하나씩 적는다.
export const env = parsePublicEnv({
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_API_MOCKING: process.env.NEXT_PUBLIC_API_MOCKING,
  NEXT_PUBLIC_AUTH_PROVIDERS: process.env.NEXT_PUBLIC_AUTH_PROVIDERS,
});

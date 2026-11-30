import { z } from "zod";
import {
  hasForbiddenNicknameChar,
  visibleLength,
} from "@/features/auth/schemas/nickname-rules";

/*
 * 인증·온보딩 계약(백엔드 계약 전 가정 계약 — ARCHITECTURE 「P2 결정 기록」 결정 1).
 * 계약이 확정되면 필드 이름·오류 코드만 이 파일에서 고친다.
 *
 * 개인정보 최소 수집(FR-4): 실명·전화번호·주소 필드를 만들지 않는다. no-pii.test.ts가 이 파일의
 * 모든 export 스키마 키를 검사한다. 응답에 이메일·출생연도도 넣지 않는다(FE가 쓰지 않는 값).
 */

/** PRD-A FR-4·343줄의 순서: X · 디스코드 · 구글 · 카카오 */
export const AUTH_PROVIDER_IDS = ["x", "discord", "google", "kakao"] as const;
export const authProviderSchema = z.enum(AUTH_PROVIDER_IDS);
export type AuthProvider = z.infer<typeof authProviderSchema>;

/**
 * 온보딩 진행 상태(서버가 정한다). 단계 화면은 이 값에서 파생한다 — 클라이언트 단계 상태를 따로 두지 않는다.
 * 결정 3 B안(저장 없이 종료): 만 14세 미만 판정은 403 `UNDER_MIN_AGE` 응답으로만 오고, 그 순간 서버가
 * 계정·소셜 식별자·세션을 폐기한다. 그래서 "가입 불가로 남아 있는 계정" 상태(`blocked_under_age`)는 없다 —
 * 서버가 그런 값을 보내면 계정이 남았다는 뜻이므로 계약 위반으로 보고 스키마 오류로 막는다.
 */
export const onboardingStatusSchema = z.enum([
  "needs_birth_year",
  "needs_nickname",
  "complete",
]);
export type OnboardingStatus = z.infer<typeof onboardingStatusSchema>;

/** 미성년 보호 플래그(FR-30). 서버가 출생연도로 계산한다. 출생연도를 모르면 true */
export const minorProtectionSchema = z.object({ isMinor: z.boolean() });
export type MinorProtection = z.infer<typeof minorProtectionSchema>;

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;
const codePoints = (s: string) => [...s].length;

/**
 * 닉네임 입력·요청 공용. 앞뒤 공백을 지우고 NFC로 정규화한 뒤 검사한다.
 * - NFC: 조합형 한글(초성+중성 자모)과 완성형이 같은 닉네임으로 저장·비교되게 한다(백엔드도 같은 기준).
 * - 길이: 코드 포인트 2~20자, 그리고 "보이는 글자"(결합 문자·서식·공백 제외) 2자 이상.
 * - 금지 문자: 보이지 않는 문자 전반. ZWJ·VS16·태그 문자는 이모지 결합 안에서만 허용(규칙: nickname-rules.ts).
 */
export const nicknameSchema = z
  .string()
  .trim()
  .normalize("NFC")
  .refine((s) => codePoints(s) >= NICKNAME_MIN, {
    message: "닉네임은 2자 이상이에요",
  })
  .refine((s) => codePoints(s) <= NICKNAME_MAX, {
    message: "닉네임은 20자까지 쓸 수 있어요",
  })
  .refine((s) => !hasForbiddenNicknameChar(s), {
    message: "닉네임에 쓸 수 없는 문자가 있어요",
  })
  .refine((s) => visibleLength(s) >= NICKNAME_MIN, {
    message: "닉네임은 2자 이상이에요",
  });

/**
 * 태어난 해 입력(문자열) → 숫자. 상한(올해)은 서버가 검사한다 — 렌더 중 현재 시각을 읽지 않는다(제약 4).
 * `\d`는 u 플래그 없이 ASCII 숫자만 맞으므로 전각 숫자는 실패한다.
 */
export const birthYearInputSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, { message: "태어난 해를 숫자 4자리로 입력해 주세요" })
  .transform(Number)
  .pipe(
    z.number().int().min(1900, { message: "1900년 이후로 입력해 주세요" }),
  );

/** 요청은 strict — 정의하지 않은 키(실명·전화번호 등)를 보내면 파싱 실패 */
export const birthYearRequestSchema = z.strictObject({
  birthYear: z.number().int().min(1900).max(9999),
});
export type BirthYearRequest = z.infer<typeof birthYearRequestSchema>;
export const nicknameRequestSchema = z.strictObject({
  nickname: nicknameSchema,
});
export type NicknameRequest = z.infer<typeof nicknameRequestSchema>;
/** 목 전용 로그인(MSW `POST /__mock/auth/sign-in`) 요청. 실제 로그인은 백엔드 OAuth 시작 URL로 이동한다 */
export const mockSignInRequestSchema = z.strictObject({
  provider: authProviderSchema,
});
export type MockSignInRequest = z.infer<typeof mockSignInRequestSchema>;

/** 응답은 기본 object(모르는 키는 버림) — 백엔드가 더 보내도 화면에 닿지 않는다 */
export const sessionUserSchema = z
  .object({
    id: z.string().min(1),
    provider: authProviderSchema,
    nickname: z.string().min(1).nullable(),
    onboarding: onboardingStatusSchema,
    protection: minorProtectionSchema,
  })
  .superRefine((u, ctx) => {
    if (u.onboarding === "complete" && u.nickname === null) {
      ctx.addIssue({
        code: "custom",
        path: ["nickname"],
        message: "가입을 마친 계정에는 닉네임이 있어야 합니다",
      });
    }
    if (u.onboarding === "needs_birth_year" && !u.protection.isMinor) {
      ctx.addIssue({
        code: "custom",
        path: ["protection", "isMinor"],
        message: "출생연도 확인 전에는 미성년으로 보호해야 합니다",
      });
    }
  });
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const sessionResponseSchema = z.object({ user: sessionUserSchema });
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const authErrorCodeSchema = z.enum([
  "UNAUTHENTICATED", // 401
  "UNDER_MIN_AGE", // 403 만 14세 미만(결정 3 B안: 서버가 계정·세션을 폐기한 뒤 보낸다)
  "INVALID_BIRTH_YEAR", // 422
  "INVALID_NICKNAME", // 422
  "NICKNAME_TAKEN", // 409 (백엔드가 중복을 막을 경우)
  "ONBOARDING_STATE_MISMATCH", // 409 이미 끝난 단계를 다시 보냄
]);
export type AuthErrorCode = z.infer<typeof authErrorCodeSchema>;
export const authErrorBodySchema = z.object({
  code: authErrorCodeSchema,
  message: z.string().optional(),
});
export type AuthErrorBody = z.infer<typeof authErrorBodySchema>;

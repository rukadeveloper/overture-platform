// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  AUTH_PROVIDER_IDS,
  authErrorBodySchema,
  authProviderSchema,
  birthYearInputSchema,
  birthYearRequestSchema,
  mockSignInRequestSchema,
  nicknameRequestSchema,
  nicknameSchema,
  onboardingStatusSchema,
  sessionResponseSchema,
  sessionUserSchema,
} from "@/features/auth/schemas/auth";

const firstMessage = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("authProviderSchema", () => {
  it("4종을 PRD 순서(X·디스코드·구글·카카오)로 둔다", () => {
    expect(AUTH_PROVIDER_IDS).toEqual(["x", "discord", "google", "kakao"]);
  });

  it.each(["line", "X", ""])("알 수 없는 제공자(%j)는 실패한다", (v) => {
    expect(authProviderSchema.safeParse(v).success).toBe(false);
  });
});

describe("nicknameSchema", () => {
  it("앞뒤 공백을 지운다", () => {
    expect(nicknameSchema.parse(" 새벽컷 ")).toBe("새벽컷");
  });

  it("1자는 실패하고 2자 이상 문구를 준다", () => {
    expect(firstMessage(nicknameSchema.safeParse("가"))).toBe("닉네임은 2자 이상이에요");
    // 공백을 지운 뒤 길이를 잰다
    expect(firstMessage(nicknameSchema.safeParse("  가  "))).toBe("닉네임은 2자 이상이에요");
  });

  it("20자(코드 포인트, 한글·이모지 섞음)는 통과하고 21자는 실패한다", () => {
    // 🎨는 UTF-16 2칸이지만 코드 포인트 1개다.
    const twenty = "합작🎨".repeat(6) + "컷🎨"; // (2+1)*6 + 2 = 20
    expect([...twenty].length).toBe(20);
    expect(twenty.length).toBeGreaterThan(20);
    expect(nicknameSchema.safeParse(twenty).success).toBe(true);

    const twentyOne = twenty + "가";
    expect(firstMessage(nicknameSchema.safeParse(twentyOne))).toBe(
      "닉네임은 20자까지 쓸 수 있어요",
    );
  });

  it.each([
    ["개행", "가\n나"],
    ["탭", "가\t나"],
    ["NUL", "가\u0000나"],
    ["RLO(U+202E)", "가\u202E나"],
    ["LRI(U+2066)", "가\u2066나"],
    ["RLM(U+200F)", "가\u200F나"],
    ["줄 구분자(U+2028)", "가\u2028나"],
  ])("%s가 있으면 실패한다", (_label, value) => {
    expect(firstMessage(nicknameSchema.safeParse(value))).toBe(
      "닉네임에 쓸 수 없는 문자가 있어요",
    );
  });

  // 금지 집합의 모든 코드 포인트를 하나씩 확인한다(정규식에서 하나를 지우면 실패하도록, qa 권고 1).
  // 숫자로 적어 소스에 보이지 않는 문자를 두지 않는다.
  const BIDI_CONTROL = [
    0x061c, // ALM
    0x200e, // LRM
    0x200f, // RLM
    0x202a, // LRE
    0x202b, // RLE
    0x202c, // PDF
    0x202d, // LRO
    0x202e, // RLO
    0x2066, // LRI
    0x2067, // RLI
    0x2068, // FSI
    0x2069, // PDI
  ];
  const LINE_SEPARATORS = [0x2028, 0x2029];
  const CC_BOUNDARIES = [0x00, 0x1f, 0x7f, 0x80, 0x9f];
  const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

  it.each(
    [...BIDI_CONTROL, ...LINE_SEPARATORS, ...CC_BOUNDARIES].map((cp) => [hex(cp), cp] as const),
  )("%s가 들어 있으면 실패한다", (_label, cp) => {
    const value = `가${String.fromCodePoint(cp)}나`;
    expect(firstMessage(nicknameSchema.safeParse(value))).toBe(
      "닉네임에 쓸 수 없는 문자가 있어요",
    );
  });

  it.each([0x200d, 0x20, 0xa0, 0x2010].map((cp) => [hex(cp), cp] as const))(
    "금지 집합 바로 옆·허용 문자 %s는 통과한다",
    (_label, cp) => {
      expect(nicknameSchema.safeParse(`가${String.fromCodePoint(cp)}나`).success).toBe(true);
    },
  );

  // PR #22 리뷰 권고 6: 보이지 않는 문자 전반. 숫자 코드 포인트로만 적는다.
  const INVISIBLE = [
    [0x00ad, "소프트 하이픈(Cf)"],
    [0x200b, "폭 없는 공백(Cf)"],
    [0x2060, "단어 결합자(Cf)"],
    [0xfeff, "BOM·폭 없는 줄바꿈 금지 공백(Cf)"],
    [0x180e, "몽골어 모음 구분자(Cf)"],
    [0x115f, "한글 초성 채움"],
    [0x1160, "한글 중성 채움"],
    [0x3164, "한글 채움"],
    [0xffa0, "반각 한글 채움"],
    [0xe0000, "태그 블록 시작(미할당)"],
    [0xe0001, "언어 태그"],
    [0xe0020, "태그 공백"],
    [0xe0041, "태그 A"],
    [0xe007f, "태그 취소"],
  ] as const;

  it.each(INVISIBLE.map(([cp, label]) => [hex(cp), label, cp] as const))(
    "%s(%s)가 들어 있으면 실패한다",
    (_hex, _label, cp) => {
      expect(firstMessage(nicknameSchema.safeParse(`가${String.fromCodePoint(cp)}나`))).toBe(
        "닉네임에 쓸 수 없는 문자가 있어요",
      );
    },
  );

  it("채움 문자만으로 된 닉네임(빈칸처럼 보임)은 실패한다", () => {
    const fillers = String.fromCodePoint(0x3164, 0x3164, 0x3164);
    expect(firstMessage(nicknameSchema.safeParse(fillers))).toBe("닉네임에 쓸 수 없는 문자가 있어요");
  });

  it.each([
    ["짝 없는 앞 서로게이트", 0xd800],
    ["짝 없는 뒤 서로게이트", 0xdc00],
    ["짝 없는 앞 서로게이트(끝)", 0xdbff],
  ])("%s가 있으면 실패한다", (_label, unit) => {
    expect(firstMessage(nicknameSchema.safeParse(`가${String.fromCharCode(unit)}나`))).toBe(
      "닉네임에 쓸 수 없는 문자가 있어요",
    );
  });

  it("짝이 맞는 서로게이트(아스트랄 문자)는 통과한다", () => {
    const astral = String.fromCodePoint(0x1f3a8, 0x20000); // 🎨, CJK 확장 B
    expect(nicknameSchema.safeParse(`가${astral}`).success).toBe(true);
  });

  it("NFC로 정규화한다(조합형 한글 → 완성형)", () => {
    // ᄀ(U+1100) + ᅡ(U+1161) → 가(U+AC00)
    const decomposed = String.fromCodePoint(0x1100, 0x1161, 0x1102, 0x1161);
    expect(nicknameSchema.parse(` ${decomposed} `)).toBe(String.fromCodePoint(0xac00, 0xb098));
  });

  it("길이는 NFC 뒤에 잰다(조합형 40 코드 포인트 = 완성형 20자 → 통과)", () => {
    const decomposed20 = String.fromCodePoint(0x1100, 0x1161).repeat(20);
    expect([...decomposed20].length).toBe(40);
    expect(nicknameSchema.parse(decomposed20)).toBe(String.fromCodePoint(0xac00).repeat(20));
    const decomposed21 = String.fromCodePoint(0x1100, 0x1161).repeat(21);
    expect(firstMessage(nicknameSchema.safeParse(decomposed21))).toBe("닉네임은 20자까지 쓸 수 있어요");
  });

  it("결합 문자(é = e + U+0301)도 NFC로 합쳐 길이를 잰다", () => {
    const value = `e${String.fromCodePoint(0x0301)}a`;
    expect(nicknameSchema.parse(value)).toBe(`${String.fromCodePoint(0xe9)}a`);
  });

  it("ZWJ로 이은 이모지(👩\u200D🎨)는 통과한다", () => {
    expect(nicknameSchema.parse("👩\u200D🎨그림")).toBe("👩\u200D🎨그림");
  });
});

describe("birthYearInputSchema", () => {
  it.each([
    ["2001", 2001],
    [" 2001 ", 2001],
    ["1900", 1900],
  ])("%j → %i", (input, expected) => {
    expect(birthYearInputSchema.parse(input)).toBe(expected);
  });

  it.each([
    ["3자리", "201"],
    ["5자리", "20011"],
    ["문자 섞임", "20a1"],
    ["전각 숫자", "２００１"],
    ["빈 값", ""],
    ["음수", "-201"],
  ])("%s(%j)는 4자리 문구로 실패한다", (_label, input) => {
    expect(firstMessage(birthYearInputSchema.safeParse(input))).toBe(
      "태어난 해를 숫자 4자리로 입력해 주세요",
    );
  });

  it("1899는 1900년 이후 문구로 실패한다", () => {
    expect(firstMessage(birthYearInputSchema.safeParse("1899"))).toBe(
      "1900년 이후로 입력해 주세요",
    );
  });
});

describe("요청 스키마(strict)", () => {
  it("birthYearRequestSchema: 정상 값은 통과한다", () => {
    expect(birthYearRequestSchema.parse({ birthYear: 2001 })).toEqual({ birthYear: 2001 });
  });

  it.each([
    ["phone 키", { birthYear: 2001, phone: "x" }],
    ["정수가 아님", { birthYear: 2001.5 }],
    ["1900 미만", { birthYear: 1899 }],
    ["문자열", { birthYear: "2001" }],
  ])("birthYearRequestSchema: %s면 실패한다", (_label, body) => {
    expect(birthYearRequestSchema.safeParse(body).success).toBe(false);
  });

  it("nicknameRequestSchema: 닉네임을 다듬어 통과시키고, 정의 밖 키(realName)는 실패한다", () => {
    expect(nicknameRequestSchema.parse({ nickname: " 새벽컷 " })).toEqual({ nickname: "새벽컷" });
    expect(
      nicknameRequestSchema.safeParse({ nickname: "새벽컷", realName: "x" }).success,
    ).toBe(false);
  });

  it("mockSignInRequestSchema: 알려진 제공자만, 정의 밖 키는 실패한다", () => {
    expect(mockSignInRequestSchema.parse({ provider: "kakao" })).toEqual({ provider: "kakao" });
    expect(mockSignInRequestSchema.safeParse({ provider: "line" }).success).toBe(false);
    expect(
      mockSignInRequestSchema.safeParse({ provider: "kakao", phone: "x" }).success,
    ).toBe(false);
  });
});

const user = (overrides: Record<string, unknown> = {}) => ({
  id: "usr_mock_discord",
  provider: "discord",
  nickname: "새벽컷",
  onboarding: "complete",
  protection: { isMinor: false },
  ...overrides,
});

describe("sessionUserSchema", () => {
  it.each([
    ["needs_birth_year(보호 중)", user({ onboarding: "needs_birth_year", nickname: null, protection: { isMinor: true } })],
    ["needs_nickname(성인)", user({ onboarding: "needs_nickname", nickname: null })],
    ["needs_nickname(미성년)", user({ onboarding: "needs_nickname", nickname: null, protection: { isMinor: true } })],
    ["complete(성인)", user()],
    ["complete(미성년)", user({ protection: { isMinor: true } })],
  ])("%s 예시는 통과한다", (_label, value) => {
    expect(sessionUserSchema.safeParse(value).success).toBe(true);
  });

  it("complete인데 nickname이 null이면 실패한다", () => {
    const r = sessionUserSchema.safeParse(user({ nickname: null }));
    expect(r.success).toBe(false);
    expect(r.error!.issues[0].path).toEqual(["nickname"]);
  });

  it("needs_birth_year인데 isMinor가 false면 실패한다(모르면 보호)", () => {
    const r = sessionUserSchema.safeParse(
      user({ onboarding: "needs_birth_year", nickname: null, protection: { isMinor: false } }),
    );
    expect(r.success).toBe(false);
    expect(r.error!.issues[0].path).toEqual(["protection", "isMinor"]);
  });

  it("결정 3 B안: blocked_under_age 상태는 계약 밖이라 실패한다(가입 불가 계정은 남지 않는다)", () => {
    expect(onboardingStatusSchema.safeParse("blocked_under_age").success).toBe(false);
    expect(
      sessionUserSchema.safeParse(user({ onboarding: "blocked_under_age", protection: { isMinor: true } }))
        .success,
    ).toBe(false);
  });

  it.each([
    ["빈 id", user({ id: "" })],
    ["알 수 없는 제공자", user({ provider: "line" })],
    ["빈 닉네임", user({ nickname: "" })],
    ["protection 없음", user({ protection: undefined })],
    ["isMinor가 문자열", user({ protection: { isMinor: "false" } })],
  ])("%s이면 실패한다", (_label, value) => {
    expect(sessionUserSchema.safeParse(value).success).toBe(false);
  });

  it("sessionResponseSchema는 user를 감싼다", () => {
    expect(sessionResponseSchema.parse({ user: user() })).toEqual({ user: user() });
    expect(sessionResponseSchema.safeParse(user()).success).toBe(false);
  });
});

describe("authErrorBodySchema", () => {
  it("알려진 code와 선택 message를 통과시킨다", () => {
    expect(authErrorBodySchema.parse({ code: "UNDER_MIN_AGE" })).toEqual({ code: "UNDER_MIN_AGE" });
    expect(authErrorBodySchema.parse({ code: "NICKNAME_TAKEN", message: "이미 있어요" })).toEqual({
      code: "NICKNAME_TAKEN",
      message: "이미 있어요",
    });
  });

  it.each([{ code: "SOMETHING_ELSE" }, { message: "x" }, "UNDER_MIN_AGE", null])(
    "알 수 없는 code·형식(%j)은 실패한다",
    (body) => {
      expect(authErrorBodySchema.safeParse(body).success).toBe(false);
    },
  );
});

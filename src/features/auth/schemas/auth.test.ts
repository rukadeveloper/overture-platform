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

  // U+200D(ZWJ)는 기능 4(PR #23 권고)부터 이모지 사이에서만 허용 — 한글 사이 ZWJ는 아래 「보이는 글자 규칙」에서 거부를 단언한다.
  it.each([0x20, 0xa0, 0x2010].map((cp) => [hex(cp), cp] as const))(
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

describe("nicknameSchema — 보이는 글자 규칙(PR #23 리뷰 권고 1·2)", () => {
  /** 코드 포인트 목록 → 문자열(소스에 보이지 않는 문자 원문을 두지 않는다) */
  const cps = (...points: number[]) => String.fromCodePoint(...points);
  const FORBIDDEN = "닉네임에 쓸 수 없는 문자가 있어요";
  const TOO_SHORT = "닉네임은 2자 이상이에요";
  const msg = (value: string) => firstMessage(nicknameSchema.safeParse(value));

  // 하위 지역 국기 England: 검은 깃발 + 태그 g b e n g + 태그 끝
  const ENGLAND = cps(0x1f3f4, 0xe0067, 0xe0062, 0xe0065, 0xe006e, 0xe0067, 0xe007f);

  it.each([
    ["ZWJ 두 개", cps(0x200d, 0x200d), FORBIDDEN],
    ["점자 빈칸 두 개(U+2800)", cps(0x2800, 0x2800), FORBIDDEN],
    ["VS16 두 개", cps(0xfe0f, 0xfe0f), FORBIDDEN],
    ["CGJ 두 개(U+034F)", cps(0x034f, 0x034f), FORBIDDEN],
    ["이체자 선택자 보충(U+E0100) 두 개", cps(0xe0100, 0xe0100), FORBIDDEN],
    ["몽골어 이체자 선택자(U+180B·U+180C)", cps(0x180b, 0x180c), FORBIDDEN],
    ["결합 문자만(U+0300·U+0301)", cps(0x0300, 0x0301), TOO_SHORT],
    ["한글 사이 ZWJ(새벽 ZWJ 컷)", `새벽${cps(0x200d)}컷`, FORBIDDEN],
  ])("리뷰어 재현 입력 — %s는 거부", (_label, value, expected) => {
    expect(msg(value)).toBe(expected);
  });

  it.each([
    ["ZWNJ(U+200C) — 한국어 서비스라 허용하지 않음", `가${cps(0x200c)}나`],
    ["VS15(U+FE0E)", `${cps(0x2764, 0xfe0e)}가`],
    ["한글 뒤 VS16", `가${cps(0xfe0f)}나`],
    ["끝에 남은 ZWJ", `가${cps(0x1f600, 0x200d)}`],
    ["앞이 그림 문자여도 뒤가 한글인 ZWJ", cps(0x1f600, 0x200d, 0xac00)],
    ["태그 끝이 없는 하위 지역 국기", `팬${cps(0x1f3f4, 0xe0067, 0xe0062)}`],
    ["검은 깃발 없이 태그 문자", `팬${cps(0xe0067, 0xe0062, 0xe007f)}`],
    ["키캡 기호 없는 VS16 + U+20E3", `가${cps(0xfe0f, 0x20e3)}`],
    ["기호 뒤 VS16인데 키캡 아님", `${cps(0x31, 0xfe0f)}가`],
    ["보이지 않는 수학 연산자(U+2061)", `가${cps(0x2061)}나`],
    ["아랍 숫자 기호(Cf, U+0600)", `가${cps(0x0600)}나`],
  ])("%s → 금지 문자", (_label, value) => {
    expect(msg(value)).toBe(FORBIDDEN);
  });

  it.each([
    ["결합 문자 + 한 글자", `가${cps(0x0300)}`],
    ["공백 사이 한 글자(공백은 보이는 글자가 아님)", `가${cps(0x3000)}${cps(0x3000)}`],
    ["그림 문자 하나 + VS16(하트)", cps(0x2764, 0xfe0f)],
    ["키캡 하나(1 + VS16 + U+20E3)", cps(0x31, 0xfe0f, 0x20e3)],
    ["하위 지역 국기 하나", ENGLAND],
  ])("보이는 글자가 1자뿐(%s)이면 2자 이상 문구", (_label, value) => {
    expect(msg(value)).toBe(TOO_SHORT);
  });

  it.each([
    ["ZWJ 가족 이모지", cps(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467)],
    ["국기(🇰🇷)", cps(0x1f1f0, 0x1f1f7)],
    ["피부색 변형(👍🏽) + 글자", `${cps(0x1f44d, 0x1f3fd)}팬`],
    ["피부색 + ZWJ(여성·중간 피부색·노트북)", cps(0x1f469, 0x1f3fd, 0x200d, 0x1f4bb)],
    ["하트 + VS16 + 글자", `${cps(0x2764, 0xfe0f)}새벽`],
    ["키캡 두 개(1·2)", cps(0x31, 0xfe0f, 0x20e3, 0x32, 0xfe0f, 0x20e3)],
    ["무지개 깃발(흰 깃발 + VS16 + ZWJ + 무지개)", cps(0x1f3f3, 0xfe0f, 0x200d, 0x1f308)],
    ["커플(VS16 뒤 ZWJ)", cps(0x1f469, 0x200d, 0x2764, 0xfe0f, 0x200d, 0x1f468)],
    ["잉글랜드 국기 + 글자", `${ENGLAND}팬`],
    ["NFD 한글(조합형 새벽)", cps(0x1109, 0x1162, 0x1107, 0x1167, 0x11a8)],
    ["옛한글(ᄒᆞᆫ글)", `${cps(0x1112, 0x119e, 0x11ab)}글`],
    ["일본어", "あかつき"],
    ["결합 문자가 붙은 라틴(é + a)", `e${cps(0x0301)}a`],
  ])("정상 입력 — %s는 통과", (_label, value) => {
    const result = nicknameSchema.safeParse(value);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  // PR #24 리뷰 권고 3 (a)(b)(d)
  /** 검은 깃발 + 태그(ASCII 문자열을 태그 문자로) + 태그 끝 */
  const subdivisionFlag = (tag: string) =>
    cps(0x1f3f4, ...[...tag].map((c) => 0xe0000 + c.charCodeAt(0)), 0xe007f);

  it.each([
    ["음표 머리 없음(U+1D159) 두 개", cps(0x1d159, 0x1d159)],
    ["사용자 정의 영역(U+E000·U+E001)", cps(0xe000, 0xe001)],
    ["사용자 정의 영역 끝(U+F8FF) + 글자", `${cps(0xf8ff)}가나`],
    ["보충 사용자 정의 영역(U+F0000) + 글자", `${cps(0xf0000)}가나`],
    ["미할당(U+0378) 두 개", cps(0x0378, 0x0378)],
    ["비문자(U+FFFE·U+FFFF)", cps(0xfffe, 0xffff)],
    ["비문자(U+FDD0) + 글자", `가${cps(0xfdd0)}나`],
    ["비문자(U+10FFFF) + 글자", `가나${cps(0x10ffff)}`],
    ["검은 깃발 + 태그 HIDDEN + 태그 끝", `${subdivisionFlag("HIDDEN")}팬`],
    ["RGI 아닌 하위 지역(uscas)", `${subdivisionFlag("uscas")}팬`],
    ["대문자 태그(GBENG)", `${subdivisionFlag("GBENG")}팬`],
    ["태그 공백 섞기(gb eng)", `${subdivisionFlag("gb eng")}팬`],
    ["RGI 태그 + 긴 꼬리(gbengxyz)", `${subdivisionFlag("gbengxyz")}팬`],
    ["결합 문자 18개 쌓기", `가${cps(...Array.from({ length: 18 }, () => 0x0301))}나`],
    ["한 글자 뒤 결합 문자 3개", `x${cps(0x0301, 0x0302, 0x0303)}y`],
  ])("%s → 금지 문자", (_label, value) => {
    expect(msg(value)).toBe(FORBIDDEN);
  });

  it.each([
    ["스코틀랜드 국기 + 글자", `${subdivisionFlag("gbsct")}팬`],
    ["웨일스 국기 + 글자", `${subdivisionFlag("gbwls")}팬`],
    ["검은 깃발 단독 + 글자", `${cps(0x1f3f4)}팬`],
    ["해적 깃발(검은 깃발 + ZWJ + 해골 + VS16) + 글자", `${cps(0x1f3f4, 0x200d, 0x2620, 0xfe0f)}팬`],
    ["한 글자 뒤 결합 문자 2개", `x${cps(0x0301, 0x0302)}y`],
    ["태국어(자음 + 모음 부호 + 성조 부호)", cps(0x0e01, 0x0e34, 0x0e48, 0x0e07)],
  ])("정상 입력 — %s는 통과", (_label, value) => {
    const result = nicknameSchema.safeParse(value);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  it("NFD 한글은 NFC 완성형으로 저장된다", () => {
    expect(nicknameSchema.parse(cps(0x1109, 0x1162, 0x1107, 0x1167, 0x11a8))).toBe("새벽");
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

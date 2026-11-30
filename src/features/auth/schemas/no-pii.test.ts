// @vitest-environment node
import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as schemas from "@/features/auth/schemas/auth";
import { isPiiKey } from "@/features/auth/testing/assert-no-pii-inputs";

/*
 * P2 완료 조건 ① "실명·전화번호 입력 필드가 없음"(FR-4)을 계약 단계에서 고정한다.
 * auth.ts가 export하는 모든 zod 스키마를 재귀로 돌며 객체 키를 모으고, 금지 키가 0개인지 본다.
 * 새 스키마를 export하면 자동으로 검사 대상이 된다.
 */

/** 안쪽 스키마가 하나인 래퍼(innerType) */
const WRAPPERS = new Set([
  "optional",
  "nullable",
  "default",
  "prefault",
  "nonoptional",
  "readonly",
  "catch",
  "success",
]);
/** 키가 없는 값 스키마 */
const LEAVES = new Set([
  "string",
  "number",
  "int",
  "boolean",
  "bigint",
  "enum",
  "literal",
  "undefined",
  "null",
  "void",
  "nan",
  "date",
  "never", // strictObject의 catchall(정의 밖 키 거부). looseObject의 unknown·any는 일부러 넣지 않는다(모르는 키를 통과시킴)
  "transform", // pipe의 변환 단계(입력·출력 스키마는 pipe가 따로 순회한다)
]);

type Def = {
  type: string;
  shape?: Record<string, z.ZodType>;
  catchall?: z.ZodType;
  innerType?: z.ZodType;
  in?: z.ZodType;
  out?: z.ZodType;
  element?: z.ZodType;
  options?: readonly z.ZodType[];
  left?: z.ZodType;
  right?: z.ZodType;
  keyType?: z.ZodType;
  valueType?: z.ZodType;
  items?: readonly z.ZodType[];
  rest?: z.ZodType | null;
};

const defOf = (schema: z.ZodType) => schema._zod.def as unknown as Def;

/** 스키마 안의 모든 객체 키. 모르는 type이 나오면 던진다(새 래퍼가 검사를 건너뛰지 않게) */
function collectKeys(schema: z.ZodType, path: string, out: Map<string, string[]>): void {
  const def = defOf(schema);
  const visit = (child: z.ZodType | null | undefined, step: string) => {
    if (child) collectKeys(child, `${path}${step}`, out);
  };
  switch (def.type) {
    case "object":
      for (const [key, child] of Object.entries(def.shape ?? {})) {
        out.set(key, [...(out.get(key) ?? []), `${path}.${key}`]);
        visit(child, `.${key}`);
      }
      visit(def.catchall, ".<catchall>");
      return;
    case "pipe":
      visit(def.in, "<in>");
      visit(def.out, "<out>");
      return;
    case "array":
      visit(def.element, "[]");
      return;
    case "union":
      def.options?.forEach((o, i) => visit(o, `<|${i}>`));
      return;
    case "intersection":
      visit(def.left, "<&L>");
      visit(def.right, "<&R>");
      return;
    case "record":
      visit(def.keyType, "<key>");
      visit(def.valueType, "<value>");
      return;
    case "tuple":
      def.items?.forEach((o, i) => visit(o, `[${i}]`));
      visit(def.rest, "[...]");
      return;
    default:
      if (WRAPPERS.has(def.type)) {
        visit(def.innerType, `<${def.type}>`);
        return;
      }
      if (LEAVES.has(def.type)) return;
      throw new Error(`no-pii 검사기가 모르는 zod type "${def.type}" (${path}) — 순회 규칙을 추가하세요`);
  }
}

const exportedSchemas: Array<[string, z.ZodType]> = Object.entries(schemas).flatMap(
  ([name, value]): Array<[string, z.ZodType]> =>
    value instanceof z.ZodType ? [[name, value]] : [],
);

function allKeys(): Map<string, string[]> {
  const keys = new Map<string, string[]>();
  for (const [name, schema] of exportedSchemas) collectKeys(schema, name, keys);
  return keys;
}

describe("금지 키 검사기(isPiiKey)", () => {
  it.each([
    "name",
    "Name",
    "realName",
    "real_name",
    "fullName",
    "legalName",
    "firstName",
    "last_name",
    "givenName",
    "familyName",
    "surname",
    "phone",
    "phoneNumber",
    "PHONE_NUMBER",
    "mobile",
    "mobileNo",
    "tel",
    "telephone",
    "tel_no",
    "address",
    "addressLine1",
    "zip",
    "zipcode",
    "postalCode",
    "postal_code",
    "ssn",
    "residentNumber",
    // 낱말 경계 뒤쪽 묶음
    "contactPhone",
    "user_phone",
    "homeAddress",
    "displayName",
  ])("%s는 금지 키다", (key) => {
    expect(isPiiKey(key)).toBe(true);
  });

  it.each([
    "nickname",
    "Nickname",
    "username",
    "id",
    "provider",
    "onboarding",
    "protection",
    "isMinor",
    "birthYear",
    "code",
    "message",
    "user",
    "named",
    "hotel",
  ])("%s는 통과한다", (key) => {
    expect(isPiiKey(key)).toBe(false);
  });
});

describe("auth 스키마 — 실명·전화번호·주소 키 없음(FR-4, 완료 조건 ①)", () => {
  it("export된 zod 스키마를 실제로 순회한다(빈 검사 통과 방지)", () => {
    const names = exportedSchemas.map(([name]) => name);
    expect(names).toEqual(
      expect.arrayContaining([
        "sessionResponseSchema",
        "sessionUserSchema",
        "birthYearRequestSchema",
        "nicknameRequestSchema",
        "authErrorBodySchema",
      ]),
    );
    const keys = allKeys();
    expect(keys.size).toBeGreaterThan(0);
    // 대표 키를 실제로 모았는지(래퍼·superRefine 안쪽까지 들어갔는지)
    for (const key of ["user", "nickname", "isMinor", "birthYear", "code", "provider"]) {
      expect(keys.has(key), key).toBe(true);
    }
  });

  it("모든 객체 키가 금지 패턴과 맞지 않는다", () => {
    const violations = [...allKeys()].filter(([key]) => isPiiKey(key)).map(([, at]) => at.join(", "));
    expect(violations, violations.join("\n")).toEqual([]);
  });

  it("응답에 이메일·출생연도 키가 없다(FE가 쓰지 않는 값)", () => {
    const keys = new Map<string, string[]>();
    collectKeys(schemas.sessionResponseSchema, "sessionResponseSchema", keys);
    for (const key of keys.keys()) {
      expect(key).not.toMatch(/mail|birth|^age$/i);
    }
  });

  it("검사기는 모르는 zod type을 만나면 실패한다", () => {
    expect(() => collectKeys(z.lazy(() => z.string()), "lazy", new Map())).toThrow(/모르는 zod type "lazy"/);
    // looseObject는 정의 밖 키를 통과시키므로(catchall unknown) 검사기가 받아들이지 않는다.
    expect(() => collectKeys(z.looseObject({ id: z.string() }), "loose", new Map())).toThrow(
      /모르는 zod type "unknown"/,
    );
  });

  it("검사기는 래퍼 안쪽의 금지 키를 찾는다(자체 검사)", () => {
    const keys = new Map<string, string[]>();
    collectKeys(
      z.object({
        a: z.object({ realName: z.string() }).optional(),
        b: z.array(z.object({ phone: z.string() })).nullable(),
        c: z.string().transform(Number).pipe(z.number()),
        d: z.union([z.object({ address: z.string() }), z.null()]),
      }),
      "test",
      keys,
    );
    expect([...keys.keys()].filter(isPiiKey).sort()).toEqual(["address", "phone", "realName"]);
  });
});

describe("응답은 모르는 키를 버리고, 요청은 거부한다", () => {
  const user = {
    id: "usr_mock_discord",
    provider: "discord",
    nickname: "새벽컷",
    onboarding: "complete",
    protection: { isMinor: false },
  };

  it("sessionResponseSchema: phone·realName·email·birthYear를 담아 보내도 결과에 없다", () => {
    const parsed = schemas.sessionResponseSchema.parse({
      user: { ...user, phone: "x", realName: "x", email: "x", birthYear: 2001 },
      phone: "x",
    });
    expect(Object.keys(parsed)).toEqual(["user"]);
    expect(Object.keys(parsed.user).sort()).toEqual(
      ["id", "nickname", "onboarding", "protection", "provider"].sort(),
    );
  });

  it.each([
    ["birthYearRequestSchema", schemas.birthYearRequestSchema, { birthYear: 2001 }],
    ["nicknameRequestSchema", schemas.nicknameRequestSchema, { nickname: "새벽컷" }],
    ["mockSignInRequestSchema", schemas.mockSignInRequestSchema, { provider: "kakao" }],
  ] as const)("%s: phone·realName이 있으면 실패한다", (_name, schema, valid) => {
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse({ ...valid, phone: "x" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, realName: "x" }).success).toBe(false);
  });
});

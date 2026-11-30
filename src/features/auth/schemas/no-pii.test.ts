// @vitest-environment node
/// <reference types="vite/client" />
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as schemas from "@/features/auth/schemas/auth";
import { isPiiKey } from "@/features/auth/testing/assert-no-pii-inputs";

/*
 * P2 완료 조건 ① "실명·전화번호 입력 필드가 없음"(FR-4)을 계약 단계에서 고정한다.
 * auth 도메인(src/features/auth·src/mocks/auth 아래 전부)의 모든 .ts·.tsx 모듈이 export하는 zod 스키마를 재귀로 돌며
 * 객체 키를 모으고, 금지 키가 0개인지 본다. 새 파일·새 스키마를 만들면 자동으로 검사 대상이 된다(PR #22 권고 5).
 * 정의 밖 키를 받아들이는 스키마(catchall이 never가 아닌 객체, 문자열 키 record)는 키를 다 알 수 없으므로
 * 실패한다(권고 4).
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
  entries?: Record<string, string | number>;
  values?: readonly unknown[];
};

const defOf = (schema: z.ZodType) => schema._zod.def as unknown as Def;

/** 스키마 안의 모든 객체 키. 모르는 type이 나오면 던진다(새 래퍼가 검사를 건너뛰지 않게) */
function collectKeys(schema: z.ZodType, path: string, out: Map<string, string[]>): void {
  const def = defOf(schema);
  const visit = (child: z.ZodType | null | undefined, step: string) => {
    if (child) collectKeys(child, `${path}${step}`, out);
  };
  const addKey = (key: string, at: string) => out.set(key, [...(out.get(key) ?? []), at]);
  switch (def.type) {
    case "object":
      for (const [key, child] of Object.entries(def.shape ?? {})) {
        addKey(key, `${path}.${key}`);
        visit(child, `.${key}`);
      }
      // catchall 없음(strip: 모르는 키를 버림) 또는 never(strict: 거부)만 허용한다. looseObject(unknown)·
      // .catchall(z.string()) 등은 정의 밖 키(phone 등)를 결과에 남기므로 실패한다.
      if (def.catchall && defOf(def.catchall).type !== "never") {
        throw new Error(
          `no-pii 검사기: ${path}의 catchall이 never가 아닙니다("${defOf(def.catchall).type}") — 정의 밖 키를 받아들이는 객체는 쓸 수 없습니다`,
        );
      }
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
    case "record": {
      // 키가 enum·literal로 정해진 record만 허용하고, 그 키 값들도 금지 키 검사에 넣는다.
      const keyDef = def.keyType ? defOf(def.keyType) : null;
      const finiteKeys =
        keyDef?.type === "enum"
          ? Object.values(keyDef.entries ?? {})
          : keyDef?.type === "literal"
            ? (keyDef.values ?? [])
            : null;
      if (finiteKeys === null) {
        throw new Error(
          `no-pii 검사기: ${path}의 record 키가 "${keyDef?.type}"입니다 — 임의 문자열 키는 금지 키를 막을 수 없어 쓸 수 없습니다(enum·literal 키만)`,
        );
      }
      for (const key of finiteKeys) addKey(String(key), `${path}<key:${String(key)}>`);
      visit(def.valueType, "<value>");
      return;
    }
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

/**
 * auth 도메인 모듈 자동 수집(테스트 파일 제외). 경로 키는 "/src/..." 형식.
 * import.meta.glob은 Vite(Vitest)가 변환 때 펼친다 — 인자는 리터럴이어야 한다.
 */
const authModules = import.meta.glob<Record<string, unknown>>(
  [
    "/src/features/auth/**/*.{ts,tsx}",
    "/src/mocks/auth/**/*.{ts,tsx}",
    "!**/*.test.{ts,tsx}",
  ],
  { eager: true },
);

type CollectedSchema = { file: string; name: string; schema: z.ZodType };

const collectedSchemas: CollectedSchema[] = Object.entries(authModules).flatMap(([file, mod]) =>
  Object.entries(mod).flatMap(([name, value]): CollectedSchema[] =>
    value instanceof z.ZodType ? [{ file, name, schema: value }] : [],
  ),
);

const exportedSchemas: Array<[string, z.ZodType]> = collectedSchemas.map(
  ({ file, name, schema }) => [`${file}#${name}`, schema],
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
    // PR #22 리뷰 이월 (3)
    "cellphone",
    "cellPhone",
    "cell_phone",
    "handphone",
    "handPhone",
    "hp",
    "HP",
    "hp_no",
    "hpNumber",
    "zip_code",
    "zipCode",
    "postcode",
    "post_code",
    "addr",
    "addr1",
    "addr_line1",
    "user_addr",
    "homeAddr",
    // PR #25 권고: kebab·camel 표기 정규화
    "addrLine1",
    "addr-line1",
    "zip-code",
    "post-code",
    "postCode",
    "hp-no",
    "cell-phone",
    "real-name",
    "phone-number",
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
    // PR #22 리뷰 이월 (3) 경계: 새 패턴이 일반 낱말을 잡지 않는다
    "http",
    "hpMax",
    "shp",
    "additional",
    "adder",
    "postcard",
    "zipper",
    "cellCount",
    // 정규화 뒤에도 통과해야 하는 키
    "nickname-hint",
    "birth-year",
    "add-role",
    "display-order",
  ])("%s는 통과한다", (key) => {
    expect(isPiiKey(key)).toBe(false);
  });
});

describe("auth 스키마 — 실명·전화번호·주소 키 없음(FR-4, 완료 조건 ①)", () => {
  it("export된 zod 스키마를 실제로 순회한다(빈 검사 통과 방지)", () => {
    const names = collectedSchemas.map(({ name }) => name);
    expect(names).toEqual(
      expect.arrayContaining([
        "sessionResponseSchema",
        "sessionUserSchema",
        "birthYearRequestSchema",
        "nicknameRequestSchema",
        "authErrorBodySchema",
        // src/mocks/auth
        "mockAccountSchema",
        "mockAuthStateSchema",
        "mockScenarioRequestSchema",
      ]),
    );
    // auth.ts의 zod export는 빠짐없이 들어 있다.
    const fromAuth = collectedSchemas
      .filter(({ file }) => file === "/src/features/auth/schemas/auth.ts")
      .map(({ name }) => name)
      .sort();
    const expectedFromAuth = Object.entries(schemas)
      .filter(([, v]) => v instanceof z.ZodType)
      .map(([n]) => n)
      .sort();
    expect(fromAuth).toEqual(expectedFromAuth);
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
      /catchall이 never가 아닙니다\("unknown"\)/,
    );
  });

  it("검사기는 정의 밖 키를 받아들이는 객체·record를 실패시킨다(PR #22 권고 4)", () => {
    expect(() =>
      collectKeys(z.object({ id: z.string() }).catchall(z.string()), "catchall", new Map()),
    ).toThrow(/catchall이 never가 아닙니다\("string"\)/);
    expect(() =>
      collectKeys(z.object({ a: z.object({}).passthrough() }), "passthrough", new Map()),
    ).toThrow(/catchall이 never가 아닙니다/);
    expect(() => collectKeys(z.record(z.string(), z.number()), "record", new Map())).toThrow(
      /record 키가 "string"/,
    );
    // strip(기본)·strict(never)는 통과
    expect(() => collectKeys(z.object({ id: z.string() }), "strip", new Map())).not.toThrow();
    expect(() => collectKeys(z.strictObject({ id: z.string() }), "strict", new Map())).not.toThrow();
  });

  it("enum·literal 키 record는 허용하고, 그 키 값도 금지 키 검사에 넣는다", () => {
    const keys = new Map<string, string[]>();
    collectKeys(z.record(z.enum(["nickname", "phone"]), z.boolean()), "r", keys);
    collectKeys(z.record(z.literal("address"), z.boolean()), "l", keys);
    expect([...keys.keys()].sort()).toEqual(["address", "nickname", "phone"]);
    expect([...keys.keys()].filter(isPiiKey).sort()).toEqual(["address", "phone"]);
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

describe("검사 대상 자동 수집(PR #22 권고 5)", () => {
  /** 디스크의 auth 도메인 .ts·.tsx(테스트 제외, 하위 폴더 전부). glob과 독립적으로 세어 누락을 드러낸다 */
  function diskFiles(dir: string): string[] {
    return readdirSync(path.resolve(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) => {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return diskFiles(rel);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [`/${rel}`] : [];
    });
  }

  it("glob이 디스크의 auth 도메인 .ts 파일을 모두 불러온다(새 파일이 생기면 자동 포함)", () => {
    const onDisk = [
      ...diskFiles("src/features/auth"),
      ...diskFiles("src/mocks/auth"),
    ].sort();
    expect(Object.keys(authModules).sort()).toEqual(onDisk);
    expect(onDisk).toEqual(
      expect.arrayContaining([
        "/src/features/auth/schemas/auth.ts",
        "/src/mocks/auth/db.ts",
        "/src/mocks/auth/handlers.ts",
      ]),
    );
  });

  it("테스트 파일은 수집하지 않는다", () => {
    expect(Object.keys(authModules).some((f) => /\.test\.tsx?$/.test(f))).toBe(false);
  });
});

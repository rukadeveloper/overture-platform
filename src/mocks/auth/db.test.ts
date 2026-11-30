// jsdom 환경(window.sessionStorage 있음) — 브라우저 저장 경로를 검사한다. Node 메모리 경로는 아래 별도 블록.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionUserSchema } from "@/features/auth/schemas/auth";
import {
  applyScenario,
  deleteSessionAccount,
  getSessionAccount,
  MOCK_AUTH_STORAGE_KEY,
  resetMockAuthDb,
  signIn,
  signOut,
  toSessionUser,
  updateAccount,
} from "@/mocks/auth/db";
import { mockSession, mockUser } from "@/mocks/auth/fixtures";

const TODAY = "2026-12-01";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("목 DB — 계정·세션", () => {
  it("resetMockAuthDb 뒤에는 세션이 없다", () => {
    signIn("kakao");
    resetMockAuthDb();
    expect(getSessionAccount()).toBeNull();
    expect(window.sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY)).toBeNull();
  });

  it("signIn: 없으면 needs_birth_year 계정을 만들고, 있으면 재사용한다", () => {
    const created = signIn("kakao");
    expect(created).toEqual({
      id: "usr_mock_kakao",
      provider: "kakao",
      nickname: null,
      onboarding: "needs_birth_year",
      birthYear: null,
    });
    updateAccount({ birthYear: 1999, onboarding: "needs_nickname" });
    signOut();
    expect(getSessionAccount()).toBeNull();
    expect(signIn("kakao")).toMatchObject({ id: "usr_mock_kakao", onboarding: "needs_nickname" });
  });

  it("updateAccount는 세션이 없으면 던지고, 계약 밖 값(빈 닉네임)도 거부한다", () => {
    expect(() => updateAccount({ nickname: "새벽컷" })).toThrow(/세션 계정이 없습니다/);
    signIn("x");
    expect(() => updateAccount({ nickname: "" })).toThrow();
  });

  it("deleteSessionAccount(결정 3 B안): 계정과 세션을 모두 지운다 — 다른 계정은 남는다", () => {
    signIn("google");
    signIn("kakao");
    deleteSessionAccount();
    expect(getSessionAccount()).toBeNull();
    const stored = JSON.parse(window.sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY)!);
    expect(stored.accounts.map((a: { id: string }) => a.id)).toEqual(["usr_mock_google"]);
    expect(JSON.stringify(stored)).not.toContain("usr_mock_kakao");
  });
});

describe("목 DB — sessionStorage 저장·복원(전체 페이지 이동에도 같은 탭 유지)", () => {
  it("저장한 상태를 다시 읽는다(모듈 메모리가 아니라 저장소 기준)", () => {
    signIn("discord");
    updateAccount({ birthYear: 1999, onboarding: "needs_nickname" });
    const raw = window.sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY);
    expect(raw).not.toBeNull();

    // 새 페이지처럼: 저장소에 같은 값만 남기고 다시 읽는다.
    resetMockAuthDb();
    window.sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, raw!);
    expect(getSessionAccount()).toMatchObject({ id: "usr_mock_discord", birthYear: 1999 });
  });

  it.each([
    ["JSON이 아님", "{"],
    ["형식이 다름", JSON.stringify({ accounts: "x" })],
    ["정의 밖 키", JSON.stringify({ accounts: [], sessionAccountId: null, extra: 1 })],
  ])("저장값이 깨졌으면(%s) 빈 상태로 시작한다", (_label, raw) => {
    window.sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, raw);
    expect(getSessionAccount()).toBeNull();
    expect(() => signIn("x")).not.toThrow();
  });

  it("sessionStorage가 막혀 있으면 메모리로 동작한다", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("거부", "SecurityError");
    });
    signIn("google");
    expect(getSessionAccount()).toMatchObject({ id: "usr_mock_google" });
    resetMockAuthDb();
    expect(getSessionAccount()).toBeNull();
  });
});

describe("목 DB — 서버(window 없음)는 메모리", () => {
  it("window가 없으면 메모리에 저장하고 resetMockAuthDb로 비운다", () => {
    vi.stubGlobal("window", undefined);
    signIn("x");
    expect(getSessionAccount()).toMatchObject({ id: "usr_mock_x" });
    resetMockAuthDb();
    expect(getSessionAccount()).toBeNull();
  });
});

describe("toSessionUser·applyScenario", () => {
  it("출생연도가 없으면 미성년 보호, 있으면 기준일로 판정", () => {
    const account = signIn("discord");
    expect(toSessionUser(account, TODAY).protection.isMinor).toBe(true);
    const adult = updateAccount({ birthYear: 1990, onboarding: "needs_nickname" });
    expect(toSessionUser(adult, TODAY).protection.isMinor).toBe(false);
  });

  it("저장된 연도가 판정 밖(기준일보다 미래)이면 보호 쪽(isMinor true)", () => {
    const account = { ...signIn("discord"), birthYear: 2030, onboarding: "needs_nickname" as const };
    expect(toSessionUser(account, TODAY).protection.isMinor).toBe(true);
  });

  it.each(["new", "needs_nickname", "adult", "minor"] as const)(
    "%s 시나리오 결과는 세션 사용자 스키마를 통과한다",
    (name) => {
      applyScenario(name, { today: TODAY });
      const account = getSessionAccount()!;
      expect(sessionUserSchema.safeParse(toSessionUser(account, TODAY)).success).toBe(true);
    },
  );

  it("provider를 주면 그 제공자 계정으로, 없으면 discord", () => {
    applyScenario("adult", { today: TODAY, provider: "kakao" });
    expect(getSessionAccount()!.provider).toBe("kakao");
    applyScenario("adult", { today: TODAY });
    expect(getSessionAccount()!.provider).toBe("discord");
  });
});

describe("fixtures", () => {
  it("mockUser·mockSession은 스키마를 거쳐 만든다", () => {
    expect(mockUser()).toEqual({
      id: "usr_mock_discord",
      provider: "discord",
      nickname: "새벽컷",
      onboarding: "complete",
      protection: { isMinor: false },
    });
    expect(mockSession({ protection: { isMinor: true } }).user.protection.isMinor).toBe(true);
  });

  it("계약 밖 조합은 픽스처에서도 실패한다", () => {
    expect(() => mockUser({ onboarding: "needs_birth_year", nickname: null })).toThrow(); // isMinor false
    expect(() => mockUser({ nickname: null })).toThrow(); // complete인데 닉네임 없음
  });
});

describe("의존 방향", () => {
  /** src 아래 테스트가 아닌 파일 중 src/mocks 밖 */
  function productFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return full.endsWith(`${path.sep}mocks`) ? [] : productFiles(full);
      }
      if (!/\.(?:ts|tsx)$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return [];
      return [full];
    });
  }

  it("제품 코드(src/mocks 밖)는 목 인증 모듈(@/mocks/auth)을 import하지 않는다", () => {
    const root = path.resolve(process.cwd(), "src");
    const files = productFiles(root);
    expect(files.length).toBeGreaterThan(10);
    const offenders = files
      .filter((f) => /["']@\/mocks\/auth\//.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(process.cwd(), f));
    expect(offenders).toEqual([]);
  });
});

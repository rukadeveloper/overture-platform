// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  AUTH_PROVIDER_META,
  enabledProviders,
} from "@/features/auth/providers";
import { AUTH_PROVIDER_IDS } from "@/features/auth/schemas/auth";
import { parsePublicEnv } from "@/lib/env";

describe("AUTH_PROVIDER_META", () => {
  it("4종 모두 자기 id와 문구를 가진다", () => {
    for (const id of AUTH_PROVIDER_IDS) {
      expect(AUTH_PROVIDER_META[id].id).toBe(id);
    }
  });

  it("문구는 각 브랜드 가이드를 따른다(카카오는 완성형 \"카카오 로그인\", 그 밖은 …로 계속하기)", () => {
    expect(AUTH_PROVIDER_META.kakao.label).toBe("카카오 로그인");
    expect(AUTH_PROVIDER_META.google.label).toBe("Google로 계속하기");
    expect(AUTH_PROVIDER_META.discord.label).toBe("Discord로 계속하기");
    expect(AUTH_PROVIDER_META.x.label).toBe("X로 계속하기");
  });
});

describe("enabledProviders", () => {
  it("env 순서와 관계없이 AUTH_PROVIDER_IDS 순서로 돌려준다", () => {
    expect(enabledProviders(["kakao", "x"]).map((p) => p.id)).toEqual(["x", "kakao"]);
  });

  it("env 기본값(미설정)이면 4종 전부", () => {
    const ids = parsePublicEnv({}).NEXT_PUBLIC_AUTH_PROVIDERS;
    expect(enabledProviders(ids)).toEqual(AUTH_PROVIDER_IDS.map((id) => AUTH_PROVIDER_META[id]));
  });

  it("알 수 없는 id가 있으면 RangeError(설정 오류를 조용히 넘기지 않는다)", () => {
    expect(() => enabledProviders(["line"])).toThrow(RangeError);
    expect(() => enabledProviders(["google", "line"])).toThrow(/line/);
  });

  it("빈 배열이면 RangeError", () => {
    expect(() => enabledProviders([])).toThrow(RangeError);
  });
});

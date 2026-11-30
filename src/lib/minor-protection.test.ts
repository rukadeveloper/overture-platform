// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  canExposeContact,
  canReceiveDirectMessage,
  exposableLinks,
  type ProtectionSubject,
} from "@/lib/minor-protection";

/*
 * FR-30 미성년 보호 규칙 고정(fe-conventions 7·8절). 미성년이거나 모르면 숨긴다.
 */

const minor: ProtectionSubject = { protection: { isMinor: true } };
const adult: ProtectionSubject = { protection: { isMinor: false } };
const links = ["https://example.test/a", "https://example.test/b"] as const;

describe("canExposeContact", () => {
  it.each([
    ["미성년", minor, false],
    ["성인", adult, true],
    ["모름(null)", null, false],
    ["모름(undefined)", undefined, false],
  ])("%s → %s", (_label, subject, expected) => {
    expect(canExposeContact(subject)).toBe(expected);
  });

  it("세션 사용자처럼 다른 필드가 함께 있어도 protection만 본다", () => {
    const user = { id: "usr_mock_kakao", nickname: "새벽컷", protection: { isMinor: true } };
    expect(canExposeContact(user)).toBe(false);
  });
});

describe("exposableLinks", () => {
  it("성인이면 링크를 그대로 돌려준다", () => {
    expect(exposableLinks(adult, links)).toEqual(links);
  });

  it.each([
    ["미성년", minor],
    ["모름(null)", null],
    ["모름(undefined)", undefined],
  ])("%s이면 빈 배열", (_label, subject) => {
    expect(exposableLinks(subject, links)).toEqual([]);
  });
});

describe("canReceiveDirectMessage(합작 밖 1:1 메시지)", () => {
  it.each([
    ["미성년", minor, false],
    ["성인", adult, true],
    ["모름(null)", null, false],
    ["모름(undefined)", undefined, false],
  ])("%s → %s", (_label, subject, expected) => {
    expect(canReceiveDirectMessage(subject)).toBe(expected);
  });
});

describe("의존 방향", () => {
  it("lib는 features를 import하지 않는다(타입은 구조로만 받는다)", () => {
    const source = readFileSync(path.resolve(process.cwd(), "src/lib/minor-protection.ts"), "utf8");
    expect(source).not.toMatch(/from\s+["']@\/features\//);
  });
});

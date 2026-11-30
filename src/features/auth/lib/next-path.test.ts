import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeNextPath,
  NEXT_PATH_STORAGE_KEY,
  rememberNextPath,
  safeNextPath,
} from "@/features/auth/lib/next-path";

afterEach(() => {
  // 저장소를 막는 spy를 먼저 되돌려야 정리할 수 있다.
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("safeNextPath — 허용", () => {
  it.each([
    ["/home", "/home"],
    ["/c/abc?x=1#y", "/c/abc?x=1#y"],
    ["/", "/"],
    ["/explore?q=%ED%95%A9%EC%9E%91", "/explore?q=%ED%95%A9%EC%9E%91"],
    // 정규화된 값을 돌려준다
    ["/a/./b/../c", "/a/c"],
    ["/합작", "/%ED%95%A9%EC%9E%91"],
    // 인증 화면과 이름만 비슷한 경로는 통과
    ["/loginhelp", "/loginhelp"],
    ["/authors", "/authors"],
  ])("%j → %j", (raw, expected) => {
    expect(safeNextPath(raw)).toBe(expected);
  });

  it("512자는 통과한다", () => {
    const raw = "/" + "a".repeat(511);
    expect(safeNextPath(raw)).toBe(raw);
  });
});

describe("safeNextPath — 거부(오픈 리다이렉트·스크립트 URL·인증 화면 고리)", () => {
  it.each([
    ["프로토콜 상대 URL", "//evil.example"],
    ["프로토콜 상대 URL(경로 포함)", "//evil.example/home"],
    ["슬래시+역슬래시", "/\\evil.example"],
    ["역슬래시+슬래시", "\\/evil.example"],
    ["역슬래시 두 개", "\\\\evil.example"],
    ["경로 중간 역슬래시", "/a\\b"],
    ["절대 URL", "https://evil.example"],
    ["같은 이름의 절대 URL", "https://overture.invalid/home"],
    ["javascript: URL", "javascript:alert(1)"],
    ["대소문자 섞은 javascript:", "JaVaScRiPt:alert(1)"],
    ["data: URL", "data:text/html,<script>alert(1)</script>"],
    ["슬래시 없는 상대 경로", "home"],
    ["점 상대 경로", "./home"],
    ["빈 문자열", ""],
    ["탭으로 // 쪼개기", "/\t/evil.example"],
    ["개행으로 // 쪼개기", "/\n/evil.example"],
    ["CR", "/\r/evil.example"],
    ["앞 공백", " /home"],
    ["경로 안 공백", "/a b"],
    ["NUL", "/a\u0000"],
    ["DEL", "/a\u007F"],
    ["C1 제어 문자", "/a\u0085"],
    ["줄 구분자(U+2028)", "/a\u2028b"],
    ["인코딩한 //", "/%2F%2Fevil.example"],
    ["인코딩한 //(소문자)", "/%2f%2fevil.example"],
    ["인코딩한 /\\", "/%5Cevil.example"],
    ["인코딩한 탭", "/%09/evil.example"],
    ["잘못된 % 인코딩", "/%E0%A4%A"],
    ["로그인", "/login"],
    ["로그인(쿼리)", "/login?next=/home"],
    ["콜백", "/auth/callback"],
    ["/auth", "/auth"],
    ["온보딩", "/onboarding"],
    ["가입 제한", "/onboarding/blocked"],
    ["대문자 로그인", "/LOGIN"],
    [".. 정규화로 로그인", "/home/../login"],
    ["인코딩한 로그인 글자", "/%6Cogin"],
  ])("%s(%j)", (_label, raw) => {
    expect(safeNextPath(raw)).toBeNull();
  });

  it("513자는 거부한다", () => {
    expect(safeNextPath("/" + "a".repeat(512))).toBeNull();
  });

  it.each([123, null, undefined, {}, ["/home"], new URL("https://overture.invalid/home")])(
    "문자열이 아닌 값(%j)은 거부한다",
    (raw) => {
      expect(safeNextPath(raw)).toBeNull();
    },
  );
});

describe("rememberNextPath·consumeNextPath", () => {
  it("저장한 경로를 한 번만 꺼낸다(두 번째는 null)", () => {
    rememberNextPath("/c/abc?x=1");
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBe("/c/abc?x=1");
    expect(consumeNextPath()).toBe("/c/abc?x=1");
    expect(consumeNextPath()).toBeNull();
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBeNull();
  });

  it('rememberNextPath("//evil") 뒤 consumeNextPath()는 null이다', () => {
    rememberNextPath("//evil");
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBeNull();
    expect(consumeNextPath()).toBeNull();
  });

  it("거부된 값을 저장하려 하면 지난 시도의 경로를 지운다", () => {
    rememberNextPath("/home");
    rememberNextPath("https://evil.example");
    expect(consumeNextPath()).toBeNull();
  });

  it("저장소 값이 바뀌어 있어도(다른 코드·확장 프로그램) 꺼낼 때 다시 검사한다", () => {
    window.sessionStorage.setItem(NEXT_PATH_STORAGE_KEY, "//evil.example");
    expect(consumeNextPath()).toBeNull();
    // 위험한 값도 지운다
    expect(window.sessionStorage.getItem(NEXT_PATH_STORAGE_KEY)).toBeNull();
  });

  it("sessionStorage.setItem이 throw해도 예외가 밖으로 나오지 않는다", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("용량 초과", "QuotaExceededError");
    });
    expect(() => rememberNextPath("/home")).not.toThrow();
    expect(consumeNextPath()).toBeNull();
  });

  it("getItem·removeItem이 throw해도 consumeNextPath는 null을 돌려준다", () => {
    window.sessionStorage.setItem(NEXT_PATH_STORAGE_KEY, "/home");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("거부", "SecurityError");
    });
    expect(consumeNextPath()).toBeNull();
  });

  it("sessionStorage 접근 자체가 throw해도(보안 정책) 두 함수 모두 조용히 넘어간다", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("거부", "SecurityError");
    });
    expect(() => rememberNextPath("/home")).not.toThrow();
    expect(consumeNextPath()).toBeNull();
  });
});

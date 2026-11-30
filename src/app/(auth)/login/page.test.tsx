import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertNoPiiInputs } from "@/features/auth/testing/assert-no-pii-inputs";
import { createQueryWrapper } from "@/lib/testing/query-wrapper";
import LoginPage, { metadata } from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

beforeEach(() => {
  document.documentElement.className = "dark";
});

afterEach(() => {
  document.documentElement.className = "";
});

function renderPage() {
  const { wrapper: Wrapper } = createQueryWrapper();
  return render(
    <Wrapper>
      <LoginPage />
    </Wrapper>,
  );
}

describe("/login", () => {
  it('제목 "로그인 · 오버추어"', () => {
    expect(metadata.title).toBe("로그인 · 오버추어");
  });

  it("h1, 안내 문구(실명·전화번호를 받지 않음), 만 14세 안내", () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "오버추어 시작하기" })).toBeInTheDocument();
    expect(screen.getByText(/실명과 전화번호는 받지 않아요/)).toBeInTheDocument();
    expect(screen.getByText("만 14세 이상만 가입할 수 있어요.")).toBeInTheDocument();
  });

  it("기본 설정(4종)이면 제공자 버튼 4개, 입력란 0개, 개인정보 검사 통과(완료 조건 ①)", () => {
    renderPage();

    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(document.querySelectorAll("input, select, textarea")).toHaveLength(0);
    expect(() => assertNoPiiInputs(document.body)).not.toThrow();
  });

  it("렌더 중 쿼리·세션 요청을 만들지 않는다(정적 페이지 — fetch 0회)", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderPage();

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

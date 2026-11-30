import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KitGalleryPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

/** 목차 순서대로의 섹션 id. 섹션을 추가하면 여기에 한 줄을 더한다(숫자 포함 id도 허용). */
const SECTION_IDS = [
  "color",
  "cut-status",
  "typography",
  "radius",
  "shadow",
  "motion",
  "button",
  "chip",
  "card",
  "cut-motif",
  "states",
  "theme",
  "form",
];

const CUT_STATUS_LABELS = [
  "모집 중",
  "배정됨",
  "러프",
  "선화",
  "채색",
  "완성",
  "검수 완료",
  "빈 구간",
  "규격 확인",
];

describe("KitGalleryPage (/dev/kit)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("production에서는 페이지와 메타데이터 모두 404로 끝난다", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(() => KitGalleryPage()).toThrow("NOT_FOUND");
    expect(() => generateMetadata()).toThrow("NOT_FOUND");
  });

  it("개발 환경 메타데이터는 검색 제외 제목을 돌려준다", () => {
    expect(generateMetadata()).toEqual({
      title: "kit 모음 (개발)",
      robots: { index: false },
    });
  });

  it("1단계 제목 kit 모음을 보여준다", () => {
    render(<KitGalleryPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "kit 모음" }),
    ).toBeInTheDocument();
  });

  it("컷 상태 9종을 라벨과 토큰 이름으로 모두 보여준다", () => {
    render(<KitGalleryPage />);

    const section = screen.getByRole("region", { name: "컷 상태" });
    for (const label of CUT_STATUS_LABELS) {
      expect(within(section).getByText(label)).toBeInTheDocument();
    }
    expect(within(section).getAllByRole("listitem")).toHaveLength(9);
    expect(within(section).getByText("--cut-alert")).toBeInTheDocument();
  });

  it("목차 링크가 기대한 섹션 id를 순서대로 가리키고, 섹션 수와 링크 수가 같다", () => {
    const { container } = render(<KitGalleryPage />);

    const toc = screen.getByRole("navigation", { name: "목차" });
    const hrefs = within(toc)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(SECTION_IDS.map((id) => `#${id}`));

    const sections = container.querySelectorAll("section[id]");
    expect(sections).toHaveLength(hrefs.length);
    for (const id of SECTION_IDS) {
      const section = container.querySelector(`section[id="${id}"]`);
      expect(section, id).not.toBeNull();
      expect(section).toHaveAttribute("aria-labelledby", `${id}-title`);
    }
  });

  it("kit 섹션(버튼·칩·카드)에 기능 5 컴포넌트 견본이 있다", () => {
    render(<KitGalleryPage />);

    const buttons = screen.getByRole("region", { name: "버튼" });
    for (const variant of ["primary", "secondary", "outline", "ghost", "destructive"]) {
      // 변형마다 sm·md·lg·icon 4개
      expect(buttons.querySelectorAll(`[data-variant="${variant}"]`).length, variant).toBeGreaterThanOrEqual(4);
    }
    // P2 기능 5: loading은 진짜 disabled가 아니라 aria-disabled(포커스 유지)
    expect(within(buttons).getByText("임시 저장", { selector: "[aria-busy='true']" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(within(buttons).getByRole("link", { name: "카드 견본으로 이동" })).toHaveAttribute(
      "href",
      "#card",
    );

    const chips = screen.getByRole("region", { name: "칩" });
    expect(chips.querySelectorAll("[data-tone]:not(button)")).toHaveLength(8); // 정적 칩 4톤 × 2크기
    const toggles = within(chips).getAllByRole("button");
    expect(toggles.some((t) => t.getAttribute("aria-pressed") === "true")).toBe(true);
    expect(toggles.some((t) => t.getAttribute("aria-pressed") === "false")).toBe(true);
    expect(toggles.some((t) => t.hasAttribute("disabled"))).toBe(true);

    const cards = screen.getByRole("region", { name: "카드" });
    for (const variant of ["surface", "raised", "outline"]) {
      expect(cards.querySelector(`[data-slot="card"][data-variant="${variant}"]`), variant).not.toBeNull();
    }
    expect(cards.querySelector('[data-interactive="true"]')).not.toBeNull();
  });

  it("컷 모티프 섹션에 상태 배지 9종(라벨), CUT 태그, 타임라인 3크기·플레이헤드·정보용 예가 있다", () => {
    render(<KitGalleryPage />);

    const motif = screen.getByRole("region", { name: "컷 모티프" });
    const mdBadges = within(motif).getByRole("list", { name: "상태 배지 md" });
    for (const label of CUT_STATUS_LABELS) {
      expect(within(mdBadges).getByText(label)).toHaveAttribute("data-status");
    }
    expect(mdBadges.querySelectorAll("[data-status]")).toHaveLength(9);

    for (const tag of ["CUT 01", "CUT 09", "CUT 12", "CUT 120"]) {
      expect(within(motif).getByText(tag)).toBeInTheDocument();
    }

    for (const size of ["sm", "md", "lg"]) {
      expect(motif.querySelector(`[aria-hidden="true"][data-size="${size}"]`), size).not.toBeNull();
    }
    const lefts = [...motif.querySelectorAll<HTMLElement>("[data-playhead]")].map((h) => h.style.left);
    expect(lefts).toEqual(expect.arrayContaining(["0%", "40%", "100%"]));

    const info = within(motif).getByRole("img", { name: /^컷 6개 · / });
    expect(within(motif).getByText(info.getAttribute("aria-label")!)).toBeInTheDocument();
  });

  it("상태 섹션에 D-day 6종(같은 today), 빈 상태·오류(행동 있음·없음), 로딩 3·6줄이 있다", () => {
    render(<KitGalleryPage />);

    const states = screen.getByRole("region", { name: "상태" });
    const ddays = within(states).getByRole("list", { name: "D-day 배지" });
    const texts = [...ddays.querySelectorAll("time")].map((t) => t.textContent);
    expect(texts).toEqual(["마감 D+2", "마감 D-DAY", "마감 D-1", "마감 D-3", "마감 D-5", "공개 D-14"]);
    const tones = [...ddays.querySelectorAll("[data-tone]")].map((b) => b.getAttribute("data-tone"));
    expect(tones).toEqual(["past", "urgent", "urgent", "urgent", "soon", "calm"]);

    const empties = states.querySelectorAll('[data-variant="empty"]');
    const errors = within(states).getAllByRole("alert");
    expect(empties).toHaveLength(2);
    expect(errors).toHaveLength(2);
    expect(within(states).getByRole("link", { name: "모집 둘러보기" })).toBeInTheDocument();
    expect(within(states).getByRole("link", { name: "다시 불러오기" })).toBeInTheDocument();
    expect([...empties, ...errors].some((e) => e.querySelector("a") === null)).toBe(true);

    const statuses = within(states).getAllByRole("status");
    expect(statuses.map((s) => s.querySelectorAll("[data-loading-row]").length)).toEqual([3, 6]);
  });

  it("폼 섹션에 TextField 기본·설명·오류·비활성, FormAlert, 폼 안 loading 버튼(aria-disabled)이 있다", () => {
    document.documentElement.classList.add("dark");
    render(<KitGalleryPage />);

    const form = screen.getByRole("region", { name: "폼" });
    expect(within(form).getAllByRole("textbox", { name: "닉네임" }).length).toBeGreaterThanOrEqual(3);
    expect(within(form).getByRole("textbox", { name: "태어난 해" })).toHaveAccessibleDescription("숫자 4자리로 적어 주세요. 예: 2001");
    expect(form.querySelector("[aria-invalid='true']")).not.toBeNull();
    expect(form.querySelector("input:disabled")).not.toBeNull();
    expect(within(form).getByRole("alert")).toHaveTextContent("저장하지 못했어요");
    const busy = within(form).getByRole("button", { name: "시작하기" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).not.toBeDisabled();
    expect(within(form).getByRole("form", { name: "폼 견본" })).not.toHaveAttribute("action");
    document.documentElement.classList.remove("dark");
  });

  it("테마 섹션에 ThemeToggle(아이콘 버튼, 다크 기준 이름)이 있다", () => {
    document.documentElement.classList.add("dark");
    render(<KitGalleryPage />);

    const theme = screen.getByRole("region", { name: "테마" });
    const toggle = within(theme).getByRole("button", { name: "라이트 모드로 전환" });
    expect(toggle).toHaveAttribute("data-size", "icon");
    document.documentElement.classList.remove("dark");
  });
});

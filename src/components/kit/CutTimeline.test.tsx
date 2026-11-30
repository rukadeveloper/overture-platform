import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CUT_STATUS_BG } from "./cut-status";
import {
  CutTimeline,
  DEMO_CUT_SEGMENTS,
  summarizeCuts,
  type CutTimelineSegment,
} from "./CutTimeline";

const THREE: readonly CutTimelineSegment[] = [
  { id: "a", weight: 2, status: "done" },
  { id: "b", weight: 1, status: "open" },
  { id: "c", weight: 3.5, status: "done" },
];

const chipsOf = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("[data-cut-chip]")];

describe("summarizeCuts", () => {
  it("CUT_STATUSES 순서로 상태별 개수를 적고 0개인 상태는 뺀다", () => {
    const segments: CutTimelineSegment[] = [
      { id: "1", weight: 1, status: "empty" },
      { id: "2", weight: 1, status: "done" },
      { id: "3", weight: 1, status: "empty" },
      { id: "4", weight: 1, status: "open" },
      { id: "5", weight: 1, status: "done" },
      { id: "6", weight: 1, status: "empty" },
    ];

    expect(summarizeCuts(segments)).toBe("컷 6개 · 모집 중 1 · 완성 2 · 빈 구간 3");
  });

  it("빈 목록은 개수만 적는다", () => {
    expect(summarizeCuts([])).toBe("컷 0개");
  });
});

describe("DEMO_CUT_SEGMENTS", () => {
  it("8칸, id가 겹치지 않고 폭이 모두 양수이며 여러 상태·폭을 쓴다", () => {
    expect(DEMO_CUT_SEGMENTS).toHaveLength(8);
    expect(new Set(DEMO_CUT_SEGMENTS.map((s) => s.id)).size).toBe(8);
    expect(DEMO_CUT_SEGMENTS.every((s) => s.weight > 0)).toBe(true);
    expect(new Set(DEMO_CUT_SEGMENTS.map((s) => s.status)).size).toBeGreaterThan(4);
    expect(new Set(DEMO_CUT_SEGMENTS.map((s) => s.weight)).size).toBeGreaterThan(1);
  });
});

describe("kit CutTimeline", () => {
  it("칩 수 = segments 수, 각 칩 flexGrow = weight, 색은 상태 토큰", () => {
    const { container } = render(<CutTimeline segments={THREE} />);

    const chips = chipsOf(container);
    expect(chips).toHaveLength(3);
    chips.forEach((chip, i) => {
      expect(chip.style.flexGrow).toBe(String(THREE[i].weight));
      expect(chip).toHaveAttribute("data-status", THREE[i].status);
      expect(chip).toHaveClass(CUT_STATUS_BG[THREE[i].status]);
      expect(chip.textContent).toBe(""); // 칩 위에 글자를 올리지 않는다
    });
  });

  it("기본은 꾸밈이라 aria-hidden이고 접근성 트리에 나오지 않는다", () => {
    const { container } = render(<CutTimeline segments={THREE} />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("decorative={false} → role=img, 이름은 상태 요약", () => {
    render(<CutTimeline segments={THREE} decorative={false} />);

    const img = screen.getByRole("img", { name: "컷 3개 · 모집 중 1 · 완성 2" });
    expect(img).not.toHaveAttribute("aria-hidden");
  });

  it.each([
    [-0.2, "0%"],
    [0, "0%"],
    [0.4, "40%"],
    [1, "100%"],
    [1.5, "100%"],
  ])("playhead=%s → left %s", (playhead, left) => {
    const { container } = render(<CutTimeline segments={THREE} playhead={playhead} />);

    const head = container.querySelector<HTMLElement>("[data-playhead]");
    expect(head).not.toBeNull();
    expect(head!.style.left).toBe(left);
  });

  it("playhead가 없으면 플레이헤드를 그리지 않는다", () => {
    const { container } = render(<CutTimeline segments={THREE} />);

    expect(container.querySelector("[data-playhead]")).toBeNull();
  });

  it("playhead가 NaN이면 RangeError", () => {
    expect(() => render(<CutTimeline segments={THREE} playhead={Number.NaN} />)).toThrow(RangeError);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("weight=%s → RangeError", (weight) => {
    const bad: CutTimelineSegment[] = [...THREE, { id: "x", weight, status: "rough" }];

    expect(() => render(<CutTimeline segments={bad} />)).toThrow(RangeError);
  });

  it("빈 배열이면 아무것도 렌더하지 않는다", () => {
    const { container } = render(<CutTimeline segments={[]} playhead={0.5} />);

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["sm", "h-2"],
    ["md", "h-3"],
    ["lg", "h-5"],
  ] as const)("size=%s → %s", (size, height) => {
    const { container } = render(<CutTimeline segments={THREE} size={size} />);

    expect(container.firstElementChild).toHaveAttribute("data-size", size);
    expect(container.firstElementChild).toHaveClass(height);
  });

  it("기본 size는 md다", () => {
    const { container } = render(<CutTimeline segments={THREE} />);

    expect(container.firstElementChild).toHaveAttribute("data-size", "md");
  });
});

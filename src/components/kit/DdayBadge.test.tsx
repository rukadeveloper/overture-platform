import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DDAY_TONE_DOT, DdayBadge } from "./DdayBadge";

const TODAY = "2026-11-30";

describe("kit DdayBadge", () => {
  it('dueDate 2026-12-03, today 2026-11-30, label "마감" → "마감 D-3", urgent, <time dateTime>', () => {
    const { container } = render(<DdayBadge dueDate="2026-12-03" today={TODAY} label="마감" />);

    const time = container.querySelector("time");
    expect(time).toHaveTextContent("마감 D-3");
    expect(time).toHaveAttribute("dateTime", "2026-12-03");
    expect(container.firstElementChild).toHaveAttribute("data-tone", "urgent");
  });

  it('마감이 지나면 "D+2", past 톤, 글자는 보조 글자색(text-muted-foreground)', () => {
    const { container } = render(<DdayBadge dueDate="2026-11-28" today={TODAY} />);

    expect(container.querySelector("time")).toHaveTextContent(/^D\+2$/);
    const badge = container.firstElementChild;
    expect(badge).toHaveAttribute("data-tone", "past");
    expect(badge).toHaveClass("text-muted-foreground");
    expect(badge).not.toHaveClass("text-foreground");
  });

  it.each([
    ["2026-11-30", "D-DAY", "urgent", "급함"],
    ["2026-12-01", "D-1", "urgent", "급함"],
    ["2026-12-03", "D-3", "urgent", "급함"],
    ["2026-12-04", "D-4", "soon", "곧"],
    ["2026-12-07", "D-7", "soon", "곧"],
    ["2026-12-08", "D-8", "calm", "여유"],
    ["2026-11-29", "D+1", "past", "지남"],
  ])("dueDate %s → %s, %s(%s) — FR-15 마감 3일 이내 급함, 4~7일 곧", (dueDate, text, tone, toneLabel) => {
    const { container } = render(<DdayBadge dueDate={dueDate} today={TODAY} />);

    const badge = container.firstElementChild as HTMLElement;
    expect(badge).toHaveAttribute("data-tone", tone);
    expect(container.querySelector("time")).toHaveTextContent(text);
    // 색 점과 함께 톤을 글자로도 전한다
    expect(badge.textContent).toBe(`${text}, ${toneLabel}`);
    const dot = badge.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass(DDAY_TONE_DOT[tone as keyof typeof DDAY_TONE_DOT]);
  });

  it("점은 aria-hidden이고 역할이 없다(정적 표시)", () => {
    const { container } = render(<DdayBadge dueDate="2026-12-10" today={TODAY} label="공개" />);

    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("공개 D-10")).toBeInTheDocument();
  });

  it("공백뿐인 label은 앞말 없이 보여준다", () => {
    const { container } = render(<DdayBadge dueDate="2026-12-10" today={TODAY} label="  " />);

    expect(container.querySelector("time")).toHaveTextContent(/^D-10$/);
  });

  it("검증되지 않은 날짜면 RangeError를 오류 경계로 보낸다(배지에서 잡지 않음)", () => {
    expect(() => render(<DdayBadge dueDate="2026-02-30" today={TODAY} />)).toThrow(RangeError);
    expect(() => render(<DdayBadge dueDate="2026-12-03" today="2026/11/30" />)).toThrow(RangeError);
  });
});

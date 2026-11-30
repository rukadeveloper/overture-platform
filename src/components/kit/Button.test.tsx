import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BellIcon } from "lucide-react";
import type { FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button, type ButtonVariant } from "./Button";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "outline", "ghost", "destructive"];

describe("kit Button", () => {
  it('기본은 type="button", data-variant="primary", data-size="md"다', () => {
    render(<Button>참가 신청</Button>);

    const button = screen.getByRole("button", { name: "참가 신청" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-variant", "primary");
    expect(button).toHaveAttribute("data-size", "md");
  });

  it("폼 안에서 submit을 쓰려면 type을 직접 준다", () => {
    render(<Button type="submit">제출</Button>);

    expect(screen.getByRole("button", { name: "제출" })).toHaveAttribute("type", "submit");
  });

  it.each(VARIANTS)("variant=%s가 data-variant로 나온다(shadcn 이름이 아니라 kit 이름)", (variant) => {
    render(<Button variant={variant}>라벨</Button>);

    expect(screen.getByRole("button", { name: "라벨" })).toHaveAttribute("data-variant", variant);
  });

  it.each(["sm", "md", "lg"] as const)("size=%s가 data-size로 나온다", (size) => {
    render(<Button size={size}>라벨</Button>);

    expect(screen.getByRole("button", { name: "라벨" })).toHaveAttribute("data-size", size);
  });

  it("loading이면 aria-disabled·aria-busy(진짜 disabled 아님)이고 라벨은 유지되며 클릭해도 핸들러가 불리지 않는다", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        임시 저장
      </Button>,
    );

    const button = screen.getByRole("button", { name: "임시 저장" });
    // P2 기능 5(PR #12 권고 6): 포커스를 잃지 않게 disabled 대신 aria-disabled
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute("disabled");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-loading", "true");
    expect(button).toHaveTextContent("임시 저장");
    // 회전 아이콘은 보조기기에 읽히지 않는다
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("loading 버튼은 키보드 포커스를 받고, Enter·Space로도 핸들러가 불리지 않는다", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        임시 저장
      </Button>,
    );

    await user.tab();
    const button = screen.getByRole("button", { name: "임시 저장" });
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("폼 안 loading submit 버튼은 클릭·Enter로 제출되지 않는다(onSubmit 0회), loading이 끝나면 제출된다", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const { rerender } = render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading>
          다음
        </Button>
      </form>,
    );

    const button = screen.getByRole("button", { name: "다음" });
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(
      <form onSubmit={onSubmit}>
        <Button type="submit">다음</Button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("loading 상태 그대로 포커스가 유지된다(진짜 disabled로 바뀌면 포커스가 사라진다)", () => {
    const { rerender } = render(<Button onClick={() => {}}>저장</Button>);
    const button = screen.getByRole("button", { name: "저장" });
    button.focus();

    rerender(
      <Button loading onClick={() => {}}>
        저장
      </Button>,
    );
    expect(screen.getByRole("button", { name: "저장" })).toHaveFocus();
  });

  it("loading 견본처럼 onClick·submit이 없으면 막는 핸들러를 만들지 않는다(서버 컴포넌트에서 그릴 수 있음)", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = renderToStaticMarkup(<Button loading>임시 저장</Button>);
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("disabled=\"\"");
  });

  it("disabled는 기존대로 진짜 disabled(포커스 불가)다", () => {
    render(<Button disabled>마감됨</Button>);

    expect(screen.getByRole("button", { name: "마감됨" })).toBeDisabled();
  });

  it("loading이 아니면 aria-busy를 붙이지 않고 클릭이 전달된다", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>참가 신청</Button>);

    const button = screen.getByRole("button", { name: "참가 신청" });
    expect(button).not.toHaveAttribute("aria-busy");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("asChild + <a href>는 링크로 그려지고 버튼 요소가 없다", () => {
    render(
      <Button asChild variant="outline">
        <a href="/x">규칙 카드 보기</a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "규칙 카드 보기" });
    expect(link).toHaveAttribute("href", "/x");
    expect(link).toHaveAttribute("data-variant", "outline");
    expect(link).not.toHaveAttribute("type");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asChild에는 disabled를 줄 수 없다(타입) — 우회해 넘겨도 링크에 disabled가 붙지 않는다 (PR #12 권고 2)", () => {
    const typeCheck = (
      // @ts-expect-error asChild 링크는 disabled를 받지 않는다
      <Button asChild disabled>
        <a href="/x">x</a>
      </Button>
    );
    expect(typeCheck).toBeTruthy();

    const bypass = { disabled: true } as Record<string, unknown>;
    render(
      <Button asChild {...bypass}>
        <a href="/login">로그인</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "로그인" });
    expect(link).not.toHaveAttribute("disabled");
    expect(link).toHaveAttribute("href", "/login");
  });

  it('size="icon" + aria-label은 접근 가능한 이름을 가진다', () => {
    render(
      <Button size="icon" aria-label="알림">
        <BellIcon aria-hidden="true" />
      </Button>,
    );

    expect(screen.getByRole("button", { name: "알림" })).toHaveAttribute("data-size", "icon");
  });

  it("포커스 표시는 불투명 윤곽선(outline-ring)이고 shadcn 반투명 링 두께는 0이다", () => {
    render(<Button>라벨</Button>);

    const button = screen.getByRole("button", { name: "라벨" });
    expect(button).toHaveClass(
      "focus-visible:outline-solid",
      "focus-visible:outline-2",
      "focus-visible:outline-ring",
      "focus-visible:ring-0",
    );
    expect(button).not.toHaveClass("focus-visible:ring-3");
  });

  it("kit 글자 크기(text-body)가 shadcn text-sm을 대체하고 글자색 클래스는 남는다(@/lib/utils cn)", () => {
    render(<Button>라벨</Button>);

    const button = screen.getByRole("button", { name: "라벨" });
    expect(button).toHaveClass("text-body", "text-primary-foreground", "rounded-md");
    expect(button).not.toHaveClass("text-sm");
    expect(button).not.toHaveClass("rounded-lg");
  });
});

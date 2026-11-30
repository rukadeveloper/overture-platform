import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AppLoading from "./loading";

describe("(app)/loading.tsx", () => {
  it("role=status로 불러오는 중임을 알리고 스켈레톤 4줄을 그린다", () => {
    const { container } = render(<AppLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("불러오는 중이에요");
    expect(container.querySelectorAll("[data-loading-row]")).toHaveLength(4);
  });
});

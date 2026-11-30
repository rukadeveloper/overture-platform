import { useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Providers } from "@/app/Providers";
import { buildApiUrl, fetcher } from "@/lib/fetcher";
import { getQueryClient } from "@/lib/query-client";
import { server } from "@/mocks/node";

// 테스트 전용 경로(/__test/...)와 컴포넌트. 제품 계약이 아니다.
const itemSchema = z.object({ id: z.string(), title: z.string() });

type TestItemProps = { queryKey: readonly string[] };

function TestItem({ queryKey }: TestItemProps) {
  const query = useQuery({
    queryKey,
    // React Query가 만든 AbortSignal을 fetcher → fetch까지 그대로 넘기는 실제 경로.
    queryFn: ({ signal }) =>
      fetcher("/__test/items/1", itemSchema, { signal }),
  });

  if (query.isPending) return <p>불러오는 중</p>;
  if (query.isError) return <p role="alert">데이터를 불러오지 못했어요</p>;
  return <p>{query.data.title}</p>;
}

afterEach(() => {
  // 브라우저(jsdom)에서는 QueryClient가 싱글턴이므로 테스트끼리 캐시가 섞이지 않게 비운다.
  getQueryClient().clear();
});

describe("Providers", () => {
  it("자식을 렌더한다", () => {
    render(
      <Providers>
        <p>자식</p>
      </Providers>,
    );
    expect(screen.getByText("자식")).toBeInTheDocument();
  });

  it("useQuery + fetcher가 MSW 응답 데이터를 화면에 표시한다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () =>
        HttpResponse.json({ id: "1", title: "테스트 합작" }),
      ),
    );

    render(
      <Providers>
        <TestItem queryKey={["__test", "item"]} />
      </Providers>,
    );

    // 오류 상태가 아니라 성공 데이터를 단언한다(핸들러가 빠지면 이 단언이 실패한다).
    expect(await screen.findByText("테스트 합작")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("쿼리를 취소하면 React Query의 AbortSignal이 실제 요청까지 전달되어 abort된다", async () => {
    let requestSignal: AbortSignal | undefined;
    server.use(
      http.get(buildApiUrl("/__test/items/1"), async ({ request }) => {
        requestSignal = request.signal;
        await delay("infinite");
        return HttpResponse.json({ id: "1", title: "도달하지 않음" });
      }),
    );
    const queryKey = ["__test", "item", "cancel"] as const;

    render(
      <Providers>
        <TestItem queryKey={queryKey} />
      </Providers>,
    );

    await waitFor(() => expect(requestSignal).toBeDefined());
    expect(requestSignal?.aborted).toBe(false);

    await getQueryClient().cancelQueries({ queryKey });

    await waitFor(() => expect(requestSignal?.aborted).toBe(true));
  });

  it("응답이 스키마와 맞지 않으면 재시도 없이 바로 오류 상태를 표시한다", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let requestCount = 0;
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () => {
        requestCount += 1;
        return HttpResponse.json({ id: "1" }); // title 누락
      }),
    );

    render(
      <Providers>
        <TestItem queryKey={["__test", "item", "invalid"]} />
      </Providers>,
    );

    // 재시도했다면 첫 재시도 지연(1초)만으로 findBy 기본 대기(1초)를 넘겨 실패한다.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "데이터를 불러오지 못했어요",
    );
    expect(requestCount).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "[api] 응답 스키마 불일치",
      buildApiUrl("/__test/items/1"),
      ["title"],
    );
  });
});

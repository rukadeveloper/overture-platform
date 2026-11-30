// @vitest-environment node
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  ApiError,
  ApiSchemaError,
  buildApiUrl,
  fetcher,
  FetcherUsageError,
} from "@/lib/fetcher";
import { server } from "@/mocks/node";

// 테스트 전용 경로(/__test/...). 제품 계약이 아니다.
const itemSchema = z.object({ id: z.string(), title: z.string() });

describe("fetcher — 성공 응답", () => {
  it("200 + 유효한 응답이면 파싱된 객체를 돌려준다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () =>
        HttpResponse.json({ id: "1", title: "테스트 합작" }),
      ),
    );

    await expect(fetcher("/__test/items/1", itemSchema)).resolves.toEqual({
      id: "1",
      title: "테스트 합작",
    });
  });

  it("Accept: application/json을 보내고 호출자가 준 헤더를 유지한다", async () => {
    let accept: string | null = null;
    let custom: string | null = null;
    server.use(
      http.get(buildApiUrl("/__test/items/1"), ({ request }) => {
        accept = request.headers.get("accept");
        custom = request.headers.get("x-test");
        return HttpResponse.json({ id: "1", title: "t" });
      }),
    );

    await fetcher("/__test/items/1", itemSchema, {
      headers: { "X-Test": "1" },
    });
    expect(accept).toBe("application/json");
    expect(custom).toBe("1");
  });

  it("json 옵션으로 POST하면 Content-Type과 본문이 맞게 전달된다", async () => {
    let contentType: string | null = null;
    let received: unknown;
    server.use(
      http.post(buildApiUrl("/__test/items"), async ({ request }) => {
        contentType = request.headers.get("content-type");
        received = await request.json();
        return HttpResponse.json({ id: "2", title: "새 합작" }, { status: 201 });
      }),
    );

    const result = await fetcher("/__test/items", itemSchema, {
      method: "POST",
      json: { title: "새 합작" },
    });
    expect(contentType).toBe("application/json");
    expect(received).toEqual({ title: "새 합작" });
    expect(result).toEqual({ id: "2", title: "새 합작" });
  });

  it("호출자가 준 Accept를 덮어쓰지 않는다", async () => {
    let accept: string | null = null;
    server.use(
      http.get(buildApiUrl("/__test/items/1"), ({ request }) => {
        accept = request.headers.get("accept");
        return HttpResponse.json({ id: "1", title: "t" });
      }),
    );

    await fetcher("/__test/items/1", itemSchema, {
      headers: { Accept: "application/problem+json" },
    });
    expect(accept).toBe("application/problem+json");
  });

  it("json 옵션이 있어도 호출자가 준 Content-Type을 덮어쓰지 않는다", async () => {
    let contentType: string | null = null;
    let received: unknown;
    server.use(
      http.patch(buildApiUrl("/__test/items/1"), async ({ request }) => {
        contentType = request.headers.get("content-type");
        received = await request.json();
        return HttpResponse.json({ id: "1", title: "수정" });
      }),
    );

    await fetcher("/__test/items/1", itemSchema, {
      method: "PATCH",
      headers: { "Content-Type": "application/merge-patch+json" },
      json: { title: "수정" },
    });
    expect(contentType).toBe("application/merge-patch+json");
    expect(received).toEqual({ title: "수정" });
  });

  it("204 + z.undefined() 스키마면 undefined로 성공한다", async () => {
    server.use(
      http.delete(
        buildApiUrl("/__test/items/1"),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    await expect(
      fetcher("/__test/items/1", z.undefined(), { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });
});

describe("fetcher — 스키마 불일치", () => {
  it("200 + title 누락이면 ApiSchemaError를 던지고 console.error에 경로를 남긴다", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () =>
        HttpResponse.json({ id: "1" }),
      ),
    );

    const error = await fetcher("/__test/items/1", itemSchema).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiSchemaError);
    const schemaError = error as ApiSchemaError;
    expect(schemaError.url).toBe(buildApiUrl("/__test/items/1"));
    expect(schemaError.issues[0].path).toContain("title");
    expect(errorSpy).toHaveBeenCalledWith(
      "[api] 응답 스키마 불일치",
      buildApiUrl("/__test/items/1"),
      ["title"],
    );
  });

  it("200 + JSON이 아닌 본문이면 ApiSchemaError를 던진다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () =>
        HttpResponse.text("<html></html>"),
      ),
    );

    await expect(fetcher("/__test/items/1", itemSchema)).rejects.toBeInstanceOf(
      ApiSchemaError,
    );
  });

  it("200 + 빈 본문인데 스키마가 객체면 ApiSchemaError를 던진다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get(
        buildApiUrl("/__test/items/1"),
        () => new HttpResponse(null, { status: 200 }),
      ),
    );

    await expect(fetcher("/__test/items/1", itemSchema)).rejects.toBeInstanceOf(
      ApiSchemaError,
    );
  });
});

describe("fetcher — 잘못된 호출", () => {
  it.each([
    ["method 없음", undefined],
    ["GET", "GET"],
    ["get(소문자)", "get"],
    ["HEAD", "HEAD"],
  ])(
    "json 옵션 + %s이면 요청을 보내지 않고 FetcherUsageError를 던진다",
    async (_label, method) => {
      let requested = false;
      server.use(
        http.all(buildApiUrl("/__test/items"), () => {
          requested = true;
          return HttpResponse.json({ id: "1", title: "t" });
        }),
      );

      const error = await fetcher("/__test/items", itemSchema, {
        method,
        json: { title: "t" },
      }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(FetcherUsageError);
      // 네트워크 오류(TypeError)로 오인되면 React Query가 재시도한다.
      expect(error).not.toBeInstanceOf(TypeError);
      expect((error as Error).message).toContain("json 옵션은");
      expect(requested).toBe(false);
    },
  );
});

describe("fetcher — HTTP 오류", () => {
  it("404 JSON 응답이면 status와 JSON body를 담은 ApiError를 던진다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/404"), () =>
        HttpResponse.json({ code: "NOT_FOUND" }, { status: 404 }),
      ),
    );

    const error = await fetcher("/__test/items/404", itemSchema).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ code: "NOT_FOUND" });
  });

  it("500 text 응답이면 body가 문자열인 ApiError를 던진다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/500"), () =>
        HttpResponse.text("Internal Server Error", { status: 500 }),
      ),
    );

    const error = await fetcher("/__test/items/500", itemSchema).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).body).toBe("Internal Server Error");
  });

  it("오류 응답 본문이 비어 있으면 body가 빈 문자열인 ApiError를 던진다", async () => {
    server.use(
      http.get(
        buildApiUrl("/__test/items/503"),
        () => new HttpResponse(null, { status: 503 }),
      ),
    );

    const error = await fetcher("/__test/items/503", itemSchema).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).body).toBe("");
  });
});

describe("fetcher — 네트워크 오류·취소", () => {
  it("이미 abort된 signal을 넘기면 AbortError로 reject된다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () =>
        HttpResponse.json({ id: "1", title: "t" }),
      ),
    );
    const controller = new AbortController();
    controller.abort();

    const error = await fetcher("/__test/items/1", itemSchema, {
      signal: controller.signal,
    }).catch((e: unknown) => e);

    expect(error).toMatchObject({ name: "AbortError" });
    expect(error).not.toBeInstanceOf(ApiError);
  });

  it("네트워크 오류(TypeError)는 감싸지 않고 그대로 던진다", async () => {
    server.use(
      http.get(buildApiUrl("/__test/items/1"), () => HttpResponse.error()),
    );

    const error = await fetcher("/__test/items/1", itemSchema).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(TypeError);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});

describe("MSW 테스트 서버", () => {
  it("핸들러가 없는 요청은 오류가 되어 실제 네트워크로 나가지 않는다", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      fetcher("/__test/unhandled", itemSchema),
    ).rejects.toBeInstanceOf(Error);
    // 실제 네트워크 실패가 아니라 MSW의 onUnhandledFrame: "error"가 막았는지 확인한다.
    const mswMessages = errorSpy.mock.calls
      .map((args) => String(args[0]))
      .filter((m) => m.startsWith("[MSW]"));
    expect(
      mswMessages.some(
        (m) =>
          m.includes("without a matching request handler") &&
          m.includes("/__test/unhandled"),
      ),
    ).toBe(true);
  });
});

describe("buildApiUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("기본 URL과 경로 사이에 슬래시가 하나만 있다", () => {
    const url = buildApiUrl("/a");
    expect(url.endsWith("/a")).toBe(true);
    expect(url.replace(/^https?:\/\//, "")).not.toContain("//");
  });

  it("기본 URL이 슬래시로 끝나도 중복되지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.example.test/");
    vi.resetModules();
    const mod = await import("@/lib/fetcher");
    expect(mod.buildApiUrl("/a")).toBe("http://api.example.test/a");
  });

  it("기본 URL에 경로가 있어도 슬래시가 중복되지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.example.test/v1/");
    vi.resetModules();
    const mod = await import("@/lib/fetcher");
    expect(mod.buildApiUrl("/a")).toBe("http://api.example.test/v1/a");
  });
});

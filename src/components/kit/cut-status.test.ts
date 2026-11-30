// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CUT_STATUS_BG, CUT_STATUS_LABEL, CUT_STATUSES } from "./cut-status";

const DESIGN_PATH = path.resolve(process.cwd(), "docs/design/DESIGN.md");

/** DESIGN.md 1-2 표에서 `--cut-<상태>` 토큰별 라벨(마지막 열)을 읽는다. */
function readDesignCutLabels(): Map<string, string> {
  const lines = readFileSync(DESIGN_PATH, "utf8").replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.startsWith("### 1-2."));
  if (start < 0) throw new Error('DESIGN.md에서 "### 1-2." 절을 찾지 못했습니다');
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^#{1,3} /.test(l));
  const body = rest.slice(0, end < 0 ? undefined : end);

  const labels = new Map<string, string>();
  for (const row of body.filter((l) => l.trimStart().startsWith("|"))) {
    const cells = row.split("|").slice(1, -1).map((c) => c.trim());
    const status = cells.join(" ").match(/`--cut-([\w-]+)`/)?.[1];
    if (!status) continue; // 머리글·구분선 행
    labels.set(status, cells[cells.length - 1]);
  }
  return labels;
}

describe("cut-status (DESIGN 1-2의 코드 쪽 기준)", () => {
  it("상태는 9개이고 DESIGN 순서와 같다", () => {
    expect(CUT_STATUSES).toEqual([
      "open",
      "assigned",
      "rough",
      "lineart",
      "color",
      "done",
      "approved",
      "empty",
      "alert",
    ]);
  });

  it("라벨·채움 색 맵의 키 집합이 CUT_STATUSES와 같다", () => {
    expect(Object.keys(CUT_STATUS_LABEL).sort()).toEqual([...CUT_STATUSES].sort());
    expect(Object.keys(CUT_STATUS_BG).sort()).toEqual([...CUT_STATUSES].sort());
  });

  it("채움 색 클래스는 정적 문자열 bg-cut-<상태>다", () => {
    for (const status of CUT_STATUSES) {
      expect(CUT_STATUS_BG[status]).toBe(`bg-cut-${status}`);
    }
  });

  it("라벨이 DESIGN.md 1-2 표의 라벨 열과 같다(문서와 코드가 어긋나면 실패)", () => {
    const design = readDesignCutLabels();
    expect([...design.keys()].sort()).toEqual([...CUT_STATUSES].sort());
    for (const status of CUT_STATUSES) {
      expect(CUT_STATUS_LABEL[status], status).toBe(design.get(status));
    }
  });

  it("라벨은 비어 있지 않고 서로 겹치지 않는다(색 없이 라벨만으로 구분된다)", () => {
    const labels = CUT_STATUSES.map((s) => CUT_STATUS_LABEL[s]);
    expect(labels.every((l) => l.trim().length > 0)).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

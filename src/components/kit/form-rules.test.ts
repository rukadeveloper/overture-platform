// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/*
 * 폼 규칙(P2 계획 0-8, fe-conventions 6절): `<form>`의 `action`과 `formAction`(form 제출 대상 덮어쓰기)을 쓰지 않는다.
 * - React form action(`action={함수}`)·Server Action은 서버에서 돌거나(MSW를 거치지 않음) SSR HTML에
 *   `action="javascript:throw…"`를 남겨 스냅샷 생성이 멈춘다(PR #11 리뷰 9). 폼은 `<form noValidate onSubmit>` + mutation 훅.
 * - 금지 범위는 DOM 폼 속성뿐이다: 소문자 `<form>` 요소의 `action`, 그리고 어느 요소든 `formAction` 속성.
 *   kit 컴포넌트의 `action` prop(EmptyState의 행동 버튼 등)은 폼과 무관하므로 잡지 않는다.
 * - 정규식 대신 TypeScript 파서로 JSX 속성을 읽는다(`onSubmit={(e) => …}`의 `>`나 줄바꿈에 속지 않게).
 * - 검사 범위는 **JSX 속성 이름 한정**이다. spread(`<form {...{ action: x }}>`)나 `createElement("form", { action })`
 *   같은 우회는 잡지 않는다(qa 권고 — 현재 소스에 없음). 그런 코드가 생기면 이 검사를 보강한다.
 */

/** 위반 목록(`줄: 설명`) */
function findFormActionViolations(source: string, fileName = "source.tsx"): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const violations: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr)) continue;
        const name = attr.name.getText(sf);
        const line = sf.getLineAndCharacterOfPosition(attr.getStart(sf)).line + 1;
        if (tag === "form" && name === "action") violations.push(`${line}: <form action>`);
        if (name === "formAction") violations.push(`${line}: <${tag} formAction>`);
      }
    }
    node.forEachChild(visit);
  };
  visit(sf);
  return violations;
}

function listTsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listTsxFiles(full);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [full] : [];
  });
}

describe("폼 규칙 — <form action>·formAction 금지", () => {
  it.each([
    ["<form action={save}>", "const A = () => <form action={save}><button /></form>;"],
    ["줄바꿈 뒤 action", "const A = () => (\n  <form\n    action={x}\n  >\n    <input />\n  </form>\n);"],
    ["화살표 함수 onSubmit 뒤 action", 'const A = () => <form onSubmit={(e) => submit(e)} action="/save" />;'],
    ["문자열 action", 'const A = () => <form action="/api/save" method="post" />;'],
    ["<button formAction>", "const A = () => <button formAction={save}>저장</button>;"],
    ["<input formAction>", 'const A = () => <input type="submit" formAction="/x" />;'],
    ["kit Button에 formAction(DOM으로 전달됨)", "const A = () => <Button type=\"submit\" formAction={save}>저장</Button>;"],
  ])("%s → 잡는다", (_name, code) => {
    expect(findFormActionViolations(code)).not.toEqual([]);
  });

  it.each([
    ["<form noValidate onSubmit>", "const A = () => <form noValidate onSubmit={(e) => { e.preventDefault(); m.mutate(); }}><input /></form>;"],
    ["kit EmptyState action prop", "const A = () => <EmptyState title=\"x\" action={<Button>다시</Button>} />;"],
    ["Form 컴포넌트(대문자)의 action prop", "const A = () => <Form action={x} />;"],
    ["주석·글자 속 formAction", "// formAction은 쓰지 않는다\nconst A = () => <p>action={'{'}x{'}'} formAction</p>;"],
    ["객체 키 action", "const steps = { action: () => {} };"],
  ])("%s → 통과", (_name, code) => {
    expect(findFormActionViolations(code)).toEqual([]);
  });

  it("위반 위치(줄)를 알려 준다", () => {
    expect(findFormActionViolations("const a = 1;\nconst A = () => <form action={x} />;")).toEqual([
      "2: <form action>",
    ]);
  });

  it("src 아래 .tsx(테스트 제외)에 0건이다", () => {
    const root = path.resolve(process.cwd(), "src");
    const files = listTsxFiles(root);
    expect(files.length).toBeGreaterThan(30);
    const violations = files.flatMap((file) =>
      findFormActionViolations(readFileSync(file, "utf8"), file).map(
        (v) => `${path.relative(process.cwd(), file).replace(/\\/g, "/")}:${v}`,
      ),
    );
    expect(violations, violations.join("\n")).toEqual([]);
  });
});

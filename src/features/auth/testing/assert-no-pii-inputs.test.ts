import { afterEach, describe, expect, it } from "vitest";
import {
  assertNoPiiInputs,
  findPiiInputs,
} from "@/features/auth/testing/assert-no-pii-inputs";

/** 검사할 DOM 조각. 테스트가 끝나면 지운다 */
function mount(html: string): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  return container;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("assertNoPiiInputs — 통과", () => {
  it("닉네임·태어난 해 입력은 통과한다", () => {
    const container = mount(`
      <form>
        <label for="nickname">닉네임</label>
        <input id="nickname" name="nickname" autocomplete="nickname" />
        <label for="birth-year">태어난 해</label>
        <input id="birth-year" name="birthYear" inputmode="numeric" autocomplete="bday-year" />
        <button type="submit">다음</button>
      </form>
    `);
    expect(findPiiInputs(container)).toEqual([]);
    expect(() => assertNoPiiInputs(container)).not.toThrow();
  });

  it("입력란이 없는 화면(로그인 버튼만)은 통과한다", () => {
    const container = mount(`<button type="button">카카오로 계속하기</button>`);
    expect(() => assertNoPiiInputs(container)).not.toThrow();
  });

  it("입력란이 아닌 본문 글자(이름·연락처)는 검사하지 않는다", () => {
    const container = mount(`<p>연락처와 실명은 받지 않아요.</p><input aria-label="닉네임" />`);
    expect(() => assertNoPiiInputs(container)).not.toThrow();
  });
});

describe("assertNoPiiInputs — 위반을 각각 잡는다", () => {
  it.each([
    ["type=tel", `<input type="tel" aria-label="번호" />`, "type=tel"],
    ["autocomplete=name", `<input autocomplete="name" aria-label="x" />`, 'autocomplete="name"'],
    ["autocomplete=given-name", `<input autocomplete="given-name" aria-label="x" />`, "given-name"],
    ["autocomplete=family-name", `<input autocomplete="family-name" aria-label="x" />`, "family-name"],
    ["autocomplete=additional-name", `<input autocomplete="additional-name" aria-label="x" />`, "additional-name"],
    ["autocomplete=honorific-prefix", `<input autocomplete="honorific-prefix" aria-label="x" />`, "honorific-prefix"],
    ["autocomplete=tel-national(섹션 토큰과 함께)", `<input autocomplete="section-a shipping tel-national" aria-label="x" />`, "tel-national"],
    ["autocomplete=street-address", `<textarea autocomplete="street-address" aria-label="x"></textarea>`, "street-address"],
    ["autocomplete=address-line1", `<input autocomplete="address-line1" aria-label="x" />`, "address-line1"],
    ["autocomplete=postal-code", `<input autocomplete="postal-code" aria-label="x" />`, "postal-code"],
    ["name=phone", `<input name="phone" aria-label="x" />`, 'name="phone"'],
    ["name=realName", `<input name="realName" aria-label="x" />`, 'name="realName"'],
    ["id=user-phone", `<input id="user-phone" aria-label="x" />`, 'id="user-phone"'],
    ["hidden input name=address", `<input type="hidden" name="address" />`, 'name="address"'],
    ["select name=zipcode", `<select name="zipcode" aria-label="x"><option>1</option></select>`, 'name="zipcode"'],
    ["label 실명", `<label>실명 <input /></label>`, "입력란 이름"],
    ["label 이름(for 연결)", `<label for="n">이름</label><input id="n" />`, "입력란 이름"],
    ["aria-label 전화번호", `<input aria-label="전화번호" />`, "입력란 이름"],
    ["aria-labelledby 휴대폰", `<span id="l">휴대폰 번호</span><input aria-labelledby="l" />`, "입력란 이름"],
    ["placeholder 주소", `<input aria-label="x" placeholder="주소를 입력하세요" />`, "placeholder"],
    ["label 연락처(체크박스)", `<label><input type="checkbox" />연락처 공개</label>`, "입력란 이름"],
    ["label 성함", `<label>성함<textarea></textarea></label>`, "입력란 이름"],
  ])("%s", (_label, html, expected) => {
    const container = mount(html);
    const violations = findPiiInputs(container);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.join("\n")).toContain(expected);
    expect(() => assertNoPiiInputs(container)).toThrow(/개인정보\(실명·전화번호·주소\) 입력란이 있습니다/);
  });

  it("오류 메시지에 위반 요소를 모두 적는다", () => {
    const container = mount(`
      <input type="tel" name="phone" aria-label="전화번호" />
      <input name="nickname" aria-label="닉네임" />
    `);
    const violations = findPiiInputs(container);
    expect(violations).toHaveLength(3); // type=tel, name=phone, 이름(전화번호)
    expect(violations.join("\n")).not.toContain("nickname");
  });
});

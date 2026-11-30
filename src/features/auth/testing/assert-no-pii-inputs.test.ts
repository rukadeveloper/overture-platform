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
    // PR #22 리뷰 이월 (1): 라벨 낱말, inputmode=tel, 편집 영역
    ["label 성명", `<label for="a">성명</label><input id="a" />`, "입력란 이름"],
    ["label 본명", `<label>본명 <input /></label>`, "입력란 이름"],
    ["aria-label 핸드폰", `<input aria-label="핸드폰 번호" />`, "입력란 이름"],
    ["label 우편번호", `<label>우편번호<input /></label>`, "입력란 이름"],
    ["label Name", `<label>Name <input /></label>`, "입력란 이름"],
    ["label Full name", `<label for="f">Full name</label><input id="f" />`, "입력란 이름"],
    ["aria-label Phone number", `<input aria-label="Phone number" />`, "입력란 이름"],
    ["placeholder 성명", `<input aria-label="x" placeholder="성명을 적어 주세요" />`, "placeholder"],
    ["inputmode=tel", `<input inputmode="tel" aria-label="번호" />`, "inputmode=tel"],
    ["inputmode=TEL(대소문자)", `<input inputmode=" TEL " aria-label="번호" />`, "inputmode=tel"],
    ["contenteditable aria-label 이름", `<div contenteditable="true" aria-label="이름"></div>`, "편집 영역 이름"],
    ["contenteditable(값 없음) aria-labelledby 연락처", `<span id="c">연락처</span><div contenteditable aria-labelledby="c"></div>`, "편집 영역 이름"],
    ["contenteditable plaintext-only aria-placeholder 주소", `<div contenteditable="plaintext-only" aria-placeholder="주소"></div>`, "편집 영역 이름"],
    ["contenteditable name 속성 phone", `<div contenteditable="true" id="user-phone" aria-label="x"></div>`, 'id="user-phone"'],
    ["contenteditable inputmode=tel", `<div contenteditable="true" inputmode="tel" aria-label="x"></div>`, "inputmode=tel"],
    ["role=textbox aria-label 실명", `<div role="textbox" aria-label="실명"></div>`, "입력란 이름"],
    ["role=textbox title Phone", `<div role="textbox" title="Phone"></div>`, "편집 영역 이름"],
    ["role=textbox data-placeholder 성함(qa 권고)", `<div role="textbox" data-placeholder="성함"></div>`, "편집 영역 이름"],
    // PR #25 권고: 영문 라벨 Address·Mobile·Tel·Zip code·Postal code, kebab·camel name 속성
    ["label Address", `<label>Address <input /></label>`, "입력란 이름"],
    ["label Home address", `<label for="h">Home address</label><input id="h" />`, "입력란 이름"],
    ["aria-label Mobile", `<input aria-label="Mobile" />`, "입력란 이름"],
    ["label Tel", `<label>Tel <input /></label>`, "입력란 이름"],
    ["label Zip code", `<label>Zip code <input /></label>`, "입력란 이름"],
    ["label Zipcode", `<label>Zipcode <input /></label>`, "입력란 이름"],
    ["placeholder Postal code", `<input aria-label="x" placeholder="Postal code" />`, "placeholder"],
    ["name=addr-line1", `<input name="addr-line1" aria-label="x" />`, 'name="addr-line1"'],
    ["id=zip-code", `<input id="zip-code" aria-label="x" />`, 'id="zip-code"'],
    ["name=hpNo", `<input name="hpNo" aria-label="x" />`, 'name="hpNo"'],
    ["contenteditable data-placeholder 주소", `<div contenteditable="true" data-placeholder="주소를 적어 주세요"></div>`, "편집 영역 이름"],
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

describe("assertNoPiiInputs — PR #22 리뷰 이월 통과 경계", () => {
  it.each([
    ["label Nickname", `<label>Nickname <input /></label>`],
    ["label Username", `<label for="u">Username</label><input id="u" />`],
    // 영문 낱말 단위: 다른 낱말 안의 tel·mobile은 통과
    ["label Hotel 이름 아님(Hotel)", `<label>Hotel <input /></label>`],
    ["label Automobile", `<label>Automobile <input /></label>`],
    ["label Telegram handle", `<label>Telegram handle <input /></label>`],
    ["aria-label 닉네임(편집 영역)", `<div contenteditable="true" aria-label="닉네임"></div>`],
    ["contenteditable=false(편집 불가) aria-label 이름", `<div contenteditable="false" aria-label="이름">홍길동</div>`],
    ["inputmode=numeric 태어난 해", `<input inputmode="numeric" aria-label="태어난 해" />`],
    ["role=textbox 닉네임", `<div role="textbox" aria-label="닉네임"></div>`],
  ])("%s → 통과", (_label, html) => {
    const container = mount(html);
    expect(findPiiInputs(container)).toEqual([]);
  });
});

describe("assertNoPiiInputs — 기본 검사 범위는 document.body (PR #22 리뷰 이월 2)", () => {
  it("인자 없이 부르면 컨테이너 밖 포털(body 끝)의 입력도 본다", () => {
    mount(`<input aria-label="닉네임" />`);
    // Radix Portal처럼 body 바로 아래에 붙은 팝오버
    const portal = document.createElement("div");
    portal.setAttribute("data-radix-portal", "");
    portal.innerHTML = `<input aria-label="전화번호" />`;
    document.body.append(portal);

    expect(findPiiInputs().join("\n")).toContain("입력란 이름");
    expect(() => assertNoPiiInputs()).toThrow(/개인정보/);
  });

  it("컨테이너를 넘기면 그 안만 본다(명시 범위)", () => {
    const container = mount(`<input aria-label="닉네임" />`);
    mount(`<input aria-label="전화번호" />`);
    expect(findPiiInputs(container)).toEqual([]);
  });
});

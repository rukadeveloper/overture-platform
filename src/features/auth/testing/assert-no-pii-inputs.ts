import { queryAllByRole } from "@testing-library/dom";

/*
 * 개인정보 최소 수집(FR-4) 검사 도구 — 테스트 전용(제품 코드에서 import하지 않는다).
 * auth·프로필 화면 전용 기준이다(라벨 낱말이 넓어 다른 화면에서는 오탐이 난다). P3 이후 다른 화면에 쓰려면
 * 화면별 허용 목록을 먼저 만든다(PR #25 권고).
 * - isPiiKey: 스키마 키·폼 컨트롤 name·id가 실명·전화번호·주소류인지(no-pii.test.ts와 DOM 검사가 같이 쓴다)
 * - assertNoPiiInputs: 화면에 그런 입력란이 없는지(로그인·온보딩 화면 테스트가 호출)
 */

/** 금지 키(대소문자 무시, 전체 일치). `nickname`·`username`은 걸리지 않는다 */
const PII_KEY_PATTERNS: readonly RegExp[] = [
  /^name$/i,
  /^(?:real|full|legal|first|last|given|family|sur)_?name$/i,
  /^phone.*$/i,
  /^mobile.*$/i,
  /^tel_?.*$/i, // tel, telephone, tel_number …
  /^address.*$/i,
  /^zip_?(?:code)?$/i, // zip, zipcode, zip_code
  /^postal_?code$/i,
  /^post_?code$/i, // postcode(영국식)
  /^(?:cell|hand)_?phone.*$/i, // cellphone, handphone(한 낱말이라 phone 뒤쪽 묶음 검사에 안 걸린다)
  /^hp(?:_?(?:no|num(?:ber)?))?$/i, // hp, hp_no, hpNumber(한국식 휴대폰 약어)
  /^addr(?:_.*|\d*)$/i, // addr, addr1, addr_line1
  /^ssn$/i,
  /^resident.*$/i,
];

/**
 * 키를 낱말 경계(camelCase·`_`·`-`)로 나눠 "뒤쪽 낱말 묶음"마다 검사한다.
 * `realName`·`phoneNumber`는 키 전체가, `contactPhone`·`homeAddress`·`user_tel`은 뒤쪽 묶음이 걸린다.
 * `nickname`은 한 낱말이라 `name`에 걸리지 않는다.
 */
export function isPiiKey(key: string): boolean {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter((w) => w !== "");
  // 원래 키 + 낱말을 `_`로 다시 이은 정규형의 뒤쪽 묶음 전부(첫 묶음 = 키 전체 정규형).
  // kebab·camel 표기도 같은 패턴에 걸린다: `addr-line1`·`addrLine1` → `addr_line1`, `zip-code` → `zip_code`(PR #25 권고).
  const tails = [key];
  for (let i = 0; i < words.length; i++) tails.push(words.slice(i).join("_"));
  return tails.some((tail) => PII_KEY_PATTERNS.some((p) => p.test(tail)));
}

/** HTML autocomplete 토큰 중 실명·전화번호·주소를 뜻하는 것 */
const PII_AUTOCOMPLETE = [
  /^name$/,
  /^given-name$/,
  /^family-name$/,
  /^additional-name$/,
  /^honorific-.+$/,
  /^tel(?:-.+)?$/,
  /^street-address$/,
  /^address-line\d*$/,
  /^address-level\d*$/,
  /^postal-code$/,
];

/**
 * 입력란 이름(label·aria-label·placeholder)에 나오면 안 되는 낱말.
 * 영어는 낱말 단위(`Nickname`·`Username`은 통과, `Name`·`Full name`·`Phone number`·`Address`·`Mobile`·`Tel`·
 * `Zip code`·`Postal code`는 걸림 — PR #25 권고).
 * 주의: auth·프로필 화면 전용 기준이다. `이름 표시 방식`·`팀 이름`·`이메일 주소`·`Display name`처럼 개인정보가 아닌
 * 라벨도 걸리므로 P3 이후 화면에 쓰려면 화면별 허용 목록이 필요하다.
 */
export const PII_LABEL_PATTERN =
  /실명|성함|성명|본명|이름|전화|휴대폰|핸드폰|연락처|주소|우편번호|\b(?:name|phone|telephone|address|mobile|tel|zip ?code|postal code)\b/i;

/** 접근 가능한 이름을 가진 입력 역할 */
const INPUT_ROLES = [
  "textbox",
  "searchbox",
  "spinbutton",
  "combobox",
  "listbox",
  "checkbox",
  "radio",
  "switch",
  "slider",
] as const;

const describeElement = (el: Element) => {
  const attrs = ["type", "name", "id", "autocomplete", "inputmode", "role", "contenteditable", "aria-label", "placeholder"]
    .map((a) => (el.hasAttribute(a) ? `${a}="${el.getAttribute(a)}"` : null))
    .filter((v) => v !== null);
  return `<${el.tagName.toLowerCase()}${attrs.length ? " " + attrs.join(" ") : ""}>`;
};

/** 글자를 입력받는 요소: 폼 컨트롤 + 편집 가능한 요소(contenteditable, role=textbox) */
const CONTROL_SELECTOR =
  'input, select, textarea, [contenteditable]:not([contenteditable="false" i]), [role="textbox"]';

/** label로 이름을 받을 수 없는 편집 요소(contenteditable·role=textbox)의 이름 후보 */
function editableNameTexts(el: Element): string[] {
  const texts = ["aria-label", "aria-placeholder", "title", "data-placeholder"]
    .map((a) => el.getAttribute(a))
    .filter((v): v is string => v !== null);
  for (const id of (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).filter((v) => v !== "")) {
    const ref = el.ownerDocument.getElementById(id);
    if (ref?.textContent) texts.push(ref.textContent);
  }
  return texts;
}

/**
 * 검사 범위 안의 위반 목록(빈 배열이면 통과). 테스트 실패 메시지용으로 따로 둔다.
 * 기본 범위는 `document.body` — Radix 등이 포털로 body 끝에 붙이는 팝오버·다이얼로그 안 입력도 본다(PR #22 리뷰 2).
 */
export function findPiiInputs(container: HTMLElement = document.body): string[] {
  const violations: string[] = [];
  const controls = container.querySelectorAll(CONTROL_SELECTOR);

  for (const el of controls) {
    if (el instanceof HTMLInputElement && el.type === "tel") {
      violations.push(`전화번호 입력(type=tel): ${describeElement(el)}`);
    }
    if ((el.getAttribute("inputmode") ?? "").trim().toLowerCase() === "tel") {
      violations.push(`전화번호 키패드(inputmode=tel): ${describeElement(el)}`);
    }
    const isEditable = !(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement);
    if (isEditable) {
      for (const text of editableNameTexts(el)) {
        if (PII_LABEL_PATTERN.test(text)) {
          violations.push(`편집 영역 이름 "${text.trim()}": ${describeElement(el)}`);
        }
      }
    }
    const tokens = (el.getAttribute("autocomplete") ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t !== "");
    for (const token of tokens) {
      if (PII_AUTOCOMPLETE.some((p) => p.test(token))) {
        violations.push(`autocomplete="${token}": ${describeElement(el)}`);
      }
    }
    for (const attr of ["name", "id"] as const) {
      const value = el.getAttribute(attr);
      if (value && isPiiKey(value)) {
        violations.push(`${attr}="${value}": ${describeElement(el)}`);
      }
    }
    const placeholder = el.getAttribute("placeholder");
    if (placeholder && PII_LABEL_PATTERN.test(placeholder)) {
      violations.push(`placeholder "${placeholder}": ${describeElement(el)}`);
    }
  }

  // 접근 가능한 이름(<label>, aria-label, aria-labelledby 등)은 Testing Library의 이름 계산을 쓴다.
  for (const role of INPUT_ROLES) {
    for (const el of queryAllByRole(container, role, {
      hidden: true,
      name: PII_LABEL_PATTERN,
    })) {
      violations.push(`입력란 이름에 실명·연락처·주소 낱말(${role}): ${describeElement(el)}`);
    }
  }
  return [...new Set(violations)];
}

/**
 * 실명·전화번호·주소 입력란이 있으면 위반 목록을 담아 던진다(FR-4, P2 완료 조건 ①).
 * 인자를 생략하면 `document.body` 전체(포털 포함)를 본다 — 화면 테스트는 인자 없이 부르는 것을 기본으로 한다.
 */
export function assertNoPiiInputs(container: HTMLElement = document.body): void {
  const violations = findPiiInputs(container);
  if (violations.length > 0) {
    throw new Error(
      `개인정보(실명·전화번호·주소) 입력란이 있습니다(FR-4):\n${violations.join("\n")}`,
    );
  }
}

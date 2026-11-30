import { queryAllByRole } from "@testing-library/dom";

/*
 * 개인정보 최소 수집(FR-4) 검사 도구 — 테스트 전용(제품 코드에서 import하지 않는다).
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
  /^zip(?:code)?$/i,
  /^postal_?code$/i,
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
  const tails = [key];
  for (let i = 1; i < words.length; i++) tails.push(words.slice(i).join("_"));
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

/** 입력란 이름(label·aria-label·placeholder)에 나오면 안 되는 낱말 */
export const PII_LABEL_PATTERN = /실명|성함|이름|전화|휴대폰|연락처|주소/;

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
  const attrs = ["type", "name", "id", "autocomplete", "aria-label", "placeholder"]
    .map((a) => (el.hasAttribute(a) ? `${a}="${el.getAttribute(a)}"` : null))
    .filter((v) => v !== null);
  return `<${el.tagName.toLowerCase()}${attrs.length ? " " + attrs.join(" ") : ""}>`;
};

/** container 안의 위반 목록(빈 배열이면 통과). 테스트 실패 메시지용으로 따로 둔다 */
export function findPiiInputs(container: HTMLElement): string[] {
  const violations: string[] = [];
  const controls = container.querySelectorAll("input, select, textarea");

  for (const el of controls) {
    if (el instanceof HTMLInputElement && el.type === "tel") {
      violations.push(`전화번호 입력(type=tel): ${describeElement(el)}`);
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

/** 실명·전화번호·주소 입력란이 있으면 위반 목록을 담아 던진다(FR-4, P2 완료 조건 ①) */
export function assertNoPiiInputs(container: HTMLElement): void {
  const violations = findPiiInputs(container);
  if (violations.length > 0) {
    throw new Error(
      `개인정보(실명·전화번호·주소) 입력란이 있습니다(FR-4):\n${violations.join("\n")}`,
    );
  }
}

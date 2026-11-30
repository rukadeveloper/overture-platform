import {
  DEFAULT_IGNORABLE_RANGES,
  EXTENDED_PICTOGRAPHIC_RANGES,
} from "@/features/auth/schemas/unicode-ranges";

/*
 * 닉네임 "보이는 글자" 규칙(PR #22·#23 리뷰 권고). nicknameSchema(auth.ts)가 쓰고, 목 핸들러도 같은 스키마로 판정한다.
 * 백엔드 계약 문구의 기준 구현이다. 판정은 NFC 정규화 뒤의 문자열에 한다.
 *
 * 늘 금지:
 *   - 제어 문자(Cc), 짝 없는 서로게이트(U+D800~U+DFFF), 줄·문단 구분자(Zl·Zp), 점자 빈칸(U+2800)
 *   - Default_Ignorable_Code_Point 전체(소프트 하이픈, 폭 없는 공백, ZWNJ, 양방향 제어, 한글 채움, 이체자 선택자 등)
 *     와 서식 문자(Cf) 전체 — 단 아래 이모지 맥락의 예외만 허용
 *   - ZWNJ(U+200C)는 맥락과 관계없이 금지(한국어 서비스라 필요한 문자 체계가 없다)
 * 이모지 맥락에서만 허용:
 *   - ZWJ(U+200D): 앞 글자(VS16·피부색 수식자를 건너뛴)와 뒤 글자가 모두 그림 문자(Extended_Pictographic)
 *   - VS16(U+FE0F): 앞 글자가 그림 문자, 또는 키캡(#·*·0~9 + VS16 + U+20E3)
 *   - 태그 문자(U+E0020~U+E007E)와 태그 끝(U+E007F): 검은 깃발(U+1F3F4) 바로 뒤의 하위 지역 국기 순서 안에서만
 * "보이는 글자": 결합 문자(M)·서식 문자(Cf)·공백(Z, 공백류)·제어 문자·보이지 않는 문자·태그 문자를 뺀 코드 포인트.
 *   닉네임은 보이는 글자가 2자 이상이어야 한다(결합 문자만, 채움 문자만 같은 "빈칸 닉네임" 방지).
 * 소스에 원문 문자를 두지 않도록 모든 문자를 숫자 코드 포인트로 다룬다.
 */

const ZWJ = 0x200d;
const VS16 = 0xfe0f;
const COMBINING_KEYCAP = 0x20e3;
const BLACK_FLAG = 0x1f3f4;
const TAG_CANCEL = 0xe007f;
const BRAILLE_BLANK = 0x2800;

/** 오름차순·겹침 없는 범위표에서 이진 탐색 */
export function inRanges(cp: number, ranges: ReadonlyArray<readonly [number, number]>): boolean {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [start, end] = ranges[mid];
    if (cp < start) hi = mid - 1;
    else if (cp > end) lo = mid + 1;
    else return true;
  }
  return false;
}

export const isExtendedPictographic = (cp: number) => inRanges(cp, EXTENDED_PICTOGRAPHIC_RANGES);
export const isDefaultIgnorable = (cp: number) => inRanges(cp, DEFAULT_IGNORABLE_RANGES);
const isSurrogate = (cp: number) => cp >= 0xd800 && cp <= 0xdfff;
const isTagSpec = (cp: number | undefined) => cp !== undefined && cp >= 0xe0020 && cp <= 0xe007e;
const isEmojiModifier = (cp: number) => cp >= 0x1f3fb && cp <= 0x1f3ff;
const isKeycapBase = (cp: number) => cp === 0x23 || cp === 0x2a || (cp >= 0x30 && cp <= 0x39);

/** 일반 범주 검사(한 글자). oxc가 읽는 일반 범주 이름만 쓴다 */
const CONTROL_OR_SEPARATOR = /^[\p{Cc}\p{Zl}\p{Zp}]$/u;
const FORMAT = /^\p{Cf}$/u;
const NOT_VISIBLE = /^[\p{M}\p{Cf}\p{Z}\p{Cc}\s]$/u;

const codePointsOf = (value: string) => Array.from(value, (c) => c.codePointAt(0)!);

/** ZWJ 앞(VS16·피부색 수식자를 건너뛴 글자)과 뒤가 모두 그림 문자인가 */
function isEmojiZwj(cps: readonly number[], i: number): boolean {
  let j = i - 1;
  while (j >= 0 && (cps[j] === VS16 || isEmojiModifier(cps[j]))) j--;
  const next = cps[i + 1];
  return j >= 0 && isExtendedPictographic(cps[j]) && next !== undefined && isExtendedPictographic(next);
}

/** VS16 앞이 그림 문자이거나, 키캡(기호 + VS16 + U+20E3)인가 */
function isEmojiVs16(cps: readonly number[], i: number): boolean {
  const prev = cps[i - 1];
  if (prev === undefined) return false;
  return isExtendedPictographic(prev) || (isKeycapBase(prev) && cps[i + 1] === COMBINING_KEYCAP);
}

/** 닉네임에 쓸 수 없는 문자가 있는가 */
export function hasForbiddenNicknameChar(value: string): boolean {
  const cps = codePointsOf(value);
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    if (cp === BRAILLE_BLANK || isSurrogate(cp)) return true;
    if (CONTROL_OR_SEPARATOR.test(String.fromCodePoint(cp))) return true;

    // 하위 지역 국기: 검은 깃발 + 태그 문자 1개 이상 + 태그 끝. 순서 전체를 건너뛴다.
    if (cp === BLACK_FLAG && isTagSpec(cps[i + 1])) {
      let k = i + 1;
      while (isTagSpec(cps[k])) k++;
      if (cps[k] !== TAG_CANCEL) return true;
      i = k;
      continue;
    }
    if (cp === ZWJ) {
      if (!isEmojiZwj(cps, i)) return true;
      continue;
    }
    if (cp === VS16) {
      if (!isEmojiVs16(cps, i)) return true;
      continue;
    }
    if (isDefaultIgnorable(cp) || FORMAT.test(String.fromCodePoint(cp))) return true;
  }
  return false;
}

/** 보이는 글자 수(코드 포인트 기준). 결합 문자·서식·공백·제어·보이지 않는 문자·태그를 뺀다 */
export function visibleLength(value: string): number {
  let count = 0;
  for (const cp of codePointsOf(value)) {
    if (isSurrogate(cp) || isDefaultIgnorable(cp) || isTagSpec(cp) || cp === TAG_CANCEL) continue;
    if (cp === BRAILLE_BLANK) continue;
    if (NOT_VISIBLE.test(String.fromCodePoint(cp))) continue;
    count++;
  }
  return count;
}

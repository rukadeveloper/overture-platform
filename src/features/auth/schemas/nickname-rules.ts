import {
  DEFAULT_IGNORABLE_RANGES,
  EXTENDED_PICTOGRAPHIC_RANGES,
} from "@/features/auth/schemas/unicode-ranges";

/*
 * 닉네임 "보이는 글자" 규칙(PR #22·#23·#24 리뷰 권고). nicknameSchema(auth.ts)가 쓰고, 목 핸들러도 같은 스키마로 판정한다.
 * 백엔드 계약 문구의 기준 구현이다. 판정은 NFC 정규화 뒤의 문자열에 한다.
 *
 * 늘 금지:
 *   - 제어 문자(Cc), 짝 없는 서로게이트(U+D800~U+DFFF), 줄·문단 구분자(Zl·Zp)
 *   - 미할당(Cn, 비문자 U+FFFE·U+FFFF·U+FDD0~U+FDEF 포함)·사용자 정의 영역(Co) — 화면마다 다르게 보이거나 빈칸으로 보인다
 *   - 빈칸처럼 보이는 기호: 점자 빈칸(U+2800), 음표 머리 없음(U+1D159)
 *   - Default_Ignorable_Code_Point 전체(소프트 하이픈, 폭 없는 공백, ZWNJ, 양방향 제어, 한글 채움, 이체자 선택자 등)
 *     와 서식 문자(Cf) 전체 — 단 아래 이모지 맥락의 예외만 허용
 *   - ZWNJ(U+200C)는 맥락과 관계없이 금지(한국어 서비스라 필요한 문자 체계가 없다)
 *   - 결합 문자(M)가 한 글자 뒤에 3개 이상 연달아 붙음(글자 위아래로 쌓아 다른 줄을 덮는 입력 방지). 2개까지 허용
 *     — 키캡(기호 + VS16 + U+20E3)이 2개를 쓴다. VS16(U+FE0F)도 결합 문자(Mn)로 센다
 * 이모지 맥락에서만 허용:
 *   - ZWJ(U+200D): 앞 글자(VS16·피부색 수식자를 건너뛴)와 뒤 글자가 모두 그림 문자(Extended_Pictographic)
 *   - VS16(U+FE0F): 앞 글자가 그림 문자, 또는 키캡(#·*·0~9 + VS16 + U+20E3)
 *   - 태그 문자: 검은 깃발(U+1F3F4) + RGI 하위 지역 국기 3종(gbeng 잉글랜드·gbsct 스코틀랜드·gbwls 웨일스) + 태그 끝(U+E007F)만
 * "보이는 글자": 결합 문자(M)·서식 문자(Cf)·공백(Z, 공백류)·제어 문자·보이지 않는 문자·태그 문자를 뺀 코드 포인트.
 *   닉네임은 보이는 글자가 2자 이상이어야 한다(결합 문자만, 채움 문자만 같은 "빈칸 닉네임" 방지).
 * 소스에 원문 문자를 두지 않도록 모든 문자를 숫자 코드 포인트로 다룬다.
 *
 * 실행 환경 의존(PR #24 리뷰 권고 4): Default_Ignorable·Extended_Pictographic은 고정 범위표(unicode-ranges.ts, Unicode 17.0)지만,
 * 일반 범주 Cc·Zl·Zp·Cn·Co·Cf·M·Z와 공백(\s)은 **실행 엔진(브라우저·Node의 ICU)의 정규식 유니코드 속성**으로 판정한다.
 * 그래서 새 유니코드 판에서 추가된 문자는 브라우저·Node 판에 따라 판정이 다를 수 있다(예: 오래된 브라우저는 새 문자를
 * 미할당 Cn으로 보고 거부). 최종 판정은 백엔드가 하고, FE·목 판정은 입력 안내용이다.
 */

const ZWJ = 0x200d;
const VS16 = 0xfe0f;
const COMBINING_KEYCAP = 0x20e3;
const BLACK_FLAG = 0x1f3f4;
const TAG_BASE = 0xe0000;
const TAG_CANCEL = 0xe007f;
const BRAILLE_BLANK = 0x2800;
const MUSICAL_NULL_NOTEHEAD = 0x1d159;
/** 한 글자 뒤에 연달아 붙일 수 있는 결합 문자 수 */
export const MAX_COMBINING_MARKS = 2;
/** RGI 하위 지역 국기 태그(태그 문자 U+E0000 + ASCII를 ASCII로 읽은 값) */
const RGI_SUBDIVISION_TAGS: ReadonlySet<string> = new Set(["gbeng", "gbsct", "gbwls"]);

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

/** 일반 범주 검사(한 글자). oxc가 읽는 일반 범주 이름만 쓴다 — 판정은 실행 엔진의 유니코드 판을 따른다 */
const ALWAYS_FORBIDDEN_CATEGORY = /^[\p{Cc}\p{Zl}\p{Zp}\p{Cn}\p{Co}]$/u;
const FORMAT = /^\p{Cf}$/u;
const MARK = /^\p{M}$/u;
const NOT_VISIBLE = /^[\p{M}\p{Cf}\p{Z}\p{Cc}\s]$/u;

const codePointsOf = (value: string) => Array.from(value, (c) => c.codePointAt(0)!);
const charOf = (cp: number) => String.fromCodePoint(cp);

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

/**
 * 검은 깃발(i) 뒤 태그 순서를 읽는다. RGI 3종 + 태그 끝이면 태그 끝의 위치, 아니면 -1.
 * 태그가 하나도 없으면 i(검은 깃발 단독 이모지).
 */
function subdivisionFlagEnd(cps: readonly number[], i: number): number {
  let k = i + 1;
  let tag = "";
  while (isTagSpec(cps[k])) {
    tag += String.fromCharCode(cps[k] - TAG_BASE);
    k++;
  }
  if (tag === "") return i;
  return cps[k] === TAG_CANCEL && RGI_SUBDIVISION_TAGS.has(tag) ? k : -1;
}

/** 닉네임에 쓸 수 없는 문자가 있는가 */
export function hasForbiddenNicknameChar(value: string): boolean {
  const cps = codePointsOf(value);
  let marksInRow = 0;
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    if (cp === BRAILLE_BLANK || cp === MUSICAL_NULL_NOTEHEAD || isSurrogate(cp)) return true;
    if (ALWAYS_FORBIDDEN_CATEGORY.test(charOf(cp))) return true;

    // 결합 문자 쌓기 상한(VS16·U+20E3도 결합 문자로 센다)
    if (MARK.test(charOf(cp))) {
      marksInRow++;
      if (marksInRow > MAX_COMBINING_MARKS) return true;
    } else {
      marksInRow = 0;
    }

    if (cp === BLACK_FLAG) {
      const end = subdivisionFlagEnd(cps, i);
      if (end < 0) return true;
      i = end; // 국기 순서 전체(태그 포함)를 건너뛴다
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
    if (isDefaultIgnorable(cp) || FORMAT.test(charOf(cp))) return true;
  }
  return false;
}

/** 보이는 글자 수(코드 포인트 기준). 결합 문자·서식·공백·제어·보이지 않는 문자·태그를 뺀다 */
export function visibleLength(value: string): number {
  let count = 0;
  for (const cp of codePointsOf(value)) {
    if (isSurrogate(cp) || isDefaultIgnorable(cp) || isTagSpec(cp) || cp === TAG_CANCEL) continue;
    if (cp === BRAILLE_BLANK || cp === MUSICAL_NULL_NOTEHEAD) continue;
    if (NOT_VISIBLE.test(charOf(cp))) continue;
    count++;
  }
  return count;
}

/**
 * kit 공통 포커스 표시 (DESIGN 1-3 「글자 외 요소」, WCAG 1.4.11 3:1).
 *
 * - shadcn의 반투명 링(`focus-visible:ring-3 ring-ring/50`, 약 1.6~2.1:1)을 `ring-0`으로 끄고
 *   불투명 2px 윤곽선(`outline-ring` = `--focus-ring`)을 요소에서 2px 띄워 그린다.
 * - 띄워 그리므로 윤곽선에 닿는 색은 요소가 놓인 표면(배경·카드·모달)뿐이다. 이 세 쌍은
 *   design-tokens 테스트가 다크·라이트에서 3:1 이상인지 검사한다.
 * - 윤곽선은 Windows 고대비(강제 색) 모드에서도 남는다(box-shadow 링은 사라진다).
 * - `outline-solid`가 필요하다: Tailwind v4의 `outline-none`은 `--tw-outline-style: none`도 정하고
 *   `outline-2`는 그 변수를 쓰므로, 스타일을 다시 정하지 않으면 두께만 있고 선이 그려지지 않는다
 *   (headless Chrome 실측: outline-style none).
 */
export const FOCUS_RING =
  "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-0";

/** 안쪽 요소(카드 제목 링크 등)가 키보드 포커스를 받으면 바깥 상자에 같은 윤곽선을 그린다. */
export const FOCUS_WITHIN_RING =
  "has-focus-visible:outline-solid has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring";

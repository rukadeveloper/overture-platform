/**
 * 셸 공통 좌우 여백 — 기본 16px(lg 32px)이고, 가로 모드 노치 기기에서는 안전 영역만큼 더 띄운다
 * (root layout의 viewport-fit=cover와 짝, PR #17 권고). 헤더·앱 본문·공개 본문·찾을 수 없음 화면이 같이 쓴다.
 * Tailwind가 CSS를 만들도록 완성된 클래스 문자열로 둔다.
 */
export const SHELL_GUTTER =
  "pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]";

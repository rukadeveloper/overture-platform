// 스냅샷 대상 화면 목록. 화면을 추가하면 같은 기능 브랜치에서 여기에 한 항목을 더하고 `npm run snapshot`을 실행한다.
// height는 iframe 높이(px)다. 내용보다 낮으면 iframe 안에 세로 스크롤바가 생겨 뷰포트 폭이 줄어든다
// (360px iframe이 345px로 그려짐). 내용이 늘면 여유 있게 올린다.
// 2026-11-30 실측(headless Chrome): /dev/kit 내용 높이 1280px 폭 2808, 360px 폭 4858.
// 2026-11-30 실측(P1 기능 5, 버튼·칩·카드 섹션 추가 후): 1280px 폭 5036, 360px 폭 8184.
// 2026-11-30 실측(P1 기능 6, 컷 모티프 섹션 추가 후): 1280px 폭 5978, 360px 폭 9526.
// 2026-11-30 실측(P1 기능 7, 상태 섹션 추가 후): 1280px 폭 7062, 360px 폭 11307(동작 줄이기 설정에서는 로딩 문구가 보여 +30·+60).

/** @typedef {{ label: string, path: string, status?: number, themes: ("dark"|"light")[], widths: number[], height: Record<number, number> }} SnapshotVariant */
/** @type {{ id: string, title: string, variants: SnapshotVariant[] }[]} */
export const SCREENS = [
  {
    id: "p1_kit",
    title: "P1 kit 기본 컴포넌트 모음",
    variants: [
      {
        label: "kit 모음",
        path: "/dev/kit",
        themes: ["dark", "light"],
        widths: [1280, 360],
        height: { 1280: 7800, 360: 12400 },
      },
    ],
  },
  // 기능 9·10에서 "p1_app-shell" 추가
];

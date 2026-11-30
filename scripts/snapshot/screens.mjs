// 스냅샷 대상 화면 목록. 화면을 추가하면 같은 기능 브랜치에서 여기에 한 항목을 더하고 `npm run snapshot`을 실행한다.
// height는 iframe 높이(px)다. 내용보다 낮으면 iframe 안에 세로 스크롤바가 생겨 뷰포트 폭이 줄어든다
// (360px iframe이 345px로 그려짐). 내용이 늘면 여유 있게 올린다.
// 2026-11-30 실측(headless Chrome): /dev/kit 내용 높이 1280px 폭 2808, 360px 폭 4858.
// 2026-11-30 실측(P1 기능 5, 버튼·칩·카드 섹션 추가 후): 1280px 폭 5036, 360px 폭 8184.
// 2026-11-30 실측(P1 기능 6, 컷 모티프 섹션 추가 후): 1280px 폭 5978, 360px 폭 9526.
// 2026-11-30 실측(P1 기능 7, 상태 섹션 추가 후): 1280px 폭 7062, 360px 폭 11307(동작 줄이기 설정에서는 로딩 문구가 보여 +30·+60).
// 2026-12-01 실측(P2 기능 5, 폼 섹션 추가 후): 1280px 폭 8350, 360px 폭 13215.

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
        height: { 1280: 9200, 360: 14400 },
      },
    ],
  },
  {
    // 셸 화면은 내용이 한 화면보다 짧아 iframe 높이가 곧 뷰포트다(하단 고정 탭이 iframe 아래 끝에 붙는다).
    // 2026-11-30 실측(P1 기능 9, headless Chrome): / 와 /home 모두 1280·360에서 내용이 800px 뷰포트 안에 든다
    // (공개 홈 본문 끝 약 300px, 앱 홈 빈 상태 끝 약 380px). 기능 10 상태 변형은 아래 실측 주석.
    id: "p1_app-shell",
    title: "P1 앱 셸",
    variants: [
      {
        label: "공개 홈",
        path: "/",
        themes: ["dark", "light"],
        widths: [1280, 360],
        height: { 1280: 900, 360: 900 },
      },
      {
        label: "앱 홈(빈 상태)",
        path: "/home",
        themes: ["dark", "light"],
        widths: [1280, 360],
        height: { 1280: 900, 360: 800 },
      },
      // P1 기능 10: 셸 상태. 로딩·오류는 개발 전용 미리보기(/dev/shell/*)로 셸 안 상태를 그린다.
      {
        label: "로딩",
        path: "/dev/shell/loading",
        themes: ["dark"],
        widths: [1280, 360],
        height: { 1280: 700, 360: 700 },
      },
      {
        label: "오류",
        path: "/dev/shell/error",
        themes: ["dark"],
        widths: [1280, 360],
        height: { 1280: 700, 360: 700 },
      },
      {
        // 없는 주소 → root not-found. 응답 상태 404를 기대한다(run.mjs가 status를 확인).
        label: "찾을 수 없음",
        path: "/__snapshot-not-found",
        status: 404,
        themes: ["dark"],
        widths: [360],
        height: { 360: 700 },
      },
    ],
  },
  {
    // P2 기능 6. 2026-12-01 실측(headless Chrome): 내용이 한 화면 안(360px 폭 본문 끝 약 490px, 1280px 약 500px).
    // iframe 높이가 곧 뷰포트다. 기능 7이 콜백 변형을 같은 파일에 더한다.
    id: "p2_login",
    title: "P2 로그인",
    variants: [
      {
        label: "로그인",
        path: "/login",
        themes: ["dark", "light"],
        widths: [1280, 360],
        height: { 1280: 800, 360: 800 },
      },
    ],
  },
];

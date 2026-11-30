# DESIGN — 오버추어 디자인 토큰

> 컨셉: **"막이 오르기 직전의 무대"** — 밤색 남보라 배경 위에 합작 컷들이 색색의 칩으로 빛나는 PV 편집 타임라인.
> 기획 덱(`docs/ppt/`)과 같은 팔레트를 쓴다. 코드에서는 아래 **토큰 이름만** 쓰고 색상 값을 직접 적지 않는다.
> 상태: 초안 v0.1 — P1 단계에서 실제 화면으로 검증 후 확정한다.

## 1. 색상

### 1-1. 기본 (다크 우선)

| 토큰 | 다크 (기본) | 라이트 | 용도 |
|------|------------|--------|------|
| `--background` | `#1A1433` | `#FFFFFF` | 페이지 배경 |
| `--surface` | `#2B2350` | `#F3F0FF` | 카드, 패널 |
| `--surface-raised` | `#362C63` | `#FFFFFF` | 모달, 팝오버 |
| `--foreground` | `#FFFFFF` | `#1A1433` | 본문 |
| `--muted-foreground` | `#B9B2D9` | `#6E6890` | 보조 텍스트, 캡션 |
| `--border` | `#3E3570` | `#E2DCF7` | 구분선 |
| `--primary` | `#7C5CFF` | `#7C5CFF` | 주요 버튼, 링크 (오버추어 바이올렛) |
| `--primary-foreground` | `#FFFFFF` | `#FFFFFF` | |
| `--accent-cyan` | `#22B8CF` | `#0E8FA3` | 합작소(A) 강조, 완성 상태 |
| `--accent-pink` | `#FF4F8B` | `#E0336F` | 리퀘스트(B) 강조, 확인 필요 |
| `--accent-amber` | `#FFB238` | `#C77F00` | 페스타(C) 강조, 진행 중 |
| `--destructive` | `#FF5A5F` | `#D92D33` | 삭제, 무산 |

- 라이트 모드의 강조색은 흰 배경 대비(4.5:1)를 위해 한 단계 어둡게 둔다.
- 강조색 위 텍스트: cyan·amber·pink 위에는 `--background`(어두운 글자), primary 위에는 흰 글자.

### 1-2. 구간(컷) 상태 — 보드·배지 공통

| 상태 | 토큰 | 다크 값 | 라벨 |
|------|------|---------|------|
| 모집 | `--cut-open` | `#7C5CFF` | 모집 중 |
| 배정 | `--cut-assigned` | `#5B6CFF` | 배정됨 |
| 러프 | `--cut-rough` | `#FFB238` | 러프 |
| 선화 | `--cut-lineart` | `#FFC970` | 선화 |
| 채색 | `--cut-color` | `#FF8FB8` | 채색 |
| 완성 | `--cut-done` | `#22B8CF` | 완성 |
| 검수완료 | `--cut-approved` | `#2BD9A0` | 검수 완료 |
| 빈 구간 | `--cut-empty` | `#6E6890` | 빈 구간 |
| 확인 필요 | `--cut-alert` | `#FF4F8B` | 규격 확인 |

- 색만으로 상태를 구분하지 않는다. 배지에는 항상 라벨 텍스트를 함께 둔다(색약 대응).

## 2. 타이포그래피

| 토큰 | 값 |
|------|----|
| 폰트 | `Pretendard Variable` (SIL OFL), 대체 `"Malgun Gothic", system-ui, sans-serif` |
| 숫자·타임코드 | `font-variant-numeric: tabular-nums` (구간 시간 `0:12–0:18` 정렬) |
| `text-display` | 36/44px, 800 |
| `text-title` | 24/32px, 700 |
| `text-heading` | 18/26px, 700 |
| `text-body` | 15/24px, 400 |
| `text-caption` | 12/18px, 500 |
| `text-tag` | 11/14px, 700, 대문자 영문 (`CUT 03`) |

- 한글 줄바꿈: 본문에 `word-break: keep-all`을 기본 적용한다.

## 3. 형태·간격·그림자

| 토큰 | 값 | 용도 |
|------|----|------|
| `--radius-sm` | 6px | 칩, 입력 |
| `--radius-md` | 12px | 카드, 버튼 |
| `--radius-lg` | 20px | 모달, 시트 |
| `--radius-pill` | 999px | 상태 배지, `CUT nn` 태그 |
| 간격 단위 | 4px 그리드 (Tailwind 기본) | |
| `--shadow-card` | `0 2px 8px rgb(10 6 30 / 0.12)` | 라이트 카드 |
| `--glow-primary` | `0 0 0 3px rgb(124 92 255 / 0.35)` | 포커스 링 |

## 4. 모션

| 토큰 | 값 | 용도 |
|------|----|------|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | 진입 |
| `--dur-fast` | 120ms | 호버, 토글 |
| `--dur-base` | 200ms | 패널, 칩 이동 |
| `--dur-slow` | 360ms | 공개 완료 축하 연출 |

- `prefers-reduced-motion`이면 이동·확대 애니메이션을 끈다.

## 5. 시각 모티프

- **컷 타임라인 칩:** 폭이 다른 둥근 칩이 나란히 놓인 PV 타임라인. 홈·합작 헤더·빈 상태 일러스트에 반복 사용.
- **`CUT nn` 태그:** 섹션 번호·구간 번호 표시용 알약 모양 태그.
- **플레이헤드:** 얇은 흰 세로선. 현재 시점·D-day 표시.
- 금지: 화면 가장자리 장식 띠, 무지개 그라디언트 남용, AI 생성 이미지 일러스트(커뮤니티 정서상 브랜드 리스크).

## 6. 구현 매핑 (P1에서 적용)

- 위 토큰은 `src/styles/globals.css`의 `:root`(라이트)와 `.dark`(다크) CSS 변수로 정의한다.
- shadcn UI 변수(`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--ring` 등)는 이 표의 같은 이름 토큰에 연결한다.
- Tailwind에는 `cut-*`, `accent-*` 색상을 CSS 변수 참조로 등록한다 (`bg-cut-done` 등).

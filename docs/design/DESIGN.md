# DESIGN — 오버추어 디자인 토큰

> 컨셉: **"막이 오르기 직전의 무대"** — 밤색 남보라 배경 위에 합작 컷들이 색색의 칩으로 빛나는 PV 편집 타임라인.
> 기획 덱(`docs/ppt/`)과 같은 팔레트를 쓴다. 코드에서는 아래 **토큰 이름만** 쓰고 색상 값을 직접 적지 않는다.
> 상태: v0.2 — P1에서 글자 대비를 계산해 반영했다(2026-11-30, 사용자 결정 A안: 버튼용 `--primary`와 라이트 `--destructive` 조정). P1 기능 5에서 포커스 표시 대비(3:1)를 위해 `--focus-ring`을 추가했다(1-1, 1-3).
> 1-1·1-2 표의 값은 `src/styles/globals.css`와 테스트(`src/styles/design-tokens.test.ts`, P1 기능 1)로 대조된다. 값을 바꿀 때는 **기능 브랜치에서 이 문서와 `globals.css`를 함께** 바꾼다. 문서만 바꾸면 다음 검증이 실패한다.
> 1-1의 조정값(`#7350F5`, `#D0282E`)은 손으로 계산한 근삿값을 기준으로 골랐다. 정확한 대비는 P1 기능 1의 테스트가 잰다. 테스트에서 4.5:1에 못 미치면 기능 1이 이 문서와 `globals.css`를 함께 고친다.

## 1. 색상

### 1-1. 기본 (다크 우선)

| 토큰 | 다크 (기본) | 라이트 | 용도 |
|------|------------|--------|------|
| `--background` | `#1A1433` | `#FFFFFF` | 페이지 배경 |
| `--surface` | `#2B2350` | `#F3F0FF` | 카드, 패널 |
| `--surface-raised` | `#362C63` | `#FFFFFF` | 모달, 팝오버 |
| `--foreground` | `#FFFFFF` | `#1A1433` | 본문 |
| `--muted-foreground` | `#B9B2D9` | `#6E6890` | 보조 텍스트, 캡션 |
| `--border` | `#3E3570` | `#E2DCF7` | 구분선, 스켈레톤 채움 |
| `--primary` | `#7350F5` | `#7350F5` | 주요 버튼 배경 (버튼용 오버추어 바이올렛) |
| `--primary-foreground` | `#FFFFFF` | `#FFFFFF` | |
| `--accent-cyan` | `#22B8CF` | `#0E8FA3` | 합작소(A) 강조, 완성 상태 |
| `--accent-pink` | `#FF4F8B` | `#E0336F` | 리퀘스트(B) 강조, 확인 필요 |
| `--accent-amber` | `#FFB238` | `#C77F00` | 페스타(C) 강조, 진행 중 |
| `--destructive` | `#FF5A5F` | `#D0282E` | 삭제, 무산 |
| `--focus-ring` | `#9B85FF` | `#7350F5` | 포커스 표시(윤곽선) 전용. 글자·채움에 쓰지 않는다 |

- **브랜드색 `#7C5CFF`는 `--cut-open`(1-2)과 `--glow-primary`(3절)에 그대로 남긴다.** `--primary`는 흰 버튼 라벨의 대비(4.5:1)를 맞추려고 한 단계 어둡게 했다. `#7C5CFF` 위 흰 글자는 약 4.36:1이다.
- 라이트 `--destructive`는 `#D92D33`에서 `#D0282E`로 바꿨다. `#D92D33`은 라이트 `--surface` 위에서 약 4.28:1이었다.
- `--focus-ring`은 포커스 표시가 놓이는 모든 표면 위에서 3:1을 넘도록 정한 바이올렛이다(1-3 「글자 외 요소」). 다크 `--primary`(`#7350F5`)는 다크 `--surface` 위 2.88:1, `--surface-raised` 위 2.47:1이라 포커스 표시로 쓸 수 없어서, 다크에서는 같은 계열의 밝은 값 `#9B85FF`(최소 4.24:1)를 쓴다. 라이트는 `--primary`와 같은 `#7350F5`(최소 4.46:1)다. shadcn의 `--ring`이 이 토큰을 가리킨다(6절).
- 이 표의 행에는 16진수 값을 다크·라이트 두 개만 둔다. 테스트는 **`|`로 시작하는 표 행만** 읽고, 행의 첫 값을 다크, 둘째 값을 라이트로 읽는다. 비고는 표 밖(글머리 줄)에 적는다.

**색 사용 규칙**

- 강조색(`accent-*`)과 컷 색(`cut-*`)은 **채움·표시용**이다(칩, 점, 테두리, 막대). 글자색으로 쓰지 않는다. 라이트 강조색을 흰 배경 위 글자로 쓰면 cyan 약 3.8:1, amber 약 3.3:1, pink 약 4.3:1로 4.5:1에 못 미친다(계산 근삿값).
- 강조색·컷 색 **위에 글자를 올리지 않는다**(P1 kit 기준). 상태 배지는 "색 점 + 기본 글자색 라벨"로 만든다. 글자를 올려야 할 곳이 생기면 그 단계에서 1-3 표에 대비 쌍을 추가하고 테스트를 통과시킨 뒤 쓴다.
- `--primary`는 버튼 배경에만 쓴다. 링크·글자색으로 쓰지 않는다. 링크는 `text-foreground`와 밑줄로 표시한다.

### 1-2. 구간(컷) 상태 — 보드·배지 공통

| 상태 | 토큰 | 다크 | 라이트 | 라벨 |
|------|------|------|--------|------|
| 모집 | `--cut-open` | `#7C5CFF` | `#7C5CFF` | 모집 중 |
| 배정 | `--cut-assigned` | `#5B6CFF` | `#5B6CFF` | 배정됨 |
| 러프 | `--cut-rough` | `#FFB238` | `#FFB238` | 러프 |
| 선화 | `--cut-lineart` | `#FFC970` | `#FFC970` | 선화 |
| 채색 | `--cut-color` | `#FF8FB8` | `#FF8FB8` | 채색 |
| 완성 | `--cut-done` | `#22B8CF` | `#22B8CF` | 완성 |
| 검수완료 | `--cut-approved` | `#2BD9A0` | `#2BD9A0` | 검수 완료 |
| 빈 구간 | `--cut-empty` | `#6E6890` | `#6E6890` | 빈 구간 |
| 확인 필요 | `--cut-alert` | `#FF4F8B` | `#FF4F8B` | 규격 확인 |

- 색만으로 상태를 구분하지 않는다. 배지에는 항상 라벨 텍스트를 함께 둔다(색약 대응).
- 라이트 값은 다크와 같다. 컷 색은 채움 전용이라 글자 대비 문제가 없다.
- 라이트 배경에서 밝은 칩(선화·러프 등)은 kit 칩의 안쪽 테두리(`ring-foreground/10`)로 윤곽을 준다. 보드(P5)에서 다시 검토한다.
- 라벨 열은 코드의 `CUT_STATUS_LABEL`(P1 기능 6)과 테스트로 대조된다.

### 1-3. 대비 보장 쌍

P1 기능 1의 테스트가 다크·라이트에서 각각 아래 쌍을 검사한다. 기준은 4.5:1이다. 이 표에 없는 조합으로 글자를 쓰려면 먼저 이 표와 테스트에 쌍을 추가한다.

| 글자 | 배경 |
|------|------|
| `--foreground` | `--background`, `--surface`, `--surface-raised` |
| `--muted-foreground` | `--background`, `--surface`, `--surface-raised` |
| `--primary-foreground` | `--primary` |
| `--destructive` | `--background`, `--surface` |
| `--brand-kakao-fg` | `--brand-kakao-bg` |
| `--brand-google-fg` | `--brand-google-bg` |
| `--brand-discord-fg` | `--brand-discord-bg` |

- 주의: 다크 `--destructive`(`--surface-raised` 위, 모달·팝오버 안 오류 문구)는 약 4.05:1로 미달이라 이 표에 넣지 않았다. 모달 안 오류 문구가 필요해지면 그 단계에서 값을 조정해 쌍을 추가한다.

#### 글자 외 요소 (포커스 표시·입력 테두리) — 기준 3:1

WCAG 1.4.11(글자 외 요소 대비). 같은 테스트가 다크·라이트에서 아래 쌍을 3:1 기준으로 검사한다(P1 기능 5).

| 요소 | 배경 |
|------|------|
| `--focus-ring` | `--background`, `--surface`, `--surface-raised` |
| `--muted-foreground`(입력 테두리) | `--background`, `--surface` |

- 포커스 표시는 **불투명** 2px 윤곽선을 요소에서 2px 띄워 그린다(kit `FOCUS_RING`, 전역 `outline-ring`). 띄워 그리므로 윤곽선 옆에는 요소가 놓인 표면 색만 닿는다 — 주요 버튼(`--primary`) 배경과의 대비는 따지지 않는다.
- 반투명 링(`ring-ring/50`, 약 1.6~2.1:1)과 `--glow-primary`(알파 0.35, 약 1.5~1.6:1)는 3:1에 못 미친다. **포커스 표시로 쓰지 않는다.** 윤곽선은 Windows 고대비(강제 색) 모드에서도 남는다(`box-shadow` 링은 사라진다).
- 입력란 테두리(kit `TextField`)는 `--muted-foreground`로 그린다(P2 기능 5). `--border`·`--input`(다크 `#3E3570`)은 입력 테두리 3:1에 못 미쳐 입력란에 쓰지 않는다(구분선·스켈레톤 채움 전용). 입력란은 페이지 배경이나 카드(`--surface`) 위에 둔다 — 모달(`--surface-raised`) 안 폼은 오류 문구 대비(위 주의)와 함께 그 단계에서 다시 정한다.
- 선택 상태(ToggleChip 등)는 색만으로 구분하지 않는다. 체크 아이콘(글자색 `--foreground`)을 함께 둔다.

### 1-4. 외부 브랜드 색 (소셜 로그인 버튼 전용)

결정 4 A안(2026-12-01 사용자): 소셜 로그인 버튼은 각 제공자의 공식 가이드를 따른다. 이 절의 색은 **로그인 버튼과 그 로고에만** 쓰고 오버추어 화면의 다른 곳에 쓰지 않는다. 값은 아래 출처 원문에서 옮겼다(확인 2026-12-01). 버튼 배경·글자 쌍은 1-3 표에 있어 4.5:1을 검사한다.

| 토큰 | 다크 | 라이트 | 용도 |
|------|------|--------|------|
| `--brand-kakao-bg` | `#FEE500` | `#FEE500` | 카카오 버튼 배경(컨테이너) |
| `--brand-kakao-fg` | `#000000` | `#000000` | 카카오 심볼(100%)·레이블(85% 불투명) |
| `--brand-google-bg` | `#131314` | `#FFFFFF` | Google 버튼 배경(다크 테마 / 라이트 테마) |
| `--brand-google-fg` | `#E3E3E3` | `#1F1F1F` | Google 버튼 글자 |
| `--brand-google-border` | `#8E918F` | `#747775` | Google 버튼 1px 안쪽 테두리 |
| `--brand-discord-bg` | `#5865F2` | `#5865F2` | Discord 버튼 배경(Blurple) |
| `--brand-discord-fg` | `#FFFFFF` | `#FFFFFF` | Discord 버튼 글자·흰색 심볼 |
| `--brand-google-g-red` | `#FF4641` | `#FF4641` | Google G 로고 그라데이션(공식 SVG 값 그대로) |
| `--brand-google-g-red-2` | `#FD4641` | `#FD4641` | 〃 |
| `--brand-google-g-blue` | `#3186FF` | `#3186FF` | 〃 |
| `--brand-google-g-teal` | `#00A5B7` | `#00A5B7` | 〃 |
| `--brand-google-g-green` | `#0EBC5F` | `#0EBC5F` | 〃 |
| `--brand-google-g-lime` | `#6CC400` | `#6CC400` | 〃 |
| `--brand-google-g-yellow` | `#FFCC00` | `#FFCC00` | 〃 |
| `--brand-google-g-yellow-2` | `#FFD314` | `#FFD314` | 〃 |
| `--brand-google-g-orange` | `#FF6A2B` | `#FF6A2B` | 〃 |
| `--brand-google-g-pink` | `#FF5B8B` | `#FF5B8B` | 〃 |
| X | 미확정 | 미확정 | X 브랜드 가이드 미확인(about.x.com 403, brand.x.com·developer.x.com 402, 2026-12-01). 사용자가 공식 자산을 주면 교체. 그때까지 오버추어 secondary 버튼 + 글자만 |

- 출처: 카카오 https://developers.kakao.com/docs/ko/kakaologin/design-guide (컨테이너 #FEE500, 심볼 #000000, 레이블 #000000 85%, radius 12px, 문구 "카카오 로그인"). 심볼 path는 리소스 페이지 미리보기 SVG(https://developers.kakao.com/tool/images/resource/preview/login-complete-ko.svg)에서 옮겼다 — 이 미리보기는 심볼 #191919·radius 8이라 본문과 다르며, 색·radius는 본문을 따른다.
- 출처: Google https://developers.google.com/identity/branding-guidelines (라이트 fill #FFFFFF·stroke #747775·글자 #1F1F1F, 다크 fill #131314·stroke #8E918F·글자 #E3E3E3, Google Sans Medium 14/20, "Continue with Google" 현지화 허용). G 로고는 공식 signin-assets.zip의 SVG를 그대로 옮기고 색만 토큰으로 바꿨다. 글꼴은 Google Sans를 따로 싣지 않고 Pretendard로 쓴다(새 폰트 파일 없음 — 가이드와 다른 점).
- 출처: Discord https://discord.com/branding (Blurple #5865F2, 로고는 color·black·white만, 변형 금지, 버튼 지침 없음). 공식 Symbol(White) SVG를 옮겼다. 흰 글자 / Blurple 대비 약 4.61:1.
- 라이트 페이지 배경(`--background` #FFFFFF) 위 카카오 노랑 버튼 경계는 약 1.28:1이다. 버튼은 글자·로고로 식별되므로 경계 대비는 따지지 않는다(1.4.11은 식별에 필요한 시각 정보에 적용). Google 버튼은 가이드의 1px 테두리가 경계를 그린다.
- `globals.css`의 16진수 검사(1-1·1-2 값 집합)는 이 표도 읽는다. 로고 SVG의 색도 이 토큰만 쓴다(소스 16진수 금지 유지).

## 2. 타이포그래피

| 토큰 | 값 |
|------|----|
| 폰트 | `Pretendard Variable` (SIL OFL), 대체 `"Malgun Gothic", system-ui, sans-serif` |
| 숫자·타임코드 | `font-variant-numeric: tabular-nums` (구간 시간 `0:12–0:18` 정렬) |
| `text-display` | 36/44px, 800 |
| `text-title` | 24/32px, 700 |
| `text-heading` | 18/26px, 700 |
| `text-body` | 15/24px, 400 |
| `text-field` | 16/24px, 400 — 입력란 전용. iOS Safari는 16px 미만 입력란을 포커스 때 확대한다 |
| `text-caption` | 12/18px, 500 |
| `text-tag` | 11/14px, 700, 대문자 영문 (`CUT 03`) |

- 한글 줄바꿈: 본문에 `word-break: keep-all`을 기본 적용한다.
- 폰트 파일: Pretendard 1.3.9 공식 배포본의 **전체 가변판** `PretendardVariable.woff2`(2,057,688 B, 굵기 45~920) 하나를 `next/font/local`로 쓴다. 폰트 파일과 OFL 전문(Reserved Font Name "Pretendard")은 `src/styles/fonts/pretendard/`에 둔다. 배포본을 직접 잘라내거나 변환하지 않는다.
- 배포본에 가변 서브셋판이 없어(가변은 전체판·동적 서브셋만, 서브셋은 고정 굵기판만) 전체판을 택했다. 드문 음절도 빠지지 않는 대신 첫 방문 때 약 2MB를 내려받는다(preload는 `Link` 응답 헤더로 나간다). 성능 점검 때 고정 굵기 서브셋(약 1.08MB, 2,780음절) 전환을 다시 검토한다.
- 입력란 글자 토큰 이름은 `text-field`다. `text-input`은 shadcn 색 토큰 `--color-input`과 이름이 겹쳐 글자색까지 `--input`(다크 `#3E3570`, 약 1.6:1)으로 바꾼다(P2 기능 5 실측). 글자 크기 토큰 이름은 색 토큰 이름과 겹치지 않게 짓는다(테스트로 검사).
- `text-*` 7종은 Tailwind 유틸리티(`text-display` 등)로 등록하고, `@/lib/utils`의 `cn` 병합 규칙에도 등록한다.
- 코드 글꼴: `font-mono`(Tailwind 기본 고정폭 스택, 별도 폰트 파일 없음)는 개발 전용 화면(`/dev/*`)의 토큰 이름·견본 설명에만 쓴다. 사용자 화면에서는 쓰지 않는다 — 타임코드 정렬은 `tabular-nums`로 한다.

## 3. 형태·간격·그림자

| 토큰 | 값 | 용도 |
|------|----|------|
| `--radius-sm` | 6px | 칩, 입력 |
| `--radius-md` | 12px | 카드, 버튼 |
| `--radius-lg` | 20px | 모달, 시트 |
| `--radius-pill` | 999px | 상태 배지, `CUT nn` 태그 |
| 간격 단위 | 4px 그리드 (Tailwind 기본) | |
| `--shadow-card` | `0 2px 8px rgb(10 6 30 / 0.12)` | 라이트 카드 |
| `--glow-primary` | `0 0 0 3px rgb(124 92 255 / 0.35)` | 장식용 글로 (브랜드색 기준 — 1-1 비고). 포커스 표시로 쓰지 않는다 |

- shadcn 기준값 `--radius`는 12px로 둔다. `rounded-xl`~`rounded-4xl`은 shadcn 계산식(`calc(var(--radius) * …)`)을 그대로 둔다. kit은 `sm`·`md`·`lg`·`pill`만 쓴다.
- `--shadow-card`는 라이트 전용이다. kit은 `shadow-card dark:shadow-none`으로 쓴다.
- 포커스: `--ring`은 `--focus-ring`을 가리킨다. kit 컴포넌트는 shadcn의 반투명 링(`ring-ring/50`)을 끄고 불투명 윤곽선(`outline-2 outline-offset-2 outline-ring`)을 쓴다. 전역 기본 윤곽선 색도 불투명 `outline-ring`이다. 근거와 대비 기준은 1-3 「글자 외 요소」.
- `--glow-primary`는 Tailwind `shadow-glow`로 등록되어 있지만 대비가 1.5:1 안팎이라 포커스·선택 표시에 쓰지 않는다(장식 전용).

## 4. 모션

| 토큰 | 값 | 용도 |
|------|----|------|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | 진입 |
| `--dur-fast` | 120ms | 호버, 토글 |
| `--dur-base` | 200ms | 패널, 칩 이동 |
| `--dur-slow` | 360ms | 공개 완료 축하 연출 |

- `prefers-reduced-motion`이면 이동·확대 애니메이션을 끈다. 구현은 전역 규칙으로, 애니메이션·전환 시간을 1ms로 줄인다.
- Tailwind에서는 `duration-(--dur-fast)`처럼 변수로 쓰고, 이징은 `ease-out`을 쓴다(Tailwind 기본 `--ease-out`을 위 값으로 덮어쓴다).

## 5. 시각 모티프

- **컷 타임라인 칩:** 폭이 다른 둥근 칩이 나란히 놓인 PV 타임라인. 홈·합작 헤더·빈 상태 일러스트에 반복 사용.
- **`CUT nn` 태그:** 섹션 번호·구간 번호 표시용 알약 모양 태그.
- **플레이헤드:** 얇은 세로선(기본 글자색 `--foreground` — 다크에서는 흰 선, 라이트에서는 어두운 선). 칩 위에서도 보이도록 배경색 1px 테두리를 두른다. 현재 시점·D-day 표시. 예외: 브라우저 탭 아이콘(`src/app/icon.svg`)은 페이지 변수를 읽을 수 없어 남보라 바탕 위 흰 선으로 고정한다.
- 금지: 화면 가장자리 장식 띠, 무지개 그라디언트 남용, AI 생성 이미지 일러스트(커뮤니티 정서상 브랜드 리스크).

## 6. 구현 매핑 (P1에서 적용)

- 위 토큰은 `src/styles/globals.css`의 `:root`(라이트)와 `.dark`(다크) CSS 변수로 정의한다. 값은 이 문서의 16진수를 그대로 쓴다.
- Tailwind에는 `surface`, `surface-raised`, `cut-*`, `accent-*` 색상을 CSS 변수 참조로 등록한다(`bg-cut-done`, `bg-surface` 등). 반경·타이포·그림자는 `@theme`에 값으로 등록한다.
- shadcn UI 변수는 아래처럼 이 문서의 토큰에 연결한다. 값은 모두 `var()` 참조이며 색을 새로 정하지 않는다.

| shadcn 변수 | 다크 | 라이트 |
|-------------|------|--------|
| `--card` / `--card-foreground` | `var(--surface)` / `var(--foreground)` | 같음 |
| `--popover` / `--popover-foreground` | `var(--surface-raised)` / `var(--foreground)` | 같음 |
| `--secondary`, `--accent` | `var(--surface-raised)` | `var(--surface)` |
| `--secondary-foreground`, `--accent-foreground` | `var(--foreground)` | 같음 |
| `--muted` | `var(--surface)` | 같음 |
| `--input` | `var(--border)` | 같음 |
| `--ring` | `var(--focus-ring)` | 같음 |
| `--chart-1` ~ `--chart-5` | `var(--cut-open)`, `var(--accent-cyan)`, `var(--accent-pink)`, `var(--accent-amber)`, `var(--cut-approved)` | 같음 |
| `--sidebar-*` | surface·foreground·primary·primary-foreground·accent·accent-foreground·border·ring에 `var()`로 연결 | 같음 |

- shadcn의 `--accent`(호버 배경)와 이 문서의 `--accent-cyan/pink/amber`는 이름이 다른 별개 토큰이다(`bg-accent`와 `bg-accent-cyan`으로 함께 쓸 수 있다).
- **테마 전환:** `<html>`의 `dark` 클래스로 바꾼다. 서버 HTML은 항상 다크다. 사용자가 라이트를 고르면 `localStorage`의 `overture-theme` 키에 `"light"`를 저장하고, `<head>`의 인라인 스크립트가 첫 화면이 그려지기 전에 `dark` 클래스를 지운다. 시스템 설정(`prefers-color-scheme`)은 따르지 않는다(다크 기본 유지). 근거는 ARCHITECTURE 「Next.js 설정 제약」 2항이다.

/**
 * DESIGN.md 토큰 견본. 색은 값을 적지 않고 토큰 이름과 Tailwind 클래스만 보여준다
 * (색 값의 기준은 DESIGN.md·globals.css 한곳).
 * 타이포·반경·모션의 `spec`·`value` 글자는 화면 표기용 사본이다. DESIGN 2~4절 값을 바꾸면 여기도 함께 고친다
 * (실제 스타일은 클래스가 globals.css 값을 쓰므로 사본이 틀려도 견본 모양은 맞게 나온다).
 *
 * Tailwind는 소스에 완성된 클래스 문자열이 있어야 CSS를 만든다.
 * 그래서 견본 클래스는 아래 정적 배열에 통째로 적고 문자열을 조합하지 않는다.
 * 강조색·컷 색 위에는 글자를 올리지 않는다(DESIGN 1-1 색 사용 규칙) — 색 칩 옆에 라벨을 둔다.
 */
import { cn } from "@/lib/utils";

const COLOR_SWATCHES = [
  { token: "--background", className: "bg-background", usage: "페이지 배경" },
  { token: "--surface", className: "bg-surface", usage: "카드, 패널" },
  { token: "--surface-raised", className: "bg-surface-raised", usage: "모달, 팝오버" },
  { token: "--foreground", className: "bg-foreground", usage: "본문 글자" },
  { token: "--muted-foreground", className: "bg-muted-foreground", usage: "보조 글자, 캡션" },
  { token: "--border", className: "bg-border", usage: "구분선" },
  { token: "--primary", className: "bg-primary", usage: "주요 버튼 배경" },
  { token: "--primary-foreground", className: "bg-primary-foreground", usage: "주요 버튼 글자" },
  { token: "--accent-cyan", className: "bg-accent-cyan", usage: "합작소 강조, 완성" },
  { token: "--accent-pink", className: "bg-accent-pink", usage: "리퀘스트 강조, 확인 필요" },
  { token: "--accent-amber", className: "bg-accent-amber", usage: "페스타 강조, 진행 중" },
  { token: "--destructive", className: "bg-destructive", usage: "삭제, 무산" },
  // --focus-ring은 Tailwind 색으로 따로 등록하지 않고 shadcn --ring(= var(--focus-ring))으로 쓴다
  { token: "--focus-ring", className: "bg-ring", usage: "포커스 윤곽선 (outline-ring)" },
] as const;

const CUT_STATUS_SWATCHES = [
  { token: "--cut-open", className: "bg-cut-open", label: "모집 중" },
  { token: "--cut-assigned", className: "bg-cut-assigned", label: "배정됨" },
  { token: "--cut-rough", className: "bg-cut-rough", label: "러프" },
  { token: "--cut-lineart", className: "bg-cut-lineart", label: "선화" },
  { token: "--cut-color", className: "bg-cut-color", label: "채색" },
  { token: "--cut-done", className: "bg-cut-done", label: "완성" },
  { token: "--cut-approved", className: "bg-cut-approved", label: "검수 완료" },
  { token: "--cut-empty", className: "bg-cut-empty", label: "빈 구간" },
  { token: "--cut-alert", className: "bg-cut-alert", label: "규격 확인" },
] as const;

const TYPE_SCALE = [
  { className: "text-display", spec: "36/44px · 800", sample: "막이 오르기 직전" },
  { className: "text-title", spec: "24/32px · 700", sample: "봄맞이 합작 모집" },
  { className: "text-heading", spec: "18/26px · 700", sample: "구간 나누기" },
  { className: "text-body", spec: "15/24px · 400", sample: "마감 사흘 전에 러프를 올려 주세요." },
  { className: "text-caption", spec: "12/18px · 500", sample: "참가 12명 · 크레딧 공개 예정" },
  { className: "text-tag", spec: "11/14px · 700, 대문자 영문", sample: "CUT 03" },
] as const;

const RADIUS_SWATCHES = [
  { className: "rounded-sm", value: "6px", usage: "칩, 입력" },
  { className: "rounded-md", value: "12px", usage: "카드, 버튼" },
  { className: "rounded-lg", value: "20px", usage: "모달, 시트" },
  { className: "rounded-pill", value: "999px", usage: "상태 배지, CUT 태그" },
] as const;

const SHADOW_SWATCHES = [
  {
    className: "shadow-card dark:shadow-none",
    name: "shadow-card",
    usage: "라이트 카드. 다크에서는 dark:shadow-none으로 끈다",
  },
  {
    className: "shadow-glow",
    name: "shadow-glow",
    usage: "장식용 글로 (--glow-primary). 대비가 낮아 포커스 표시로 쓰지 않는다",
  },
] as const;

const MOTION_TOKENS = [
  { token: "--dur-fast", utility: "duration-(--dur-fast)", value: "120ms", usage: "호버, 토글" },
  { token: "--dur-base", utility: "duration-(--dur-base)", value: "200ms", usage: "패널, 칩 이동" },
  { token: "--dur-slow", utility: "duration-(--dur-slow)", value: "360ms", usage: "공개 완료 축하 연출" },
  {
    token: "--ease-out",
    utility: "ease-out",
    value: "cubic-bezier(0.22, 1, 0.36, 1)",
    usage: "진입",
  },
] as const;

const SWATCH_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";
const CARD = "flex min-w-0 items-center gap-3 rounded-md border border-border bg-surface p-3";
const CHIP = "size-10 shrink-0 rounded-sm ring-1 ring-foreground/10 ring-inset";
const CODE = "font-mono text-caption text-muted-foreground wrap-anywhere";

export function ColorSwatches() {
  return (
    <ul className={SWATCH_GRID}>
      {COLOR_SWATCHES.map((swatch) => (
        <li key={swatch.token} className={CARD}>
          <span aria-hidden="true" className={cn(CHIP, swatch.className)} />
          <div className="flex min-w-0 flex-col">
            <span className="text-body">{swatch.usage}</span>
            <code className={CODE}>{swatch.token}</code>
            <code className={CODE}>{swatch.className}</code>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CutStatusSwatches() {
  return (
    <ul className={SWATCH_GRID}>
      {CUT_STATUS_SWATCHES.map((swatch) => (
        <li key={swatch.token} className={CARD}>
          <span aria-hidden="true" className={cn(CHIP, swatch.className)} />
          <div className="flex min-w-0 flex-col">
            <span className="text-body">{swatch.label}</span>
            <code className={CODE}>{swatch.token}</code>
            <code className={CODE}>{swatch.className}</code>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function TypeScale() {
  return (
    <ul className="flex flex-col gap-3">
      {TYPE_SCALE.map((item) => (
        <li
          key={item.className}
          className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-surface p-4"
        >
          <p className={item.className}>{item.sample}</p>
          <code className={CODE}>
            {item.className} · {item.spec}
          </code>
        </li>
      ))}
      <li className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-surface p-4">
        <p className="text-body tabular-nums">0:12–0:18 · 1:04–1:10</p>
        <code className={CODE}>tabular-nums · 숫자·타임코드 정렬</code>
      </li>
    </ul>
  );
}

export function RadiusSwatches() {
  return (
    <ul className={SWATCH_GRID}>
      {RADIUS_SWATCHES.map((swatch) => (
        <li key={swatch.className} className={CARD}>
          <span
            aria-hidden="true"
            className={cn(
              "h-10 w-16 shrink-0 border-2 border-muted-foreground bg-surface-raised",
              swatch.className,
            )}
          />
          <div className="flex min-w-0 flex-col">
            <span className="text-body">{swatch.usage}</span>
            <code className={CODE}>
              {swatch.className} · {swatch.value}
            </code>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ShadowSwatches() {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {SHADOW_SWATCHES.map((swatch) => (
        <li
          key={swatch.name}
          className={cn(
            "flex min-w-0 flex-col gap-1 rounded-md bg-surface-raised p-4",
            swatch.className,
          )}
        >
          <code className="font-mono text-body wrap-anywhere">{swatch.name}</code>
          <span className="text-caption text-muted-foreground">{swatch.usage}</span>
        </li>
      ))}
    </ul>
  );
}

export function MotionTokens() {
  return (
    <ul className={SWATCH_GRID}>
      {MOTION_TOKENS.map((item) => (
        <li
          key={item.token}
          className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-surface p-3"
        >
          <span className="text-body">{item.usage}</span>
          <code className={CODE}>
            {item.token} · {item.value}
          </code>
          <code className={CODE}>{item.utility}</code>
        </li>
      ))}
    </ul>
  );
}

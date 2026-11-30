/**
 * kit 견본 — Button, Chip, ToggleChip. 서버 컴포넌트다("use client"는 ToggleChip 자신에만 있다).
 * 견본 문구가 클라이언트 청크에 실리지 않게 이 파일에는 상태·핸들러를 두지 않는다.
 */
import { BellIcon, PlusIcon } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/kit/Button";
import { Chip, type ChipTone } from "@/components/kit/Chip";
import { ToggleChip } from "@/components/kit/ToggleChip";

const BUTTON_VARIANTS: ReadonlyArray<{ variant: ButtonVariant; label: string; usage: string }> = [
  { variant: "primary", label: "참가 신청", usage: "화면마다 하나뿐인 주요 동작" },
  { variant: "secondary", label: "규칙 카드 보기", usage: "보조 동작" },
  { variant: "outline", label: "임시 저장", usage: "덜 중요한 동작, 카드 위" },
  { variant: "ghost", label: "나중에", usage: "취소·닫기" },
  { variant: "destructive", label: "구간 반납", usage: "되돌리기 어려운 동작" },
];

const BUTTON_SIZES: ReadonlyArray<Exclude<ButtonSize, "icon">> = ["sm", "md", "lg"];

const CHIP_TONES: ReadonlyArray<{ tone: ChipTone; label: string }> = [
  { tone: "neutral", label: "선화" },
  { tone: "cyan", label: "합작소" },
  { tone: "pink", label: "리퀘스트" },
  { tone: "amber", label: "페스타" },
];

const ROW = "flex flex-wrap items-center gap-3";
const CAPTION = "font-mono text-caption text-muted-foreground";
const PANEL = "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4";

export function ButtonSamples() {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {BUTTON_VARIANTS.map(({ variant, label, usage }) => (
          <li key={variant} className={PANEL}>
            <p className="text-body">
              <code className={CAPTION}>variant=&quot;{variant}&quot;</code> · {usage}
            </p>
            <div className={ROW}>
              {BUTTON_SIZES.map((size) => (
                <Button key={size} variant={variant} size={size}>
                  {label}
                </Button>
              ))}
              <Button variant={variant} size="icon" aria-label={`${label} (아이콘)`}>
                <PlusIcon aria-hidden="true" />
              </Button>
            </div>
            <p className={CAPTION}>sm · md · lg · icon</p>
          </li>
        ))}
      </ul>

      <div className={PANEL}>
        <p className="text-body">상태</p>
        <div className={ROW}>
          <Button loading>임시 저장</Button>
          <Button disabled variant="secondary">
            마감됨
          </Button>
          <Button asChild variant="outline">
            <a href="#card">카드 견본으로 이동</a>
          </Button>
          <Button size="icon" variant="ghost" aria-label="알림">
            <BellIcon aria-hidden="true" />
          </Button>
        </div>
        <p className={CAPTION}>loading(aria-disabled·aria-busy, 포커스 유지) · disabled · asChild 링크 · 아이콘 전용(aria-label)</p>
      </div>
    </div>
  );
}

export function ChipSamples() {
  return (
    <div className="flex flex-col gap-4">
      <div className={PANEL}>
        <p className="text-body">정적 칩 — 장르·역할 표시. 포커스되지 않아요.</p>
        <div className={ROW}>
          {CHIP_TONES.map(({ tone, label }) => (
            <Chip key={tone} tone={tone}>
              {label}
            </Chip>
          ))}
        </div>
        <div className={ROW}>
          {CHIP_TONES.map(({ tone, label }) => (
            <Chip key={tone} tone={tone} size="sm">
              {label}
            </Chip>
          ))}
        </div>
        <p className={CAPTION}>tone: neutral · cyan · pink · amber / size: md · sm</p>
      </div>

      <div className={PANEL}>
        <p className="text-body">
          선택형 칩 — 필터용. 선택하면 체크 표시가 생기고 테두리가 진해져요. Tab으로 옮기고 Space·Enter로 고릅니다.
        </p>
        <div className={ROW}>
          <ToggleChip defaultPressed>러프</ToggleChip>
          <ToggleChip tone="cyan">완성</ToggleChip>
          <ToggleChip tone="pink" defaultPressed>
            확인 필요
          </ToggleChip>
          <ToggleChip tone="amber" disabled>
            마감 지남
          </ToggleChip>
        </div>
        <div className={ROW}>
          <ToggleChip size="sm" defaultPressed>
            러프
          </ToggleChip>
          <ToggleChip size="sm" tone="cyan">
            완성
          </ToggleChip>
          <ToggleChip size="sm" tone="amber" disabled defaultPressed>
            선택됨·비활성
          </ToggleChip>
        </div>
        <p className={CAPTION}>선택(aria-pressed=true) · 미선택 · 비활성 / size: md · sm</p>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import type { ComponentType } from "react";
import { assertDevOnly } from "../../dev-only";
import { ButtonSamples, ChipSamples } from "./_sections/ActionsSection";
import { CardSamples } from "./_sections/CardSection";
import { CutMotifSamples } from "./_sections/CutMotifSection";
import { FormSamples } from "./_sections/FormSection";
import { GallerySection } from "./_sections/GallerySection";
import { StateSamples } from "./_sections/StatesSection";
import { ThemeSamples } from "./_sections/ThemeSection";
import {
  ColorSwatches,
  CutStatusSwatches,
  MotionTokens,
  RadiusSwatches,
  ShadowSwatches,
  TypeScale,
} from "./_sections/TokenSwatches";

/**
 * 정적 `metadata`로 두면 production 404 응답의 RSC 데이터에도 이 제목이 실린다(기능 3 build 확인).
 * 메타데이터도 페이지와 같은 가드를 거치게 한다.
 */
export function generateMetadata(): Metadata {
  assertDevOnly();
  return {
    title: "kit 모음 (개발)",
    robots: { index: false },
  };
}

type KitSection = {
  id: string;
  title: string;
  description?: string;
  Content: ComponentType;
};

/**
 * 목차와 본문이 함께 읽는 섹션 목록. 기능 5~8은 `_sections/`에 파일을 추가하고 여기에 한 줄씩 넣는다.
 */
const SECTIONS: readonly KitSection[] = [
  {
    id: "color",
    title: "기본 색",
    description: "DESIGN 1-1. 강조색 위에는 글자를 올리지 않아요. 색 칩 옆에 이름을 둡니다.",
    Content: ColorSwatches,
  },
  {
    id: "cut-status",
    title: "컷 상태",
    description: "DESIGN 1-2. 색만으로 구분하지 않도록 언제나 라벨과 함께 보여줍니다.",
    Content: CutStatusSwatches,
  },
  {
    id: "typography",
    title: "타이포그래피",
    description: "DESIGN 2절. Pretendard, 한글은 어절 단위로 줄바꿈합니다.",
    Content: TypeScale,
  },
  {
    id: "radius",
    title: "반경",
    description: "DESIGN 3절. kit은 sm·md·lg·pill 네 가지만 씁니다.",
    Content: RadiusSwatches,
  },
  {
    id: "shadow",
    title: "그림자",
    description: "DESIGN 3절.",
    Content: ShadowSwatches,
  },
  {
    id: "motion",
    title: "모션",
    description: "DESIGN 4절. 값만 적어 둡니다. 동작 줄이기 설정에서는 1ms로 줄어요.",
    Content: MotionTokens,
  },
  {
    id: "button",
    title: "버튼",
    description:
      "kit Button. 5가지 변형 × 4가지 크기와 상태. 포커스 표시는 2px 띄운 불투명 윤곽선이에요(Tab으로 확인).",
    Content: ButtonSamples,
  },
  {
    id: "chip",
    title: "칩",
    description: "kit Chip(정적)과 ToggleChip(선택형). 색 점은 꾸밈이고 의미는 라벨로 전합니다.",
    Content: ChipSamples,
  },
  {
    id: "card",
    title: "카드",
    description: "kit Card. 3가지 변형과 눌리는 카드(interactive).",
    Content: CardSamples,
  },
  {
    id: "cut-motif",
    title: "컷 모티프",
    description:
      "kit StatusBadge·CutTag·CutTimeline. 상태는 언제나 라벨로 전하고, 타임라인 칩 위에는 글자를 올리지 않아요.",
    Content: CutMotifSamples,
  },
  {
    id: "states",
    title: "상태",
    description:
      "kit DdayBadge·EmptyState·LoadingState. 마감은 점 색과 글자로, 빈 화면은 컷 칩 모티프로, 기다림은 문구로 알려요.",
    Content: StateSamples,
  },
  {
    id: "theme",
    title: "테마",
    description: "kit ThemeToggle. 다크가 기본이고, 라이트를 고르면 이 브라우저에 기억해요.",
    Content: ThemeSamples,
  },
  {
    id: "form",
    title: "폼",
    description:
      "kit TextField·FormAlert·StatusRegion과 제출 중 버튼. 입력 글자는 16px, 오류는 입력 아래 글자와 aria-invalid로 알려요.",
    Content: FormSamples,
  },
];

/** 개발 전용 kit 모음. production 빌드에서는 404다. */
export default function KitGalleryPage() {
  assertDevOnly();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <p className="text-tag text-muted-foreground">DEV ONLY</p>
        <h1 className="text-display">kit 모음</h1>
        <p className="text-body text-muted-foreground">
          디자인 토큰과 kit 컴포넌트를 한곳에서 확인하는 개발 전용 화면이에요. 배포 빌드에서는
          열리지 않습니다.
        </p>
      </header>

      <nav aria-label="목차">
        <ol className="flex flex-wrap gap-2">
          {SECTIONS.map((section, index) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-body text-foreground underline underline-offset-4"
              >
                <span className="text-tag text-muted-foreground tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {SECTIONS.map(({ id, title, description, Content }) => (
        <GallerySection key={id} id={id} title={title} description={description}>
          <Content />
        </GallerySection>
      ))}
    </main>
  );
}

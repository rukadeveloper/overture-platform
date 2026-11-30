import type { ReactNode } from "react";

export type GallerySectionProps = {
  /** 목차 앵커. 소문자·숫자·하이픈 (예: "color", "cut-status", "button") */
  id: string;
  /** h2 제목 */
  title: string;
  description?: string;
  children: ReactNode;
};

/** kit 모음 화면의 섹션 틀. 목차 링크가 `#id`로 이 섹션을 가리킨다. */
export function GallerySection({
  id,
  title,
  description,
  children,
}: GallerySectionProps) {
  const titleId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="flex scroll-mt-6 flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-title">
          {title}
        </h2>
        {description ? (
          <p className="text-body text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

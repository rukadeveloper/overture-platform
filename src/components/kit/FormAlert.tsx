import { CircleAlertIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type FormAlertProps = { title: string; description?: string; className?: string };

/**
 * 폼 단위 오류(필드에 속하지 않는 오류 — 네트워크 끊김, 서버 오류 등). `role="alert"`라 나타나면 바로 읽힌다.
 * - 제목 `text-destructive`, 설명 기본 글자색. 배경은 투명(놓인 표면 색 위에서 DESIGN 1-3 대비 쌍 유지:
 *   destructive × background·surface). 모달(surface-raised) 안에 두지 않는다(다크 4.05:1 미달).
 * - 아이콘은 꾸밈(aria-hidden). 의미는 글자로 전한다.
 */
export function FormAlert({ title, description, className }: FormAlertProps) {
  return (
    <div
      role="alert"
      className={cn("flex w-full min-w-0 gap-3 rounded-md border border-destructive bg-transparent p-4", className)}
    >
      <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-semibold text-destructive">{title}</p>
        {description ? <p className="text-body text-foreground">{description}</p> : null}
      </div>
    </div>
  );
}

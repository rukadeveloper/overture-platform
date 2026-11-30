import { notFound } from "next/navigation";

/**
 * 개발 전용 화면 가드. production 빌드에서는 404를 돌려준다.
 * `(dev)` 그룹에는 layout이 없으므로 페이지마다 첫 줄에서 호출한다.
 */
export function assertDevOnly(): void {
  if (process.env.NODE_ENV === "production") notFound();
}

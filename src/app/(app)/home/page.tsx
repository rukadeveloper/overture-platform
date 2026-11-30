import Link from "next/link";
import { Button } from "@/components/kit/Button";
import { EmptyState } from "@/components/kit/EmptyState";

/** 앱 홈. P1은 셸 확인용 빈 상태만 보여준다(참가 중인 합작 목록은 P9 `/me/collabs`와 함께). 인증 가드는 P2. */
export default function AppHomePage() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <h1 className="text-title">내 합작</h1>
      <EmptyState
        title="아직 참가 중인 합작이 없어요"
        description="마음에 드는 모집에 참가하거나 직접 합작을 열어 보세요."
        action={
          <Button asChild>
            <Link href="/collabs/new">합작 개설하기</Link>
          </Button>
        }
      />
    </div>
  );
}

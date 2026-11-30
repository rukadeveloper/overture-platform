import Link from "next/link";
import { Button } from "@/components/kit/Button";
import { CutTimeline, DEMO_CUT_SEGMENTS } from "@/components/kit/CutTimeline";

/** 공개 홈(소개). 본문 `<main>`은 (public) 레이아웃이 그린다. */
export default function HomePage() {
  return (
    <section className="flex max-w-2xl min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-display">오버추어</h1>
        <p className="text-body text-muted-foreground">함께 만드는 합작을 모집하고 진행하는 곳</p>
      </div>
      <CutTimeline segments={DEMO_CUT_SEGMENTS} size="lg" playhead={0.4} />
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/explore">모집 둘러보기</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/collabs/new">합작 개설하기</Link>
        </Button>
      </div>
    </section>
  );
}

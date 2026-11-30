/** kit 견본 — Card. 서버 컴포넌트다. */
import { Button } from "@/components/kit/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  type CardVariant,
} from "@/components/kit/Card";
import { Chip } from "@/components/kit/Chip";

const CARD_VARIANTS: ReadonlyArray<{ variant: CardVariant; title: string; usage: string }> = [
  { variant: "surface", title: "봄맞이 합작", usage: "기본 패널" },
  { variant: "raised", title: "규칙 카드", usage: "떠 있는 패널. 라이트에서만 그림자" },
  { variant: "outline", title: "크레딧 미리보기", usage: "배경 없이 테두리만" },
];

const CAPTION = "font-mono text-caption text-muted-foreground";

export function CardSamples() {
  return (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {CARD_VARIANTS.map(({ variant, title, usage }) => (
          <li key={variant} className="flex min-w-0 flex-col gap-2">
            <Card variant={variant} className="h-full">
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{usage}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Chip tone="cyan" size="sm">
                  합작소
                </Chip>
                <Chip size="sm">참가 12명</Chip>
              </CardContent>
            </Card>
            <code className={CAPTION}>variant=&quot;{variant}&quot;</code>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <Card interactive>
            <CardHeader>
              <CardTitle>
                {/* 제목 링크가 카드 전체를 덮는다(카드는 relative). 포커스 윤곽선은 카드 둘레에 그린다 */}
                <a href="#card" className="outline-none after:absolute after:inset-0">
                  겨울 PV 합작 · 구간 모집 중
                </a>
              </CardTitle>
              <CardDescription>마감 사흘 전 · 남은 구간 2곳</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Chip tone="amber" size="sm">
                페스타
              </Chip>
            </CardContent>
          </Card>
          <code className={CAPTION}>interactive · 호버 배경 · 안쪽 링크 포커스 시 카드 윤곽선</code>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <Card>
            <CardHeader>
              <CardTitle>러프 제출</CardTitle>
              <CardDescription>CUT 03 · 0:12–0:18</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-body">파일을 올리면 주최에게 알림이 가요.</p>
            </CardContent>
            <CardFooter className="flex flex-wrap gap-2">
              <Button size="sm">올리기</Button>
              <Button size="sm" variant="ghost">
                나중에
              </Button>
            </CardFooter>
          </Card>
          <code className={CAPTION}>CardHeader · CardContent · CardFooter</code>
        </div>
      </div>
    </div>
  );
}

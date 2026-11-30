import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/app/Providers";
import { ThemeSync } from "@/components/kit/ThemeSync";
import { themeInitScript } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { pretendard } from "@/styles/fonts";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "오버추어",
  description: "함께 만드는 합작을 모집하고 진행하는 곳",
};

export type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="ko"
      className={cn("dark h-full antialiased", pretendard.variable)}
      // 기능 8 테마 인라인 스크립트용: 라이트 저장 시 <head> 스크립트가 hydration 전에 `dark`를 지운다.
      // 이 요소의 속성 불일치만 React가 DOM 값을 받아들이게 한다(자식에는 적용되지 않음).
      suppressHydrationWarning
    >
      <head>
        {/* dangerouslySetInnerHTML 유일 사용처. 내용은 사용자 입력이 섞이지 않은 상수(@/lib/theme). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

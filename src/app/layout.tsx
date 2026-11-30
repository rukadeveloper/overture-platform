import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/app/Providers";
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
    <html lang="ko" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

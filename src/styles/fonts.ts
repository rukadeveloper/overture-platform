import localFont from "next/font/local";

/*
 * Pretendard 가변 폰트 (DESIGN 2절). 빌드 때 네트워크를 쓰지 않도록 저장소에 파일을 둔다.
 *
 * - 출처: npm 패키지 pretendard@1.3.9 (npm pack으로 받음, 의존성 아님)
 *   패키지 안 경로 dist/web/variable/woff2/PretendardVariable.woff2 (배포본 그대로)
 * - npm integrity: sha512-PaQAADyLY5v4kYFwkpSJHbSSYIkiriY/1xXw75TKoZ9UQQqeU+tvP05yTdZAWibiIYoo8ZKtRv8PM7w0IaywSw==
 * - SHA-256: 9599f12fd42fc0bce1cd50b47a0c022e108d7aa64dd0d1bb0ed44f3282d900b4
 * - 크기: 2,057,688 bytes. 패키지에 가변 서브셋판이 없어 전체판을 쓴다(P1 기능 2, 리더 결정 A안).
 * - 굵기 범위: 45~920 (패키지 dist/web/variable/pretendardvariable.css의 font-weight)
 * - 라이선스: SIL OFL 1.1, Reserved Font Name "Pretendard" — ./fonts/pretendard/LICENSE.txt
 *   (패키지 dist/LICENSE.txt 그대로). 폰트를 자르거나 변환하지 않는다.
 *
 * globals.css @theme inline의 --font-sans·--font-heading이 --font-pretendard를 가리킨다.
 */
export const pretendard = localFont({
  src: "./fonts/pretendard/PretendardVariable.woff2",
  weight: "45 920",
  style: "normal",
  display: "swap",
  variable: "--font-pretendard",
  fallback: ["Malgun Gothic", "system-ui", "sans-serif"],
  // preload 기본 true, adjustFontFallback 기본 "Arial" 유지
});

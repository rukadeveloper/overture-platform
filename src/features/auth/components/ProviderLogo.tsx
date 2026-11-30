import type { SVGProps } from "react";
import type { AuthProvider } from "@/features/auth/schemas/auth";
import { cn } from "@/lib/utils";

export type ProviderLogoProps = { provider: AuthProvider; className?: string };

/*
 * 소셜 로그인 버튼 로고(결정 4 A안 — 각 제공자 공식 자산, DESIGN 1-4). 훅 없음. 꾸밈이라 aria-hidden.
 * 색은 fill="currentColor"(버튼 글자색을 따름) 또는 var(--brand-…) 토큰만 — 16진수·이름 색을 쓰지 않는다(색 검사).
 * path 값은 공식 파일에서 스크립트로 옮겼다(손 전사 없음). 확인 2026-12-01.
 * - Google: https://developers.google.com/identity/branding-guidelines 의 signin-assets.zip
 *   "Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Square" — 버튼 테두리·배경은 버튼이 그리고 G 부분만 옮김.
 *   색(conic-gradient·타원)은 같은 값의 --brand-google-g-* 토큰으로 바꿨다. 가이드: G의 크기·색 변경 금지, 단색 G 금지.
 * - Discord: https://discord.com/branding 의 Symbol ZIP "Discord_Symbol_White/Discord-Symbol-White.svg"(흰색 → currentColor).
 * - 카카오: 디자인 가이드 https://developers.kakao.com/docs/ko/kakaologin/design-guide (심볼 #000000, 형태·비율·색 변경 금지)
 *   심볼 path는 리소스 페이지 미리보기 https://developers.kakao.com/tool/images/resource/preview/login-complete-ko.svg 의
 *   첫 path(말풍선). 미리보기의 색(#191919)이 아니라 본문 값(#000000 = --brand-kakao-fg)을 쓴다.
 * - X: TODO(결정 대기) — X 브랜드 가이드 미확인(about.x.com 403, brand.x.com·developer.x.com 402, 2026-12-01).
 *   사용자가 공식 자산을 주면 로고를 넣는다. 그때까지 로고 없음(null) — 버튼은 글자만.
 */

const ID = "overture-google-g";

function GoogleG(props: SVGProps<SVGSVGElement>) {
  // 공식 SVG는 40×40 버튼 안 (10,10)~(30,30)에 G가 있다. viewBox로 G 영역만 쓴다.
  return (
    <svg viewBox="10 10 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <mask id={`${ID}-mask`} style={{ maskType: "alpha" }} maskUnits="userSpaceOnUse" x="10" y="10" width="20" height="20">
        <path d="M29.3987 18.1814H19.9849V22.0445H25.3598C25.1286 23.294 24.4294 24.3596 23.3676 25.0712C22.4746 25.6716 21.3266 26.0211 19.9849 26.0211C17.3864 26.0211 15.1823 24.2666 14.3947 21.9004C14.1952 21.2989 14.0853 20.6599 14.0853 19.9983C14.0853 19.3367 14.1952 18.6966 14.3947 18.0962C15.1823 15.7311 17.3864 13.9755 19.9849 13.9755C21.4524 13.9755 22.767 14.4816 23.8039 15.4713L26.6653 12.6057C24.936 10.9908 22.6786 10 19.9849 10C16.0832 10 12.705 12.2414 11.0618 15.5076C10.383 16.8592 10 18.3834 10 19.9994C10 21.6155 10.383 23.1396 11.0618 24.4913C12.705 27.7597 16.0832 30 19.9849 30C22.6797 30 24.9485 29.1137 26.6018 27.5861C28.4887 25.8452 29.5732 23.2702 29.5732 20.2275C29.5732 19.5182 29.5131 18.835 29.3987 18.1825V18.1814Z" fill="currentColor" />
      </mask>
      <g mask={`url(#${ID}-mask)`}>
        <g filter={`url(#${ID}-f0)`}>
          <g clipPath={`url(#${ID}-clip)`}>
            <g transform="matrix(0.00804129 -0.00805186 0.00804128 0.00805186 19.6819 19.7927)">
              <foreignObject x="-2105.64" y="-2105.64" width="4211.29" height="4211.29">
                <div
                  style={{
                    background: "conic-gradient(from 90deg,var(--brand-google-g-red) 0deg,var(--brand-google-g-red) 4.14555deg,var(--brand-google-g-blue) 39.154deg,var(--brand-google-g-blue) 72.0044deg,var(--brand-google-g-teal) 96.7463deg,var(--brand-google-g-green) 120.897deg,var(--brand-google-g-green) 154.722deg,var(--brand-google-g-lime) 179.136deg,var(--brand-google-g-yellow) 203.588deg,var(--brand-google-g-yellow-2) 226.915deg,var(--brand-google-g-yellow) 251.688deg,var(--brand-google-g-orange) 273.129deg,var(--brand-google-g-red-2) 289.305deg,var(--brand-google-g-red) 359.593deg,var(--brand-google-g-red) 360deg)",
                    height: "100%",
                    width: "100%",
                  }}
                />
              </foreignObject>
            </g>
          </g>
        </g>
        <g filter={`url(#${ID}-f1)`}>
          <ellipse cx="20.0496" cy="20.2413" rx="5.39634" ry="2.83537" transform="rotate(24.4473 20.0496 20.2413)" fill="var(--brand-google-g-blue)" />
        </g>
        <g filter={`url(#${ID}-f2)`}>
          <ellipse cx="33.3538" cy="18.2155" rx="7.43918" ry="3.09357" fill="var(--brand-google-g-blue)" />
        </g>
        <g filter={`url(#${ID}-f3)`}>
          <ellipse cx="25.2744" cy="16.2195" rx="7.40854" ry="2.37805" fill="var(--brand-google-g-red)" />
        </g>
        <g filter={`url(#${ID}-f4)`}>
          <ellipse cx="29.5427" cy="12.9268" rx="7.40854" ry="2.37805" fill="var(--brand-google-g-pink)" />
        </g>
        <g filter={`url(#${ID}-f5)`}>
          <ellipse cx="24.4817" cy="19.878" rx="8.5061" ry="3.10976" fill="var(--brand-google-g-blue)" />
        </g>
        <g filter={`url(#${ID}-f6)`}>
          <ellipse cx="25.1842" cy="14.0197" rx="4.53882" ry="2.37805" transform="rotate(-28.6599 25.1842 14.0197)" fill="var(--brand-google-g-red)" />
        </g>
      </g>
      <defs>
      <filter id={`${ID}-f0`} x="5.25922" y="4.90668" width="29.7381" height="29.772" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f1`} x="12.9977" y="14.828" width="14.1038" height="10.8265" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f2`} x="23.9146" y="13.1219" width="18.8784" height="10.1871" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f3`} x="15.8659" y="11.8415" width="18.8171" height="8.7561" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f4`} x="20.1341" y="8.54878" width="18.8171" height="8.7561" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f5`} x="13.9756" y="14.7683" width="21.0122" height="10.2195" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
      <filter id={`${ID}-f6`} x="19.0404" y="9.00419" width="12.2878" height="10.0309" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur stdDeviation="1" result="blur" />
      </filter>
        <clipPath id={`${ID}-clip`}>
          <path d="M7.25922 19.7927C7.25922 12.6759 13.0209 6.90668 20.1283 6.90668C27.2357 6.90668 32.9973 12.6759 32.9973 19.7927C32.9973 26.9094 27.2357 32.6786 20.1283 32.6786C13.0209 32.6786 7.25921 26.9094 7.25922 19.7927Z" />
        </clipPath>
      </defs>
    </svg>
  );
}

const DISCORD_PATH =
  "M81.15,0c-1.2376,2.1973-2.3489,4.4704-3.3591,6.794-9.5975-1.4396-19.3718-1.4396-28.9945,0-.985-2.3236-2.1216-4.5967-3.3591-6.794-9.0166,1.5407-17.8059,4.2431-26.1405,8.0568C2.779,32.5304-1.6914,56.3725.5312,79.8863c9.6732,7.1476,20.5083,12.603,32.0505,16.0884,2.6014-3.4854,4.8998-7.1981,6.8698-11.0623-3.738-1.3891-7.3497-3.1318-10.8098-5.1523.9092-.6567,1.7932-1.3386,2.6519-1.9953,20.281,9.547,43.7696,9.547,64.0758,0,.8587.7072,1.7427,1.3891,2.6519,1.9953-3.4601,2.0457-7.0718,3.7632-10.835,5.1776,1.97,3.8642,4.2683,7.5769,6.8698,11.0623,11.5419-3.4854,22.3769-8.9156,32.0509-16.0631,2.626-27.2771-4.496-50.9172-18.817-71.8548C98.9811,4.2684,90.1918,1.5659,81.1752.0505l-.0252-.0505ZM42.2802,65.4144c-6.2383,0-11.4159-5.6575-11.4159-12.6535s4.9755-12.6788,11.3907-12.6788,11.5169,5.708,11.4159,12.6788c-.101,6.9708-5.026,12.6535-11.3907,12.6535ZM84.3576,65.4144c-6.2637,0-11.3907-5.6575-11.3907-12.6535s4.9755-12.6788,11.3907-12.6788,11.4917,5.708,11.3906,12.6788c-.101,6.9708-5.026,12.6535-11.3906,12.6535Z";

const KAKAO_SYMBOL_PATH =
  "M68.001 16.5225C64.4222 16.5225 61.5225 19.0037 61.5225 22.0641C61.5225 24.0312 62.7219 25.7596 64.5292 26.7423L63.9181 29.2113C63.8954 29.285 63.9132 29.364 63.9619 29.4184C63.9975 29.457 64.0461 29.478 64.0931 29.478C64.1337 29.478 64.1742 29.464 64.2082 29.4341L66.834 27.5144C67.2117 27.5723 67.6007 27.6039 67.9994 27.6039C71.5767 27.6039 74.478 25.1226 74.478 22.0623C74.478 19.002 71.5783 16.5225 68.001 16.5225Z";

/** 제공자 로고. X는 공식 자산 확인 전이라 null(버튼은 글자만 — TODO 결정 대기) */
export function ProviderLogo({ provider, className }: ProviderLogoProps) {
  const shared = { "aria-hidden": true, focusable: false, "data-provider-logo": provider } as const;
  switch (provider) {
    case "google":
      return <GoogleG {...shared} className={cn("size-5 shrink-0", className)} />;
    case "discord":
      return (
        // 공식 비율(126.644:96)대로 24×18. shadcn Button의 `[&_svg:not([class*='size-'])]:size-4`가 정사각 16px로 덮지 않게
        // 클래스 이름에 size-가 들어간 `size-auto`를 두고 실제 크기는 h·w로 준다.
        <svg {...shared} viewBox="0 0 126.644 96" fill="currentColor" className={cn("size-auto h-[18px] w-6 shrink-0", className)}>
          <path d={DISCORD_PATH} />
        </svg>
      );
    case "kakao":
      return (
        <svg {...shared} viewBox="61.5 16.5 13 13" fill="currentColor" className={cn("size-[18px] shrink-0", className)}>
          <path d={KAKAO_SYMBOL_PATH} />
        </svg>
      );
    case "x":
      // TODO(결정 대기): X 공식 로고 — 위 주석 참고
      return null;
  }
}

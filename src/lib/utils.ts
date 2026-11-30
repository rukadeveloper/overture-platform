import { createCn } from "cn/config";

/**
 * DESIGN 토큰을 아는 클래스 병합기. 새 토큰 이름을 추가하면 여기에도 등록한다.
 *
 * - text: 글자 크기 토큰. 등록하지 않으면 `text-display`가 글자색으로 분류되어
 *   `text-foreground`와 충돌한다.
 * - radius·shadow: 기본 설정은 sm·md·lg 같은 크기 이름만 알아서 `pill`·`card`·`glow`를 등록한다.
 * - 색상(`bg-cut-*`, `bg-surface` 등)은 기본 설정의 color 규칙이 어떤 이름이든 받으므로 등록하지 않는다.
 */
export const cn = createCn({
  extend: {
    theme: {
      text: ["display", "title", "heading", "body", "field", "caption", "tag"],
      radius: ["pill"],
      shadow: ["card", "glow"],
    },
  },
});

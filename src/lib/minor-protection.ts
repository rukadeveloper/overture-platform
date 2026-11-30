/*
 * 미성년 보호 판단(FR-30). 다른 사용자의 연락처·외부 링크·1:1 메시지는 렌더링 전에 이 함수들을 거친다
 * (fe-conventions 7절). 판단 근거는 서버가 계산한 `protection.isMinor`뿐이다 — FE는 나이를 계산하지 않는다.
 * 여러 도메인이 쓰므로 lib에 둔다. `@/features/*`를 import하지 않고 타입은 구조로만 받는다.
 */

/** 보호 판단 대상: 세션 사용자, 또는 이후 단계의 참가자·프로필 응답 */
export type ProtectionSubject =
  | { protection: { isMinor: boolean } }
  | null
  | undefined;

/** 성인으로 확인된 대상만 true. 모르면(null·undefined) 보호한다 */
function isConfirmedAdult(subject: ProtectionSubject): boolean {
  return subject != null && subject.protection.isMinor === false;
}

/** 연락처를 보여도 되는가. 대상을 모르거나(null·undefined) 미성년이면 false */
export function canExposeContact(subject: ProtectionSubject): boolean {
  return isConfirmedAdult(subject);
}

/** 외부 링크 목록. 미성년이거나 모르면 빈 배열 */
export function exposableLinks<T>(
  subject: ProtectionSubject,
  links: readonly T[],
): readonly T[] {
  return isConfirmedAdult(subject) ? links : [];
}

/** 합작 밖 1:1 메시지를 받을 수 있는가(FR-30). 기능은 아직 없고 규칙만 고정 */
export function canReceiveDirectMessage(subject: ProtectionSubject): boolean {
  return isConfirmedAdult(subject);
}

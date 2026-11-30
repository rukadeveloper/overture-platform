/*
 * 로그인 후 돌아갈 경로(next). 오픈 리다이렉트·스크립트 URL을 막기 위해 같은 출처 상대 경로만 통과시킨다.
 * router.push·replace에 검증하지 않은 URL을 넘기면 `javascript:` XSS가 된다(Next use-router.md 54줄).
 */

export const NEXT_PATH_STORAGE_KEY = "overture-auth-next";
export const NEXT_PATH_MAX_LENGTH = 512;

/** 출처 비교용 가상 기준. `.invalid`는 실제로 해석되지 않는 예약 도메인이다 */
const BASE = "https://overture.invalid";

/** 제어 문자(C0·DEL·C1), 모든 공백(탭·개행 포함), 역슬래시 */
const UNSAFE_CHARS = /[\u0000-\u001F\u007F-\u009F\s\\]/u;

/** 인증 화면으로 되돌아가는 고리 방지 — 이 경로 아래로는 보내지 않는다 */
const AUTH_ROUTE_PREFIXES = ["/login", "/auth", "/onboarding"] as const;

/** 경로 문자열 자체의 모양 검사(원문과 디코드한 경로 모두에 쓴다) */
function hasSafeShape(path: string): boolean {
  if (!path.startsWith("/")) return false;
  // "//host"·"/\host"는 브라우저가 프로토콜 상대 URL(다른 출처)로 해석한다.
  if (path.startsWith("//") || path.startsWith("/\\")) return false;
  return !UNSAFE_CHARS.test(path);
}

function decodeOrNull(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null; // 잘못된 % 인코딩
  }
}

function isAuthRoute(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return AUTH_ROUTE_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`),
  );
}

/**
 * 같은 출처 상대 경로만 통과. 반환은 정규화된 pathname+search+hash.
 * 거부: 문자열 아님, 512자 초과, "/"로 시작하지 않음, "//"·"/\" 시작, 제어 문자·공백·역슬래시 포함,
 *       경로(pathname)를 디코드했을 때 위 규칙에 걸림(`/%2F%2Fevil`, `/%5Cevil` 등), 잘못된 % 인코딩,
 *       new URL(raw, 기준)의 origin이 다름, 정규화 후 /login · /auth · /onboarding 아래(`/home/../login` 포함)
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (raw.length === 0 || raw.length > NEXT_PATH_MAX_LENGTH) return null;
  if (!hasSafeShape(raw)) return null;

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;

  const decodedPath = decodeOrNull(url.pathname);
  if (decodedPath === null || !hasSafeShape(decodedPath)) return null;
  if (isAuthRoute(url.pathname) || isAuthRoute(decodedPath)) return null;

  return `${url.pathname}${url.search}${url.hash}`;
}

/** sessionStorage 접근 자체가 보안 정책으로 막힐 수 있다(theme.ts safeLocalStorage와 같은 방식) */
function safeSessionStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * safeNextPath를 통과하면 저장한다. 통과하지 못하면 예전 값을 지운다
 * (새 로그인 시도에 지난 시도의 경로가 쓰이지 않게). 저장소 오류는 무시한다.
 */
export function rememberNextPath(raw: unknown): void {
  const storage = safeSessionStorage();
  if (!storage) return;
  const path = safeNextPath(raw);
  try {
    if (path === null) storage.removeItem(NEXT_PATH_STORAGE_KEY);
    else storage.setItem(NEXT_PATH_STORAGE_KEY, path);
  } catch {
    // 용량 초과·접근 거부 — 돌아갈 경로 없이 진행한다(기본 /home).
  }
}

/** 저장된 경로를 읽고 지운다. 저장소 값은 다른 코드가 바꿀 수 있으므로 읽은 값도 다시 검사한다 */
export function consumeNextPath(): string | null {
  const storage = safeSessionStorage();
  if (!storage) return null;
  try {
    const value = storage.getItem(NEXT_PATH_STORAGE_KEY);
    storage.removeItem(NEXT_PATH_STORAGE_KEY);
    return safeNextPath(value);
  } catch {
    return null;
  }
}

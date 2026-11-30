import { z } from "zod";
import {
  authProviderSchema,
  nicknameSchema,
  onboardingStatusSchema,
  type AuthProvider,
} from "@/features/auth/schemas/auth";
import { judgeBirthYear } from "@/mocks/auth/age-policy";

/*
 * 목 계정·세션 저장소(백엔드 대역). 제품 코드는 import하지 않는다 — 핸들러(src/mocks/auth/handlers.ts)와
 * 테스트만 쓴다. 개발 패널(기능 7)도 HTTP(`/__mock/auth/scenario`)로만 바꾼다.
 * 저장: 브라우저(jsdom 포함)는 sessionStorage "overture-mock-auth"(전체 페이지 이동에도 같은 탭에서 유지),
 * sessionStorage가 없으면(Node) 메모리.
 */

export const MOCK_AUTH_STORAGE_KEY = "overture-mock-auth";

/** 목 계정. 실제 백엔드와 달리 출생연도를 보관한다(판정은 요청마다 다시 한다 — 나이는 바뀐다) */
export const mockAccountSchema = z.strictObject({
  id: z.string().min(1),
  provider: authProviderSchema,
  nickname: z.string().min(1).nullable(),
  onboarding: onboardingStatusSchema,
  birthYear: z.number().int().nullable(),
});
export type MockAccount = z.infer<typeof mockAccountSchema>;

/** 저장 형식. 계정은 제공자마다 하나(목 단순화) */
export const mockAuthStateSchema = z.strictObject({
  accounts: z.array(mockAccountSchema),
  sessionAccountId: z.string().nullable(),
});
type MockAuthState = z.infer<typeof mockAuthStateSchema>;

export const MOCK_SCENARIOS = ["anonymous", "new", "needs_nickname", "adult", "minor"] as const;
export const mockScenarioSchema = z.enum(MOCK_SCENARIOS);
export type MockScenario = z.infer<typeof mockScenarioSchema>;

/** 시나리오가 쓰는 닉네임(NICKNAME_TAKEN 확인용 예약값과 다르다) */
export const SCENARIO_NICKNAME = "새벽컷";
export const DEFAULT_SCENARIO_PROVIDER: AuthProvider = "discord";

const emptyState = (): MockAuthState => ({ accounts: [], sessionAccountId: null });

let memoryState: MockAuthState = emptyState();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function load(): MockAuthState {
  const store = storage();
  if (!store) return memoryState;
  try {
    const raw = store.getItem(MOCK_AUTH_STORAGE_KEY);
    if (raw === null) return emptyState();
    const parsed = mockAuthStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : emptyState(); // 형식이 바뀐 옛 값은 버린다
  } catch {
    return emptyState();
  }
}

function save(state: MockAuthState): void {
  const store = storage();
  if (!store) {
    memoryState = state;
    return;
  }
  try {
    store.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    memoryState = state; // 저장소가 막혀도 이번 탭 실행 동안은 동작하게
  }
}

const accountIdFor = (provider: AuthProvider) => `usr_mock_${provider}`;

function freshAccount(provider: AuthProvider): MockAccount {
  return {
    id: accountIdFor(provider),
    provider,
    nickname: null,
    onboarding: "needs_birth_year",
    birthYear: null,
  };
}

/** 현재 세션의 계정. 세션이 없거나 계정이 지워졌으면 null */
export function getSessionAccount(): MockAccount | null {
  const state = load();
  if (state.sessionAccountId === null) return null;
  return state.accounts.find((a) => a.id === state.sessionAccountId) ?? null;
}

/** 같은 제공자 계정이 있으면 재사용, 없으면 needs_birth_year로 만든다. 세션을 그 계정으로 연다 */
export function signIn(provider: AuthProvider): MockAccount {
  const state = load();
  let account = state.accounts.find((a) => a.provider === provider);
  if (!account) {
    account = freshAccount(provider);
    state.accounts.push(account);
  }
  save({ ...state, sessionAccountId: account.id });
  return account;
}

/** 세션만 닫는다(계정은 남는다) */
export function signOut(): void {
  save({ ...load(), sessionAccountId: null });
}

/** 세션 계정을 고친다. id·provider는 바꿀 수 없다. 세션이 없으면 Error */
export function updateAccount(
  patch: Partial<Pick<MockAccount, "nickname" | "onboarding" | "birthYear">>,
): MockAccount {
  const state = load();
  const index = state.accounts.findIndex((a) => a.id === state.sessionAccountId);
  if (index < 0) throw new Error("updateAccount: 세션 계정이 없습니다");
  const next = mockAccountSchema.parse({ ...state.accounts[index], ...patch });
  state.accounts[index] = next;
  save(state);
  return next;
}

/** 결정 3 B안: 만 14세 미만 판정 시 계정(소셜 식별자 포함)과 세션을 모두 폐기한다. 아무것도 남기지 않는다 */
export function deleteSessionAccount(): void {
  const state = load();
  save({
    accounts: state.accounts.filter((a) => a.id !== state.sessionAccountId),
    sessionAccountId: null,
  });
}

/**
 * 개발 패널·테스트용 상태 전환. 출생연도는 기준일(today)에서 거꾸로 계산해 시간이 지나도 시나리오 뜻이 유지된다
 * (adult: 30년 전, minor: 16년 전 — 판정 표의 성인·미성년 구간 가운데).
 */
export function applyScenario(
  scenario: MockScenario,
  options: { today: string; provider?: AuthProvider },
): void {
  const provider = options.provider ?? DEFAULT_SCENARIO_PROVIDER;
  const year = Number(options.today.slice(0, 4));
  if (scenario === "anonymous") {
    signOut();
    return;
  }
  // 지난 상태를 지우고 새 계정으로 시작한다.
  const state = load();
  state.accounts = state.accounts.filter((a) => a.provider !== provider);
  save(state);
  signIn(provider);
  if (scenario === "new") return;

  const plan: Record<Exclude<MockScenario, "anonymous" | "new">, Partial<MockAccount>> = {
    needs_nickname: { birthYear: year - 30, onboarding: "needs_nickname" },
    adult: { birthYear: year - 30, onboarding: "complete", nickname: SCENARIO_NICKNAME },
    minor: { birthYear: year - 16, onboarding: "complete", nickname: SCENARIO_NICKNAME },
  };
  const patch = plan[scenario];
  // 시나리오가 판정 표와 어긋나지 않는지 확인(규칙이 바뀌면 여기서 드러난다).
  const judgement = judgeBirthYear(patch.birthYear!, options.today);
  const expectMinor = scenario === "minor";
  if (judgement.result !== "ok" || judgement.isMinor !== expectMinor) {
    throw new Error(`applyScenario: ${scenario} 시나리오의 출생연도가 판정 표와 맞지 않습니다`);
  }
  if (patch.nickname) nicknameSchema.parse(patch.nickname);
  updateAccount(patch);
}

/** 테스트마다 초기화(vitest.setup.ts afterEach) */
export function resetMockAuthDb(): void {
  memoryState = emptyState();
  const store = storage();
  try {
    store?.removeItem(MOCK_AUTH_STORAGE_KEY);
  } catch {
    // 저장소가 막혀 있으면 메모리만 비운다
  }
}

/** 목 계정 → 세션 사용자 원형(스키마 파싱은 핸들러가 한다). isMinor는 요청마다 기준일로 다시 계산 */
export function toSessionUser(account: MockAccount, today: string) {
  const judgement =
    account.birthYear === null ? null : judgeBirthYear(account.birthYear, today);
  return {
    id: account.id,
    provider: account.provider,
    nickname: account.nickname,
    onboarding: account.onboarding,
    // 모르면 보호. 저장된 연도가 판정 밖(시계가 거꾸로 감 등)이어도 보호 쪽으로.
    protection: { isMinor: judgement === null || judgement.result !== "ok" || judgement.isMinor },
  };
}

// 오버추어 하네스 Hook 공용 함수
// Hook은 stdin으로 JSON을 받고, 막아야 하면 stderr에 사유를 쓰고 exit 2로 끝낸다.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const PROTECTED_BRANCHES = ["main", "master", "develop"];
export const MERGE_BASE = "develop";

export async function readInput() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  try {
    return JSON.parse(data || "{}");
  } catch {
    return {};
  }
}

export function block(message) {
  process.stderr.write(`[오버추어 하네스] ${message}\n`);
  process.exit(2);
}

export function projectDir(input = {}) {
  return path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
}

export function run(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

export const git = (args, cwd) => run("git", args, cwd);
export const isRepo = (cwd) => git(["rev-parse", "--is-inside-work-tree"], cwd) === "true";
export const currentBranch = (cwd) => git(["branch", "--show-current"], cwd);
export const hasCommits = (cwd) => git(["rev-parse", "--verify", "HEAD"], cwd) !== null;

// 프로젝트 기준 상대 경로 ("/" 구분자). 프로젝트 밖이면 ".."로 시작한다.
export function relPath(dir, p) {
  return path.relative(dir, path.resolve(dir, p)).split(path.sep).join("/");
}
export const isOutside = (rel) => rel.startsWith("..") || path.isAbsolute(rel);

// 기능 코드가 아닌 문서·하네스 설정·저장소 설정·작업 메모(_workspace)는 편집 시 브랜치·단계 규칙에서 제외한다.
// 단, 상태 파일은 스크립트만 쓴다.
export function isHarnessPath(rel) {
  if (rel.startsWith(".claude/state/")) return false;
  return (
    rel === "CLAUDE.md" || rel === ".gitignore" || rel === ".gitattributes" ||
    rel.startsWith("docs/") || rel.startsWith(".claude/") || rel.startsWith(".github/") ||
    rel.startsWith("_workspace/") || /^_workspace_[^/]+\//.test(rel)
  );
}
export const isExempt = isHarnessPath;

// 하네스 정비 브랜치: 단계 승인과 무관하게 만들 수 있지만, 하네스 경로만 커밋할 수 있다.
export const MAINTENANCE_BRANCH = /^(chore\/harness-|docs\/)[a-z0-9][a-z0-9._-]*$/;
export const isMaintenanceBranch = (name) => MAINTENANCE_BRANCH.test(name || "");

// 루트 .gitignore는 .env 파일 무시 규칙(.env, .env.*)을 항상 포함해야 한다. (docs/harness/RULES.md 4절)
export function gitignoreMissingEnvRules(content) {
  const lines = String(content).split(/\r?\n/).map((l) => l.trim());
  const missing = [];
  if (!lines.some((l) => l === ".env" || l === "/.env")) missing.push(".env");
  if (!lines.some((l) => [".env.*", ".env*", "/.env.*", ".env*.local"].includes(l))) missing.push(".env.*");
  return missing;
}

// ---- 단계(Phase) 상태 ----
const stateFile = (dir) => path.join(dir, ".claude", "state", "phase.json");

export function readPhase(dir) {
  try {
    return JSON.parse(fs.readFileSync(stateFile(dir), "utf8"));
  } catch {
    return { current: 0, status: "pending", history: [] };
  }
}

export function writePhase(dir, st) {
  fs.mkdirSync(path.dirname(stateFile(dir)), { recursive: true });
  fs.writeFileSync(stateFile(dir), JSON.stringify(st, null, 2) + "\n", "utf8");
}

export function phaseTitle(dir, n) {
  try {
    const md = fs.readFileSync(path.join(dir, "docs", "architecture", "ARCHITECTURE.md"), "utf8");
    const m = md.match(new RegExp(`^\\|\\s*P${n}\\s*\\|\\s*([^|]+)\\|`, "m"));
    return m ? m[1].trim() : null;
  } catch {
    return null;
  }
}

export function phaseCount(dir) {
  try {
    const md = fs.readFileSync(path.join(dir, "docs", "architecture", "ARCHITECTURE.md"), "utf8");
    return (md.match(/^\|\s*P\d+\s*\|/gm) || []).length;
  } catch {
    return 0;
  }
}

export function pendingMessage(dir, st) {
  const title = phaseTitle(dir, st.current) || "";
  return (
    `현재 단계 P${st.current}${title ? ` (${title})` : ""}는 사용자 승인 대기(pending) 상태입니다. ` +
    `ARCHITECTURE.md 규칙에 따라 물어보지 않고 다음 작업으로 넘어갈 수 없습니다. ` +
    `작업을 멈추고, 이번 단계에서 할 일을 요약해 사용자에게 진행 여부를 물어보세요. ` +
    `사용자가 프롬프트에 #승인 을 입력하면 진행할 수 있습니다.`
  );
}

// ---- 비밀값 탐지 ----
const SECRET_PATTERNS = [
  /sk-(?:live|test|proj)?-?[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /AIza[0-9A-Za-z\-_]{35}/,
  /gh[pousr]_[A-Za-z0-9]{36,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:api[_-]?key|secret|access[_-]?token|client[_-]?secret)["']?\s*[:=]\s*["'][A-Za-z0-9_\-]{16,}["']/i,
];
export function findSecret(text) {
  if (!text) return null;
  for (const re of SECRET_PATTERNS) {
    const m = String(text).match(re);
    if (m) return m[0].slice(0, 12) + "…";
  }
  return null;
}
export const isEnvFile = (rel) => /(^|\/)\.env(\.[^/]*)?$/.test(rel) && !/\.env\.example$/.test(rel);

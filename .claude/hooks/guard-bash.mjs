// PreToolUse(Bash|PowerShell) — git/gh 명령 규칙
//  - 상태 파일 우회 금지, 승인 대기 중 새 기능 브랜치 금지
//    (예외: chore/harness-*·docs/* 정비 브랜치는 언제나 가능하지만 하네스·문서 경로만 커밋 가능)
//  - git add: .env 파일 스테이징 금지
//  - git commit: 보호 브랜치 금지, -a 금지, 메시지 형식, .env 금지, 검증 기록(verify.json) 필수
//  - git push / merge: main·master 대상 금지, 로컬 merge 금지(PR로만)
//  - gh pr create: base는 develop만
//  - gh pr merge: base develop, 최신 리뷰 PASS, CI 실패 없음(Vercel 제외)
import fs from "node:fs";
import path from "node:path";
import {
  readInput, block, projectDir, git, run, isRepo, currentBranch, hasCommits,
  PROTECTED_BRANCHES, MERGE_BASE, readPhase, pendingMessage, isEnvFile,
  isHarnessPath, isMaintenanceBranch,
} from "./lib.mjs";

const input = await readInput();
const dir = projectDir(input);
const cmd = String((input.tool_input || {}).command || "");
if (!cmd) process.exit(0);

// 여러 명령이 &&, ||, ;, |, 줄바꿈으로 이어진 경우 각각 검사한다. 따옴표 안은 자르지 않는다.
function splitCommands(s) {
  const out = [];
  let cur = "", q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === q && s[i - 1] !== "\\") q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === ";" || c === "\n" || c === "|" || (c === "&" && s[i + 1] === "&")) {
      out.push(cur); cur = "";
      if ((c === "&" || c === "|") && s[i + 1] === c) i++;
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
const parts = splitCommands(cmd);
const GIT = String.raw`\bgit(?:\s+(?:-C\s+\S+|-c\s+\S+|--no-pager))*\s+`;
const isGit = (s, sub) => new RegExp(GIT + sub + String.raw`\b`).test(s);
const isGh = (s, sub) => new RegExp(String.raw`\bgh\s+pr\s+` + sub + String.raw`\b`).test(s);

// ---- 0. 상태 파일 보호 ----
if (/\.claude[\\/]state/.test(cmd)) {
  block(".claude/state/ 는 명령으로 직접 다루지 않습니다. 상태 확인은 `node .claude/hooks/phase.mjs status`를 쓰세요.");
}
if (/phase\.mjs\s+(approve|start|set|reset)/.test(cmd)) {
  block("단계 승인은 사용자가 프롬프트에 #승인 을 입력할 때만 가능합니다.");
}

const st = readPhase(dir);

for (const p of parts) {
  // ---- 1. 새 브랜치: 기능 브랜치는 승인된 단계에서만, 하네스 정비 브랜치는 언제나 ----
  if (isGit(p, String.raw`(?:checkout\s+-b|switch\s+(?:-c|--create))`)) {
    const m = p.match(/(?:-b|-c|--create)\s+(\S+)/);
    const name = m ? m[1].replace(/["']/g, "") : "";
    if (!isMaintenanceBranch(name)) {
      if (st.status !== "in_progress") block(pendingMessage(dir, st) + " (하네스·문서만 고칠 때는 'chore/harness-{내용}' 또는 'docs/{내용}' 브랜치를 쓰세요.)");
      if (name && !new RegExp(`^feature/p${st.current}-`).test(name)) {
        block(`브랜치 이름은 현재 단계에 맞춰 'feature/p${st.current}-{기능}' 형식이어야 합니다. 하네스·문서 작업이면 'chore/harness-{내용}' 또는 'docs/{내용}'. (입력: ${name})`);
      }
    }
  }

  // ---- 2. git add: .env 금지 ----
  if (isGit(p, "add")) {
    const args = p.replace(new RegExp(".*" + GIT + "add"), "").trim().split(/\s+/);
    if (args.some((a) => isEnvFile(a.replace(/["']/g, "").replace(/\\/g, "/")))) {
      block(".env 파일은 Git에 등록할 수 없습니다. (.env.example만 허용)");
    }
    if (isRepo(dir) && args.some((a) => ["-A", "--all", ".", "-u"].includes(a) || a.endsWith("/"))) {
      const pending = (git(["status", "--porcelain", "--untracked-files=all"], dir) || "")
        .split("\n").map((l) => l.slice(3).trim()).filter((f) => isEnvFile(f));
      if (pending.length) block(`.env 파일(${pending.join(", ")})이 무시 목록에 없습니다. .gitignore에 .env*.local을 추가한 뒤 다시 시도하세요.`);
    }
  }

  // ---- 3. git commit ----
  if (isGit(p, "commit")) {
    if (!isRepo(dir)) block("git 저장소가 아닙니다.");
    const branch = currentBranch(dir);
    // 저장소 첫 커밋(초기 구성)만 main에서 허용한다. 메시지 형식 검사는 그대로 적용한다.
    const bootstrap = !hasCommits(dir);
    const maintenance = isMaintenanceBranch(branch);
    if (!bootstrap) {
      if (!branch || PROTECTED_BRANCHES.includes(branch)) {
        block(`'${branch || "detached HEAD"}' 브랜치에는 커밋할 수 없습니다. feature 브랜치(코드) 또는 chore/harness-·docs/ 브랜치(하네스·문서)에서 커밋하세요.`);
      }
      if (!maintenance && st.status !== "in_progress") block(pendingMessage(dir, st));
    }
    if (/\s(-a|--all|-[a-zA-Z]*a[a-zA-Z]*)\b/.test(p.replace(/(-m|--message)\s+(".*?"|'.*?')/g, ""))) {
      block("git commit -a 는 쓰지 않습니다. git add로 파일을 고른 뒤 검증(verify.mjs)을 거쳐 커밋하세요.");
    }
    const msg = (p.match(/(?:-m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/) || []).slice(1).find((v) => v !== undefined);
    if (msg === undefined) block("커밋 메시지는 -m \"...\" 로 명령에 직접 적으세요. (형식 검사를 위해 필요)");
    if (!/^(feat|fix|refactor|style|docs|test|chore|perf|build|ci)\([^)]+\) : \S.*/.test(msg)) {
      block(`커밋 메시지 형식이 틀렸습니다: "${msg}"\n형식: feat(구현 기능) : 내용  — 예) feat(구간 배정 보드) : 구간 분할과 병합 추가\n허용 타입: feat, fix, refactor, style, docs, test, chore, perf, build, ci`);
    }
    if (!bootstrap) {
      const staged = (git(["diff", "--cached", "--name-only"], dir) || "").split("\n").filter(Boolean);
      const env = staged.filter((f) => isEnvFile(f));
      if (env.length) block(`.env 파일(${env.join(", ")})이 스테이징되어 있습니다. git restore --staged 로 빼세요.`);
      if (!staged.length) block("스테이징된 변경이 없습니다.");
      const nonCode = staged.filter((f) => !isHarnessPath(f));
      if (maintenance && nonCode.length) {
        block(`'${branch}'는 하네스·문서 정비 브랜치라 코드 파일을 커밋할 수 없습니다: ${nonCode.slice(0, 5).join(", ")}. 코드는 단계 승인 후 feature/p{단계}- 브랜치에서 작업하세요.`);
      }
      // 코드가 없는 커밋(문서·하네스 설정)은 tsc·test·build 검증 대상이 아니다.
      if (nonCode.length) {
        let stamp = null;
        try { stamp = JSON.parse(fs.readFileSync(path.join(dir, ".claude", "state", "verify.json"), "utf8")); } catch {}
        const tree = git(["write-tree"], dir);
        if (!stamp || !stamp.ok || stamp.tree !== tree) {
          block("검증 기록이 없거나 지금 스테이징된 내용과 다릅니다. `node .claude/hooks/verify.mjs`로 tsc·test·build를 통과시킨 뒤 커밋하세요. (/commit 스킬 절차)");
        }
      }
    }
  }

  // ---- 4. push ----
  if (isGit(p, "push")) {
    const branch = currentBranch(dir);
    const args = p.replace(new RegExp(".*" + GIT + "push"), "");
    const targetsMain = /(^|[\s:])(main|master)(\s|$)/.test(args) || (/^\s*(origin)?\s*$/.test(args.replace(/-\S+/g, "")) && ["main", "master"].includes(branch));
    if (targetsMain) {
      // 예외: 원격에 main/master가 아직 없을 때의 최초 게시(저장소 초기 구성)만 허용한다.
      const remoteHeads = git(["ls-remote", "--heads", "origin", "main", "master"], dir);
      const initialPublish = remoteHeads === "" && !/--force|\s-f(\s|$)/.test(args);
      if (!initialPublish) {
        block("main/master로 직접 push할 수 없습니다. feature 브랜치를 push하고 develop 대상 PR을 여세요.");
      }
    }
    if (/--force(?!-with-lease)|\s-f(\s|$)/.test(args) && /\bdevelop\b/.test(args)) {
      block("develop에 강제 push할 수 없습니다.");
    }
  }

  // ---- 5. 로컬 merge 금지 ----
  if (isGit(p, "merge") && !/--abort|--continue/.test(p)) {
    const branch = currentBranch(dir);
    if (PROTECTED_BRANCHES.includes(branch)) {
      block(`'${branch}'에 로컬로 merge할 수 없습니다. /pr-merge 스킬로 develop 대상 PR을 머지하세요.`);
    }
  }

  // ---- 6. gh pr create: base develop ----
  if (isGh(p, "create")) {
    const base = (p.match(/(?:--base|-B)(?:\s+|=)["']?([^\s"']+)/) || [])[1];
    if (base !== MERGE_BASE) {
      block(`PR의 base는 develop이어야 합니다. 'gh pr create --base develop ...' 으로 다시 실행하세요. (현재: ${base || "지정 안 함 → 기본 브랜치"})`);
    }
  }

  // ---- 7. gh pr merge: base, 리뷰, CI ----
  if (isGh(p, "merge")) {
    const num = (p.match(/\bmerge\s+#?(\d+)/) || [])[1];
    const viewArgs = ["pr", "view", ...(num ? [num] : []), "--json", "number,baseRefName,headRefOid,headRefName"];
    const raw = run("gh", viewArgs, dir);
    if (!raw) block("PR 정보를 가져오지 못했습니다(gh 인증·네트워크 확인). 머지 조건을 확인할 수 없어 막습니다.");
    const pr = JSON.parse(raw);
    if (pr.baseRefName !== MERGE_BASE) {
      block(`PR #${pr.number}의 base가 '${pr.baseRefName}'입니다. main/master로는 머지할 수 없습니다. base를 develop으로 바꾸세요 (gh pr edit ${pr.number} --base develop).`);
    }

    const logFile = path.join(dir, "docs", "review-log", `PR-${pr.number}.md`);
    let log = "";
    try { log = fs.readFileSync(logFile, "utf8"); } catch {}
    const statuses = [...log.matchAll(/REVIEW_STATUS:\s*(PASS|FAIL)/g)].map((m) => m[1]);
    const shas = [...log.matchAll(/REVIEWED_SHA:\s*([0-9a-f]{7,40})/g)].map((m) => m[1]);
    const status = statuses.at(-1);
    const sha = shas.at(-1);
    if (!status) block(`PR #${pr.number}의 리뷰 기록(docs/review-log/PR-${pr.number}.md)이 없습니다. /review 를 먼저 실행하세요.`);
    if (status === "FAIL") {
      block(`PR #${pr.number}의 최신 리뷰가 FAIL입니다. 머지 단계로 갈 수 없습니다 → 구현 단계로 돌아가 차단 이슈를 고치고 /commit → push → /review 를 다시 실행하세요.`);
    }
    if (sha && pr.headRefOid && !pr.headRefOid.startsWith(sha) && !sha.startsWith(pr.headRefOid)) {
      git(["fetch", "origin", pr.headRefName], dir);
      const changed = git(["diff", "--name-only", sha, pr.headRefOid], dir);
      if (changed === null) block(`리뷰한 커밋(${sha.slice(0, 7)}) 이후 PR이 바뀌었는지 확인할 수 없습니다. /review 를 다시 실행하세요.`);
      const outside = changed.split("\n").filter(Boolean).filter((f) => !f.startsWith("docs/review-log/"));
      if (outside.length) block(`리뷰 이후 코드가 바뀌었습니다(${outside.slice(0, 3).join(", ")}…). /review 를 다시 실행하세요.`);
    }

    const checksRaw = run("gh", ["pr", "checks", String(pr.number), "--json", "name,bucket"], dir);
    if (checksRaw) {
      let checks = [];
      try { checks = JSON.parse(checksRaw); } catch {}
      const failed = checks.filter((c) => c.bucket === "fail" && !/vercel/i.test(c.name));
      const waiting = checks.filter((c) => c.bucket === "pending" && !/vercel/i.test(c.name));
      if (failed.length) block(`CI 실패: ${failed.map((c) => c.name).join(", ")}. 구현 단계로 돌아가 수정하세요. (Vercel 배포 체크는 제외됨)`);
      if (waiting.length) block(`CI가 아직 끝나지 않았습니다: ${waiting.map((c) => c.name).join(", ")}. 완료 후 다시 머지하세요.`);
    }
  }
}

process.exit(0);

// PreToolUse(Bash|PowerShell) — git/gh 명령 규칙
//  원칙: 해석할 수 없는 git 명령은 막는다(fail-closed). 감싼 실행(bash -c, eval, $(…), xargs …)·alias·
//        다른 작업 트리 지정(-C, --git-dir, --work-tree)은 검사를 우회하므로 허용하지 않는다.
//  - 상태 파일 우회 금지
//  - 브랜치 생성: 기능 브랜치(feature/p{n}-)는 승인된 단계에서만, 정비 브랜치(chore/harness-*, docs/*)는 언제나.
//    orphan·update-ref·worktree add 금지
//  - git add: .env 파일 스테이징 금지
//  - git commit: 허용 옵션만, 경로 지정 커밋·-a 금지, 메시지 형식, 보호 브랜치 금지, .env 금지,
//    정비 브랜치는 하네스 경로만, 기능 브랜치는 검증 기록(verify.json) 필수(docs/만 바뀐 커밋 제외)
//  - git push: main·master 대상 금지(최초 게시 예외), --all/--mirror·와일드카드·matching refspec 금지,
//    develop 강제 push(--force-with-lease 포함) 금지
//  - 로컬 merge 금지(보호 브랜치), 정비 브랜치 cherry-pick 금지
//  - gh pr create: base는 develop만 / gh api로 PR 머지 금지
//  - gh pr merge: base develop, 최신 리뷰 PASS, 리뷰 후 코드 변경 없음, 정비 PR은 하네스 경로만, CI 실패 없음(Vercel 제외)
import fs from "node:fs";
import path from "node:path";
import {
  readInput, block, projectDir, git, run, isRepo, currentBranch,
  PROTECTED_BRANCHES, MERGE_BASE, readPhase, pendingMessage, isEnvFile,
  isHarnessPath, isMaintenanceBranch,
} from "./lib.mjs";

const input = await readInput();
const dir = projectDir(input);
const cmd = String((input.tool_input || {}).command || "");
if (!cmd) process.exit(0);

// ---- 명령 해석 ----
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
// 공백 기준 토큰화 (따옴표 제거)
function tokenize(s) {
  const out = [];
  let cur = "", q = null, has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q && s[i - 1] !== "\\") q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ""; has = false; continue; }
    cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

const KNOWN_SUBS = new Set(("status log diff show fetch pull add commit push merge checkout switch branch restore reset rebase stash tag " +
  "remote config init clone rev-parse rev-list ls-remote ls-files cherry-pick worktree update-ref blame grep describe write-tree " +
  "check-ignore clean mv rm apply am format-patch revert bisect reflog shortlog gc fsck submodule sparse-checkout notes archive " +
  "cat-file show-ref symbolic-ref var help version count-objects for-each-ref merge-base name-rev diff-tree").split(" "));
const MUTATING = new Set(["add", "commit", "push", "merge", "checkout", "switch", "branch", "cherry-pick", "worktree", "update-ref", "rebase", "reset", "restore", "pull", "am", "apply", "revert", "stash", "tag"]);
const isGitExe = (x) => /^(?:.*[\\/])?git(\.exe)?$/i.test(x);
const ENV_ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*=/;

// "[VAR=값...] git [전역옵션] <sub> args..." → { sub, args, globals } (첫 실행 파일이 git이 아니면 null)
function parseGit(p) {
  const t = tokenize(p);
  let i = 0;
  while (i < t.length && ENV_ASSIGN.test(t[i])) i++;
  if (i >= t.length || !isGitExe(t[i])) return null;
  const globals = [];
  let j = i + 1;
  while (j < t.length && t[j].startsWith("-")) {
    const takesValue = ["-C", "-c", "--git-dir", "--work-tree", "--namespace"].includes(t[j]);
    globals.push(t[j]);
    if (takesValue) { globals.push(t[j + 1] || ""); j += 2; } else j += 1;
  }
  if (j >= t.length) return { sub: null, args: [], globals };
  return { sub: t[j], args: t.slice(j + 1), globals };
}
const isGh = (s, sub) => new RegExp(String.raw`\bgh\s+pr\s+` + sub + String.raw`\b`).test(s);

// 이 명령이 만드는 새 브랜치 이름. orphan이면 { orphan: true }
function newBranch(g) {
  const a = g.args;
  if (a.some((x) => x === "--orphan" || x.startsWith("--orphan="))) return { orphan: true };
  if (g.sub === "checkout") {
    for (let k = 0; k < a.length; k++) {
      const m = a[k].match(/^-[a-zA-Z]*?([bB])(.*)$/);
      if (m && !a[k].startsWith("--")) return { name: m[2] || a[k + 1] || "" };
    }
    return null;
  }
  if (g.sub === "switch") {
    for (let k = 0; k < a.length; k++) {
      const x = a[k];
      const eq = x.match(/^--(?:create|force-create)=(.*)$/);
      if (eq) return { name: eq[1] };
      if (["--create", "--force-create"].includes(x)) return { name: a[k + 1] || "" };
      const m = x.match(/^-[a-zA-Z]*?([cC])(.*)$/);
      if (m && !x.startsWith("--")) return { name: m[2] || a[k + 1] || "" };
    }
    return null;
  }
  if (g.sub === "branch") {
    const flags = a.filter((x) => x.startsWith("-"));
    const pos = a.filter((x) => !x.startsWith("-"));
    const listing = ["-d", "-D", "--delete", "--list", "-l", "-a", "-r", "--all", "--remotes", "--show-current",
      "-u", "--unset-upstream", "--edit-description", "-v", "-vv", "--merged", "--no-merged", "--contains", "--no-contains"];
    if (flags.some((f) => listing.includes(f) || /^--(format|sort|set-upstream-to|points-at)/.test(f))) return null;
    if (flags.some((f) => ["-m", "-M", "-c", "-C", "--move", "--copy"].includes(f))) return pos.length ? { name: pos.at(-1) } : null;
    return pos.length ? { name: pos[0] } : null;
  }
  return null;
}

// git commit 옵션 허용 목록 검사. 허용하지 않는 옵션(약어 포함)과 위치 인자(경로)는 모두 문제로 돌려준다.
function commitViolations(args) {
  const flagsOnly = new Set(["-q", "--quiet", "-v", "--verbose", "-s", "--signoff", "--no-signoff", "--amend", "--no-edit",
    "--allow-empty", "-n", "--no-verify", "--no-gpg-sign", "-S"]);
  const valued = new Set(["-m", "--message", "--author", "--date", "--cleanup", "--trailer"]);
  const bad = [];
  for (let k = 0; k < args.length; k++) {
    const x = args[k];
    if (valued.has(x)) { k++; continue; }
    if (/^--(message|author|date|cleanup|trailer)=/.test(x)) continue;
    if (flagsOnly.has(x) || /^-S.+/.test(x) || /^--gpg-sign(=|$)/.test(x)) continue;
    bad.push(x);
  }
  return bad;
}

const messageOf = (p) => (p.match(/(?:-m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/) || []).slice(1).find((v) => v !== undefined);
const noCommitsAtAll = () => git(["rev-list", "--all", "-n", "1"], dir) === "";

// ---- 0. 상태 파일·우회 경로 ----
if (/\.claude[\\/]state/.test(cmd)) {
  block(".claude/state/ 는 명령으로 직접 다루지 않습니다. 상태 확인은 `node .claude/hooks/phase.mjs status`를 쓰세요.");
}
if (/phase\.mjs\s+(approve|start|set|reset)/.test(cmd)) {
  block("단계 승인은 사용자가 프롬프트에 #승인 을 입력할 때만 가능합니다.");
}
if (/\bgh\s+api\b[^\n]*\/pulls\/\d+\/merge\b/.test(cmd)) {
  block("gh api로 PR을 머지할 수 없습니다. /pr-merge 스킬의 gh pr merge 를 쓰세요.");
}

const st = readPhase(dir);
const GIT_MUTATION_TEXT = /\bgit(?:\.exe)?\b[^\n]*\b(commit|push|merge|checkout|switch|branch|add|cherry-pick|worktree|update-ref|rebase|reset|restore|pull|stash)\b/i;

for (const p of splitCommands(cmd)) {
  const g = parseGit(p);

  // ---- fail-closed: 해석하지 못한 git 변경 명령 ----
  if (!g && GIT_MUTATION_TEXT.test(p)) {
    block("git 명령을 다른 명령으로 감싸 실행할 수 없습니다(bash -c, powershell -Command, eval, $(…), 괄호, xargs 등). 하네스 규칙 검사를 위해 git 명령은 직접 실행하세요.");
  }
  if (!g) {
    // gh 명령 처리로 넘어간다
  } else {
    if (g.globals.some((x) => ["-C", "--git-dir", "--work-tree"].includes(x) || /^--(git-dir|work-tree)=/.test(x))) {
      if (!g.sub || MUTATING.has(g.sub) || !KNOWN_SUBS.has(g.sub)) {
        block("다른 작업 트리를 지정한 git 변경 명령(-C, --git-dir, --work-tree)은 쓸 수 없습니다. 프로젝트 폴더에서 직접 실행하세요.");
      }
    }
    const cfg = g.globals.filter((_, k) => g.globals[k - 1] === "-c");
    if (cfg.some((v) => /^alias\./i.test(v))) block("git -c alias.* 는 쓸 수 없습니다. 원래 git 명령으로 실행하세요.");
    if (g.sub && !KNOWN_SUBS.has(g.sub)) {
      if (git(["config", "--get", `alias.${g.sub}`], dir) !== null) {
        block(`git alias('${g.sub}')는 하네스 검사를 우회하므로 쓸 수 없습니다. 원래 git 명령으로 실행하세요.`);
      }
    }
    if (g.sub === "update-ref" || g.sub === "symbolic-ref" && g.args.length > 1) {
      block("git update-ref / symbolic-ref 로 브랜치를 직접 바꿀 수 없습니다.");
    }
    if (g.sub === "worktree" && g.args[0] === "add") {
      block("git worktree add 는 쓰지 않습니다. 브랜치는 이 작업 폴더에서 develop으로부터 만드세요.");
    }

    // ---- 1. 브랜치 생성 ----
    const nb = newBranch(g);
    if (nb && nb.orphan) block("orphan 브랜치는 만들 수 없습니다. 브랜치는 develop에서 만드세요.");
    if (nb && !isMaintenanceBranch(nb.name)) {
      if (st.status !== "in_progress") {
        block(pendingMessage(dir, st) + " (하네스·문서만 고칠 때는 'chore/harness-{내용}' 또는 'docs/{내용}' 브랜치를 쓰세요.)");
      }
      if (!new RegExp(`^feature/p${st.current}-[a-z0-9]`).test(nb.name)) {
        block(`브랜치 이름은 현재 단계에 맞춰 'feature/p${st.current}-{기능}' 형식이어야 합니다. 하네스·문서 작업이면 'chore/harness-{내용}' 또는 'docs/{내용}'. (입력: ${nb.name || "없음"})`);
      }
    }

    // ---- 2. git add: .env 금지 ----
    if (g.sub === "add") {
      if (g.args.some((a) => isEnvFile(a.replace(/\\/g, "/")))) {
        block(".env 파일은 Git에 등록할 수 없습니다. (.env.example만 허용)");
      }
      if (isRepo(dir) && g.args.some((a) => ["-A", "--all", ".", "-u", "--update", "-f", "--force"].includes(a) || a.endsWith("/") || a.includes("*"))) {
        const pending = (git(["status", "--porcelain", "--untracked-files=all", "--ignored"], dir) || "")
          .split("\n").map((l) => l.slice(3).trim()).filter((f) => isEnvFile(f));
        const forced = g.args.some((a) => a === "-f" || a === "--force");
        const notIgnored = (git(["status", "--porcelain", "--untracked-files=all"], dir) || "")
          .split("\n").map((l) => l.slice(3).trim()).filter((f) => isEnvFile(f));
        if (notIgnored.length) block(`.env 파일(${notIgnored.join(", ")})이 무시 목록에 없습니다. .gitignore에 .env 규칙을 추가한 뒤 다시 시도하세요.`);
        if (forced && pending.length) block("git add -f 로 무시된 .env 파일까지 올릴 수 있어 막습니다. 파일을 경로로 지정해 add하세요.");
      }
    }

    // ---- 3. git commit ----
    if (g.sub === "commit") {
      if (!isRepo(dir)) block("git 저장소가 아닙니다.");
      const branch = currentBranch(dir);
      // 저장소 전체에 커밋이 하나도 없을 때(초기 구성)만 보호 브랜치 규칙의 예외. 메시지 형식은 검사한다.
      const bootstrap = noCommitsAtAll();
      const maintenance = isMaintenanceBranch(branch);

      const bad = commitViolations(g.args);
      if (bad.length) {
        block(`허용하지 않는 git commit 인자: ${bad.slice(0, 4).join(" ")}. 경로 지정·-a·-i·--only·pathspec 옵션(약어 포함)은 쓰지 않습니다. git add <경로> 후 git commit -m "..." 로 커밋하세요. (허용: -m, -q, -v, -s, --amend, --no-edit, --allow-empty, --author, --date, --trailer)`);
      }
      const msg = messageOf(p);
      if (msg === undefined) block("커밋 메시지는 -m \"...\" 로 명령에 직접 적으세요. (형식 검사를 위해 필요)");
      if (!/^(feat|fix|refactor|style|docs|test|chore|perf|build|ci)\([^)]+\) : \S.*/.test(msg)) {
        block(`커밋 메시지 형식이 틀렸습니다: "${msg}"\n형식: feat(구현 기능) : 내용  — 예) feat(구간 배정 보드) : 구간 분할과 병합 추가\n허용 타입: feat, fix, refactor, style, docs, test, chore, perf, build, ci`);
      }

      if (!bootstrap) {
        if (!branch || PROTECTED_BRANCHES.includes(branch)) {
          block(`'${branch || "detached HEAD"}' 브랜치에는 커밋할 수 없습니다. feature 브랜치(코드) 또는 chore/harness-·docs/ 브랜치(하네스·문서)에서 커밋하세요.`);
        }
        if (!maintenance && st.status !== "in_progress") block(pendingMessage(dir, st));

        const staged = (git(["diff", "--cached", "--name-only"], dir) || "").split("\n").filter(Boolean);
        const env = staged.filter((f) => isEnvFile(f));
        if (env.length) block(`.env 파일(${env.join(", ")})이 스테이징되어 있습니다. git restore --staged 로 빼세요.`);
        if (!staged.length && !g.args.includes("--allow-empty")) {
          block("스테이징된 변경이 없습니다. (git add와 git commit을 한 줄로 묶으면 Hook이 스테이징 전 상태를 봅니다 — 나눠서 실행하세요)");
        }

        let needVerify;
        if (maintenance) {
          const code = staged.filter((f) => !isHarnessPath(f));
          if (code.length) {
            block(`'${branch}'는 하네스·문서 정비 브랜치라 코드 파일을 커밋할 수 없습니다: ${code.slice(0, 5).join(", ")}. 코드는 단계 승인 후 feature/p{단계}- 브랜치에서 작업하세요.`);
          }
          needVerify = false;
        } else {
          // 기능 브랜치: docs/만 바뀐 커밋(리뷰 기록 등)만 검증을 생략한다.
          needVerify = !staged.every((f) => f.startsWith("docs/"));
        }
        if (needVerify) {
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
    if (g.sub === "push") {
      const branch = currentBranch(dir);
      const a = g.args;
      if (a.some((x) => ["--all", "--mirror", "--branches"].includes(x))) block("--all / --mirror push는 main까지 함께 올리므로 쓰지 않습니다. 브랜치를 지정해 push하세요.");
      const force = a.some((x) => x === "--force" || x === "-f" || x.startsWith("--force-with-lease") || x === "--force-if-includes" || (/^-[a-zA-Z]*f[a-zA-Z]*$/.test(x) && !x.startsWith("--")));
      const valuedOpts = new Set(["-o", "--push-option", "--repo", "--receive-pack", "--exec"]);
      const pos = [];
      for (let k = 0; k < a.length; k++) {
        if (valuedOpts.has(a[k])) { k++; continue; }
        if (!a[k].startsWith("-")) pos.push(a[k]);
      }
      const refspecs = pos.slice(1); // 첫 위치 인자는 원격 이름
      if (refspecs.some((r) => r.includes("*") || /^\+?:$/.test(r))) block("와일드카드·matching refspec push는 쓰지 않습니다. 브랜치를 하나씩 지정하세요.");
      const dst = (r) => r.replace(/^\+/, "").split(":").pop().replace(/^refs\/heads\//, "");
      const targets = refspecs.length ? refspecs.map(dst) : [branch];
      const forcedAny = force || refspecs.some((r) => r.startsWith("+"));
      if (targets.some((t) => ["main", "master"].includes(t) || (t === "HEAD" && ["main", "master"].includes(branch)))) {
        // 예외: 원격에 main/master가 아직 없을 때의 최초 게시(저장소 초기 구성)만 허용한다.
        const remoteHeads = git(["ls-remote", "--heads", "origin", "main", "master"], dir);
        if (!(remoteHeads === "" && !forcedAny)) {
          block("main/master로 직접 push할 수 없습니다. feature 브랜치를 push하고 develop 대상 PR을 여세요.");
        }
      }
      if (forcedAny && targets.some((t) => t === "develop" || (t === "HEAD" && branch === "develop"))) {
        block("develop에 강제 push할 수 없습니다.");
      }
    }

    // ---- 5. 로컬 merge·cherry-pick ----
    if (g.sub === "merge" && !g.args.some((x) => ["--abort", "--continue", "--quit"].includes(x))) {
      const branch = currentBranch(dir);
      if (PROTECTED_BRANCHES.includes(branch)) {
        block(`'${branch}'에 로컬로 merge할 수 없습니다. /pr-merge 스킬로 develop 대상 PR을 머지하세요.`);
      }
    }
    if (g.sub === "cherry-pick" && isMaintenanceBranch(currentBranch(dir))) {
      block("정비 브랜치에는 cherry-pick으로 다른 브랜치의 커밋을 들여올 수 없습니다.");
    }
  }

  // ---- 6. gh pr create: base develop ----
  if (isGh(p, "create")) {
    const base = (p.match(/(?:--base|-B)(?:\s+|=)["']?([^\s"']+)/) || [])[1];
    if (base !== MERGE_BASE) {
      block(`PR의 base는 develop이어야 합니다. 'gh pr create --base develop ...' 으로 다시 실행하세요. (현재: ${base || "지정 안 함 → 기본 브랜치"})`);
    }
  }

  // ---- 7. gh pr merge: base, 리뷰, 정비 범위, CI ----
  if (isGh(p, "merge")) {
    if (/--admin\b/.test(p)) block("--admin 으로 보호 규칙을 우회해 머지할 수 없습니다.");
    // 대상 선택자: 번호, #번호, PR URL, 브랜치 이름 중 첫 위치 인자 (없으면 현재 브랜치의 PR)
    const t = tokenize(p);
    const mi = t.findIndex((x, k) => x === "merge" && t[k - 1] === "pr");
    const valued = new Set(["-t", "--subject", "-b", "--body", "-F", "--body-file", "-A", "--author-email", "--match-head-commit", "-R", "--repo"]);
    let selector;
    for (let k = mi + 1; k < t.length; k++) {
      if (valued.has(t[k])) { k++; continue; }
      if (!t[k].startsWith("-")) { selector = t[k].replace(/^#/, ""); break; }
    }
    if (t.some((x) => x === "-R" || x === "--repo" || x.startsWith("--repo="))) block("다른 저장소(-R/--repo)의 PR은 이 Hook으로 검사할 수 없어 막습니다.");
    const raw = run("gh", ["pr", "view", ...(selector ? [selector] : []), "--json", "number,baseRefName,headRefOid,headRefName"], dir);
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
    git(["fetch", "origin", MERGE_BASE, pr.headRefName], dir);
    if (sha && pr.headRefOid && !pr.headRefOid.startsWith(sha) && !sha.startsWith(pr.headRefOid)) {
      const changed = git(["diff", "--name-only", sha, pr.headRefOid], dir);
      if (changed === null) block(`리뷰한 커밋(${sha.slice(0, 7)}) 이후 PR이 바뀌었는지 확인할 수 없습니다. /review 를 다시 실행하세요.`);
      const outside = changed.split("\n").filter(Boolean).filter((f) => !f.startsWith("docs/review-log/"));
      if (outside.length) block(`리뷰 이후 코드가 바뀌었습니다(${outside.slice(0, 3).join(", ")}…). /review 를 다시 실행하세요.`);
    }
    if (isMaintenanceBranch(pr.headRefName)) {
      const files = git(["diff", "--name-only", `origin/${MERGE_BASE}...${pr.headRefOid}`], dir);
      if (files === null) block(`정비 PR #${pr.number}의 변경 파일을 확인할 수 없습니다.`);
      const code = files.split("\n").filter(Boolean).filter((f) => !isHarnessPath(f));
      if (code.length) block(`정비 브랜치 PR에 코드 파일이 섞여 있습니다(${code.slice(0, 3).join(", ")}…). 코드는 기능 브랜치로 옮기세요.`);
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

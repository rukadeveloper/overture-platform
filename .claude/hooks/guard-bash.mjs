// PreToolUse(Bash|PowerShell) — git/gh 명령 규칙
//  - 상태 파일 우회 금지
//  - 브랜치 생성: 기능 브랜치(feature/p{n}-)는 승인된 단계에서만, 정비 브랜치(chore/harness-*, docs/*)는 언제나.
//    orphan 브랜치 금지. checkout -b/-B/-qb, switch -c/-C, branch <이름>, worktree add -b 모두 검사
//  - git add: .env 파일 스테이징 금지
//  - git commit: 보호 브랜치 금지, -a·경로 지정 커밋 금지, 메시지 형식, .env 금지,
//    정비 브랜치는 하네스 경로만, 기능 브랜치는 검증 기록(verify.json) 필수(docs/만 바뀐 커밋 제외)
//  - git push: main·master 대상 금지(최초 게시 예외), --all/--mirror 금지, develop 강제 push 금지
//  - 로컬 merge 금지(보호 브랜치), 정비 브랜치 cherry-pick 금지
//  - gh pr create: base는 develop만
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
// "git [전역옵션] <sub> args..." → { sub, args } (git 명령이 아니면 null)
function parseGit(p) {
  const t = tokenize(p);
  const i = t.findIndex((x) => x === "git" || /[\\/]git(\.exe)?$/.test(x));
  if (i < 0) return null;
  let j = i + 1;
  while (j < t.length && t[j].startsWith("-")) j += ["-C", "-c", "--git-dir", "--work-tree"].includes(t[j]) ? 2 : 1;
  if (j >= t.length) return null;
  return { sub: t[j], args: t.slice(j + 1) };
}
const isGh = (s, sub) => new RegExp(String.raw`\bgh\s+pr\s+` + sub + String.raw`\b`).test(s);

// 이 명령이 만드는 새 브랜치 이름. orphan이면 { orphan: true }
function newBranch(g) {
  const a = g.args;
  if (a.includes("--orphan")) return { orphan: true };
  if (g.sub === "checkout") {
    const k = a.findIndex((x) => /^-[a-zA-Z]*[bB][a-zA-Z]*$/.test(x));
    return k >= 0 ? { name: a[k + 1] || "" } : null;
  }
  if (g.sub === "switch") {
    const k = a.findIndex((x) => ["-c", "-C", "--create", "--force-create"].includes(x) || /^-[a-zA-Z]*[cC]$/.test(x));
    return k >= 0 ? { name: a[k + 1] || "" } : null;
  }
  if (g.sub === "branch") {
    const flags = a.filter((x) => x.startsWith("-"));
    const pos = a.filter((x) => !x.startsWith("-"));
    const listing = ["-d", "-D", "--delete", "--list", "-l", "-a", "-r", "--all", "--remotes", "--show-current",
      "-u", "--set-upstream-to", "--unset-upstream", "--edit-description", "-v", "-vv", "--merged", "--no-merged", "--contains", "--no-contains"];
    if (flags.some((f) => listing.includes(f) || f.startsWith("--format") || f.startsWith("--sort") || f.startsWith("--set-upstream-to"))) return null;
    if (flags.some((f) => ["-m", "-M", "-c", "-C", "--move", "--copy"].includes(f))) return pos.length ? { name: pos.at(-1) } : null;
    return pos.length ? { name: pos[0] } : null;
  }
  if (g.sub === "worktree" && a[0] === "add") {
    const k = a.findIndex((x) => x === "-b" || x === "-B");
    return k >= 0 ? { name: a[k + 1] || "" } : null;
  }
  return null;
}

// git commit 인자에서 메시지와 "값을 받는 옵션"을 걷어낸 뒤 경로 인자·경로 옵션이 있는지 본다.
function commitPathspec(args) {
  const valued = ["-m", "--message", "--author", "--date", "--cleanup", "-t", "--template", "--trailer", "--fixup", "--squash", "-F", "--file", "-C", "-c", "--reuse-message", "--reedit-message"];
  const rest = [];
  for (let k = 0; k < args.length; k++) {
    const x = args[k];
    if (valued.includes(x)) { k++; continue; }
    if (/^--[a-z-]+=/.test(x)) { if (x.startsWith("--pathspec-from-file")) rest.push(x); continue; }
    rest.push(x);
  }
  const pathOpts = rest.filter((x) => ["-i", "--include", "-o", "--only"].includes(x) || x.startsWith("--pathspec-from-file"));
  const paths = rest.filter((x) => !x.startsWith("-") && x !== "--");
  return [...pathOpts, ...paths];
}

const messageOf = (p) => (p.match(/(?:-m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/) || []).slice(1).find((v) => v !== undefined);
const noCommitsAtAll = () => git(["rev-list", "--all", "-n", "1"], dir) === "";

// ---- 0. 상태 파일 보호 ----
if (/\.claude[\\/]state/.test(cmd)) {
  block(".claude/state/ 는 명령으로 직접 다루지 않습니다. 상태 확인은 `node .claude/hooks/phase.mjs status`를 쓰세요.");
}
if (/phase\.mjs\s+(approve|start|set|reset)/.test(cmd)) {
  block("단계 승인은 사용자가 프롬프트에 #승인 을 입력할 때만 가능합니다.");
}

const st = readPhase(dir);

for (const p of splitCommands(cmd)) {
  const g = parseGit(p);

  if (g) {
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
      if (isRepo(dir) && g.args.some((a) => ["-A", "--all", ".", "-u", "--update"].includes(a) || a.endsWith("/") || a.includes("*"))) {
        const pending = (git(["status", "--porcelain", "--untracked-files=all"], dir) || "")
          .split("\n").map((l) => l.slice(3).trim()).filter((f) => isEnvFile(f));
        if (pending.length) block(`.env 파일(${pending.join(", ")})이 무시 목록에 없습니다. .gitignore에 .env 규칙을 추가한 뒤 다시 시도하세요.`);
      }
    }

    // ---- 3. git commit ----
    if (g.sub === "commit") {
      if (!isRepo(dir)) block("git 저장소가 아닙니다.");
      const branch = currentBranch(dir);
      // 저장소 전체에 커밋이 하나도 없을 때(초기 구성)만 보호 브랜치 규칙의 예외. 메시지 형식은 검사한다.
      const bootstrap = noCommitsAtAll();
      const maintenance = isMaintenanceBranch(branch);

      if (g.args.some((a) => a === "-a" || a === "--all" || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a) && !a.startsWith("--"))) {
        block("git commit -a 는 쓰지 않습니다. git add로 파일을 고른 뒤 커밋하세요.");
      }
      const spec = commitPathspec(g.args);
      if (spec.length) {
        block(`경로를 지정한 커밋(${spec.slice(0, 3).join(" ")})은 쓰지 않습니다. 스테이징 영역 기준으로 검사하기 때문입니다. git add <경로> 후 git commit -m "..." 로 커밋하세요.`);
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
        if (!staged.length) block("스테이징된 변경이 없습니다. (git add와 git commit을 한 줄로 묶으면 Hook이 스테이징 전 상태를 봅니다 — 나눠서 실행하세요)");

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
      if (a.some((x) => ["--all", "--mirror"].includes(x))) block("--all / --mirror push는 main까지 함께 올리므로 쓰지 않습니다. 브랜치를 지정해 push하세요.");
      const force = a.some((x) => x === "--force" || x === "-f" || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(x) && !x.startsWith("--"));
      const pos = a.filter((x) => !x.startsWith("-"));
      const refspecs = pos.slice(1); // 첫 위치 인자는 원격 이름
      const dst = (r) => r.replace(/^\+/, "").split(":").pop().replace(/^refs\/heads\//, "");
      const targets = refspecs.length ? refspecs.map(dst) : [branch];
      const forcedAny = force || refspecs.some((r) => r.startsWith("+"));
      if (targets.some((t) => ["main", "master", "HEAD"].includes(t) && (t !== "HEAD" || ["main", "master"].includes(branch)))) {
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
    const num = (p.match(/\bmerge\s+#?(\d+)/) || [])[1];
    const viewArgs = ["pr", "view", ...(num ? [num] : []), "--json", "number,baseRefName,headRefOid,headRefName"];
    const raw = run("gh", viewArgs, dir);
    if (!raw) block("PR 정보를 가져오지 못했습니다(gh 인증·네트워크 확인). 머지 조건을 확인할 수 없어 막습니다.");
    const pr = JSON.parse(raw);
    if (pr.baseRefName !== MERGE_BASE) {
      block(`PR #${pr.number}의 base가 '${pr.baseRefName}'입니다. main/master로는 머지할 수 없습니다. base를 develop으로 바꾸세요 (gh pr edit ${pr.number} --base develop).`);
    }
    if (/--admin\b/.test(p)) block("--admin 으로 보호 규칙을 우회해 머지할 수 없습니다.");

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

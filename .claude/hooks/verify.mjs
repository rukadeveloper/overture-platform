// 커밋 전 검증 — /commit 스킬이 git add 이후에 실행한다.
//   node .claude/hooks/verify.mjs
// npm run tsc → npm run test → npm run build 를 차례로 실행하고, 모두 통과하면
// 스테이징된 내용의 트리 해시와 함께 .claude/state/verify.json 에 통과 기록을 남긴다.
// guard-bash.mjs는 git commit 때 이 기록의 트리 해시가 지금 스테이징된 내용과 같은지 확인한다.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { projectDir, git, isRepo } from "./lib.mjs";

const dir = projectDir();
const stamp = path.join(dir, ".claude", "state", "verify.json");
const fail = (msg) => {
  console.error(msg);
  try { fs.rmSync(stamp); } catch {}
  process.exit(1);
};

if (!isRepo(dir)) fail("git 저장소가 아닙니다.");
if (git(["diff", "--quiet"], dir) === null) {
  fail("스테이징하지 않은 변경이 있습니다. 커밋할 파일을 모두 git add 하거나 되돌린 뒤 다시 검증하세요. (검증한 내용과 커밋할 내용이 같아야 합니다)");
}
const staged = git(["diff", "--cached", "--name-only"], dir);
if (!staged) fail("스테이징된 변경이 없습니다.");

const steps = [["tsc"], ["test"], ["build"]];
const results = [];
for (const [script] of steps) {
  const started = Date.now();
  const r = spawnSync("npm", ["run", script], {
    cwd: dir, stdio: "inherit", shell: true, env: { ...process.env, CI: "true" },
  });
  results.push({ script, ok: r.status === 0, ms: Date.now() - started });
  if (r.status !== 0) fail(`npm run ${script} 실패 — 커밋할 수 없습니다. 원인을 고친 뒤 다시 검증하세요.`);
}

const tree = git(["write-tree"], dir);
fs.mkdirSync(path.dirname(stamp), { recursive: true });
fs.writeFileSync(stamp, JSON.stringify({ ok: true, tree, at: new Date().toISOString(), results }, null, 2) + "\n");
console.log(`검증 통과 (tsc, test, build). 트리 ${tree.slice(0, 10)} 기준으로 커밋할 수 있습니다.`);

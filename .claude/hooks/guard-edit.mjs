// PreToolUse(Edit|Write|MultiEdit|NotebookEdit)
// 1) 상태 파일 직접 수정 금지  2) API 키 하드코딩 금지
// 3) main/master/develop(또는 git 저장소 아님)에서 기능 작업 금지  4) 승인 대기 단계에서 작업 금지
import fs from "node:fs";
import path from "node:path";
import {
  readInput, block, projectDir, relPath, isOutside, isExempt, isRepo, currentBranch,
  PROTECTED_BRANCHES, readPhase, pendingMessage, findSecret, isEnvFile, gitignoreMissingEnvRules,
  isMaintenanceBranch,
} from "./lib.mjs";

const input = await readInput();
const dir = projectDir(input);
const ti = input.tool_input || {};
const target = ti.file_path || ti.notebook_path;
if (!target) process.exit(0);

const rel = relPath(dir, target);
if (isOutside(rel)) process.exit(0);

if (rel.startsWith(".claude/state/")) {
  block(".claude/state/ 는 Hook 스크립트(phase.mjs, verify.mjs, phase-prompt.mjs)만 수정합니다. 직접 편집하지 마세요.");
}

const text = [ti.content, ti.new_string, ti.new_source, ...(ti.edits || []).map((e) => e.new_string)]
  .filter(Boolean)
  .join("\n");
if (!isEnvFile(rel)) {
  const hit = findSecret(text);
  if (hit) {
    block(`API 키·비밀값으로 보이는 문자열(${hit})을 코드에 쓰려고 합니다. 값은 .env.local에 두고 process.env로 읽으세요. (docs/harness/RULES.md 4절)`);
  }
}

if (rel === ".gitignore") {
  // 편집 결과를 계산해 .env 무시 규칙이 남아 있는지 확인한다.
  let next = ti.content;
  if (next === undefined) {
    let cur = "";
    try { cur = fs.readFileSync(path.resolve(dir, target), "utf8"); } catch {}
    const edits = ti.edits || [{ old_string: ti.old_string, new_string: ti.new_string, replace_all: ti.replace_all }];
    next = edits.reduce(
      (acc, e) => (e.old_string === undefined ? acc : e.replace_all ? acc.split(e.old_string).join(e.new_string) : acc.replace(e.old_string, e.new_string)),
      cur,
    );
  }
  const missing = gitignoreMissingEnvRules(next);
  if (missing.length) {
    block(`.gitignore에 .env 무시 규칙(${missing.join(", ")})이 빠집니다. .env 파일은 Git에 등록하면 안 되므로 이 규칙을 지우거나 빼고 저장할 수 없습니다.`);
  }
}

if (isExempt(rel)) process.exit(0);

if (!isRepo(dir)) {
  block("git 저장소가 아니어서 기능 브랜치 규칙을 지킬 수 없습니다. ARCHITECTURE.md P0 절차(git init → develop → feature 브랜치)를 먼저 진행하세요.");
}

const branch = currentBranch(dir);
if (isMaintenanceBranch(branch)) {
  block(`'${branch}'는 하네스·문서 정비 브랜치라 코드 파일(${rel})을 편집할 수 없습니다. 코드는 단계 승인 후 feature/p{단계}- 브랜치에서 작업하세요.`);
}
if (!branch || PROTECTED_BRANCHES.includes(branch)) {
  block(`'${branch || "detached HEAD"}' 브랜치에서는 작업할 수 없습니다. develop에서 'feature/p{단계}-{기능}' 브랜치를 새로 만든 뒤 작업하세요.`);
}

const st = readPhase(dir);
if (st.status !== "in_progress") block(pendingMessage(dir, st));

process.exit(0);

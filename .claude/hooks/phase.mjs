// 단계 상태 CLI (Claude가 실행)
//   node .claude/hooks/phase.mjs status    현재 단계 출력
//   node .claude/hooks/phase.mjs complete  진행 중 단계를 닫고 다음 단계를 대기(pending)로 둔다
// 단계 시작(승인)은 사용자가 #승인 을 입력할 때 phase-prompt.mjs만 할 수 있다.
import { projectDir, readPhase, writePhase, phaseTitle, phaseCount, isRepo, currentBranch, git } from "./lib.mjs";

const dir = projectDir();
const cmd = process.argv[2] || "status";
const st = readPhase(dir);
st.history = st.history || [];
const label = (n) => `P${n}${phaseTitle(dir, n) ? ` (${phaseTitle(dir, n)})` : ""}`;

if (cmd === "status") {
  console.log(JSON.stringify({ phase: label(st.current), status: st.status, total: phaseCount(dir) }, null, 2));
  process.exit(0);
}

if (cmd === "complete") {
  if (st.status !== "in_progress") {
    console.error(`${label(st.current)}는 진행 중이 아니어서 완료할 수 없습니다 (상태: ${st.status}).`);
    process.exit(1);
  }
  if (isRepo(dir)) {
    const dirty = git(["status", "--porcelain"], dir);
    if (dirty) {
      console.error("커밋하지 않은 변경이 있습니다. 단계를 닫기 전에 /commit → /pr-merge를 끝내세요.");
      process.exit(1);
    }
    const branch = currentBranch(dir);
    if (branch && branch !== "develop") {
      console.error(`현재 브랜치가 '${branch}'입니다. 단계의 PR을 모두 develop에 머지한 뒤 develop을 최신으로 받아(checkout develop, pull) 완료하세요.`);
      process.exit(1);
    }
  }
  st.history.push({ at: new Date().toISOString(), event: "completed", phase: st.current });
  st.current += 1;
  st.status = "pending";
  writePhase(dir, st);
  console.log(
    `${label(st.current - 1)} 완료. 다음 단계 ${label(st.current)}는 승인 대기입니다.\n` +
      `지금 작업을 멈추고, 완료 내용과 다음 단계 계획을 사용자에게 보고한 뒤 진행 여부를 물어보세요. 사용자가 #승인 을 입력해야 진행할 수 있습니다.`,
  );
  process.exit(0);
}

console.error(`알 수 없는 명령: ${cmd} (status | complete)`);
process.exit(1);

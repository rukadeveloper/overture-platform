// UserPromptSubmit — 사용자만 단계를 승인하거나 되돌릴 수 있다.
//   #승인   : 대기(pending) 중인 단계를 시작한다
//   #재작업 : 직전 완료 단계를 다시 연다
//   #단계   : 현재 단계 상태를 보여준다
// stdout에 쓴 내용은 Claude의 컨텍스트로 들어간다.
import { readInput, projectDir, readPhase, writePhase, phaseTitle } from "./lib.mjs";

const input = await readInput();
const dir = projectDir(input);
const prompt = String(input.prompt || "");
const st = readPhase(dir);
st.history = st.history || [];
const label = (n) => `P${n}${phaseTitle(dir, n) ? ` (${phaseTitle(dir, n)})` : ""}`;
const now = new Date().toISOString();

if (prompt.includes("#승인")) {
  if (st.status === "pending") {
    st.status = "in_progress";
    st.history.push({ at: now, event: "approved", phase: st.current });
    writePhase(dir, st);
    console.log(`[오버추어 하네스] 사용자가 ${label(st.current)} 시작을 승인했습니다. 이 단계 범위 안에서만 작업하세요.`);
  } else {
    console.log(`[오버추어 하네스] ${label(st.current)}는 이미 진행 중입니다.`);
  }
} else if (prompt.includes("#재작업")) {
  if (st.status === "pending" && st.current > 0) {
    st.current -= 1;
    st.status = "in_progress";
    st.history.push({ at: now, event: "reopened", phase: st.current });
    writePhase(dir, st);
    console.log(`[오버추어 하네스] 사용자가 ${label(st.current)}를 다시 열었습니다. 요청받은 수정만 진행하세요.`);
  } else {
    console.log(`[오버추어 하네스] 다시 열 완료 단계가 없습니다. 현재 ${label(st.current)}, 상태 ${st.status}.`);
  }
} else if (prompt.includes("#단계")) {
  console.log(`[오버추어 하네스] 현재 ${label(st.current)}, 상태 ${st.status}.`);
}
process.exit(0);

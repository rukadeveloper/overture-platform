/**
 * kit 견본 — TextField, FormAlert, StatusRegion, 폼 안 Button loading. 서버 컴포넌트다(상호작용 없음).
 * - 값을 보여 주는 입력은 `value` + `readOnly`(onChange 없는 controlled 경고 방지 — TextField 주석).
 * - 견본의 제출 버튼은 `type="button"`이다. loading 버튼의 클릭 차단 핸들러는 onClick·submit일 때만 생기는데,
 *   서버 컴포넌트는 DOM 요소에 함수를 넘길 수 없다. 실제 폼(클라이언트 컴포넌트)은 `type="submit"`을 쓴다.
 * - 폼은 `<form noValidate>`만 둔다 — `action`은 쓰지 않는다(폼 규칙, form-rules.test.ts).
 */
import { Button } from "@/components/kit/Button";
import { FormAlert } from "@/components/kit/FormAlert";
import { StatusRegion } from "@/components/kit/StatusRegion";
import { TextField } from "@/components/kit/TextField";

const CAPTION = "font-mono text-caption text-muted-foreground";
const PANEL = "flex min-w-0 flex-col gap-4 rounded-md border border-border bg-surface p-4";
const GRID = "grid min-w-0 gap-4 md:grid-cols-2";

export function FormSamples() {
  return (
    <div className="flex flex-col gap-4">
      <div className={GRID}>
        <div className={PANEL}>
          <TextField id="kit-form-nickname" label="닉네임" name="nickname" autoComplete="nickname" />
          <p className={CAPTION}>기본 · 글자 16px(text-field) · 높이 48px</p>
        </div>
        <div className={PANEL}>
          <TextField
            id="kit-form-birth-year"
            label="태어난 해"
            name="birthYear"
            inputMode="numeric"
            autoComplete="bday-year"
            maxLength={4}
            description="숫자 4자리로 적어 주세요. 예: 2001"
          />
          <p className={CAPTION}>설명(aria-describedby)</p>
        </div>
        <div className={PANEL}>
          <TextField
            id="kit-form-error"
            label="닉네임"
            value="별"
            readOnly
            description="2~20자, 다른 분과 겹치지 않게"
            error="닉네임은 2자 이상이에요"
          />
          <p className={CAPTION}>오류 · aria-invalid · describedby = 오류 → 설명</p>
        </div>
        <div className={PANEL}>
          <TextField id="kit-form-disabled" label="닉네임" value="새벽별" readOnly disabled />
          <p className={CAPTION}>비활성(disabled)</p>
        </div>
      </div>

      <div className={PANEL}>
        <FormAlert title="저장하지 못했어요" description="연결이 잠시 끊겼어요. 입력한 내용은 그대로 있으니 다시 시도해 주세요." />
        <p className={CAPTION}>FormAlert · role=alert · 필드에 속하지 않는 오류</p>
      </div>

      <form noValidate aria-label="폼 견본" className={PANEL}>
        <TextField id="kit-form-submit" label="닉네임" value="새벽별" readOnly />
        <Button type="button" size="lg" loading className="w-full sm:w-auto sm:self-start">
          시작하기
        </Button>
        <StatusRegion message="닉네임을 저장하고 있어요" visible className="text-caption text-muted-foreground" />
        <p className={CAPTION}>
          제출 중 버튼 — aria-disabled·aria-busy(진짜 disabled가 아니라 포커스 유지) · StatusRegion(role=status, 문구만 교체)
        </p>
      </form>
    </div>
  );
}

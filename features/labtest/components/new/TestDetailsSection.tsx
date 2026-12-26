import { CharCount, FieldLabel } from "./FormBits";
import { ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";

export function TestDetailsSection({
  testName,
  testDescription,
  setTestName,
  setTestDescription,
}: {
  testName: string;
  testDescription: string;
  setTestName: (value: string) => void;
  setTestDescription: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <FieldLabel
          htmlFor="test-name"
          aside={<CharCount value={testName} max={100} />}
        >
          Nome
        </FieldLabel>
        <ToolInput
          id="test-name"
          type="text"
          className="h-9 text-sm w-full"
          placeholder="ex: Round completo — qualificatória"
          value={testName}
          maxLength={100}
          required
          autoComplete="off"
          onChange={(e) => setTestName(e.target.value)}
        />
      </div>

      <div>
        <FieldLabel
          htmlFor="test-description"
          aside={<CharCount value={testDescription} max={200} />}
        >
          Descrição{" "}
          <span className="font-normal text-base-content/45">(opcional)</span>
        </FieldLabel>
        <ToolTextarea
          id="test-description"
          rows={2}
          className="w-full resize-none"
          placeholder="ex: Testes antes da regional"
          value={testDescription}
          maxLength={200}
          onChange={(e) => setTestDescription(e.target.value)}
        />
      </div>
    </div>
  );
}

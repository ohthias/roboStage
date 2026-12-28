"use client";

import { ToolScope } from "@robostage/stageui";
import { CLASS_ROWS } from "../lib/game";
import { classId } from "../lib/progress";
import { TorqueGame } from "./TorqueGame";

export function ClassGame({ code, length }: { code: string; length: number }) {
  return (
    <ToolScope className="flex flex-col gap-4 bg-transparent">
      <p className="text-sm">
        {length} letras, {CLASS_ROWS} linhas. Palavra criada por quem enviou o link.
      </p>
      <TorqueGame puzzle={{ id: classId(code), title: "Torque da turma", url: `/torque/turma/${code}`, length, words: 1, rows: CLASS_ROWS, request: { turma: code } }} />
    </ToolScope>
  );
}

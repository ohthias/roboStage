"use client";

import { useState } from "react";
import { Tabs } from "@/components/stage";
import { CodeBlock } from "@/features/labtest/anatix/components/anatix-interactive";

type Line = Parameters<typeof CodeBlock>[0]["lines"][number];

/** Exemplos de código do Anatix nas abas da Stage UI. */
export function AnatixExamples({ examples }: { examples: { label: string; lines: Line[] }[] }) {
  const [active, setActive] = useState(examples[0]?.label ?? "");
  const current = examples.find((e) => e.label === active) ?? examples[0];
  return (
    <div className="min-w-0">
      <Tabs
        tone="primary"
        value={active}
        onChange={setActive}
        tabs={examples.map((e) => ({ value: e.label, label: e.label }))}
        className="w-full"
      />
      <div role="tabpanel" aria-label={current?.label} className="mt-3">
        {current && <CodeBlock key={current.label} lines={current.lines} />}
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/providers/ToastContext";
import { updateAgeBand } from "@/features/stagebook/actions/account";
import { FieldRow, SettingsGroup } from "@/features/stagebook/settings/components/settings-card";
import { AGE_BANDS, AGE_BAND_META, isAgeBand, type AgeBand } from "../lib/age";

export function AgeSection({ current }: { current: AgeBand | null }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [band, setBand] = useState(current);
  const [isPending, startTransition] = useTransition();

  function change(next: string) {
    if (!isAgeBand(next) || next === band) return;
    const previous = band;
    setBand(next);
    startTransition(async () => {
      const result = await updateAgeBand(next);
      if (!result.ok) {
        setBand(previous);
        addToast(result.error, "error");
        return;
      }
      addToast("Faixa de idade atualizada.", "success");
      router.refresh();
    });
  }

  return (
    <SettingsGroup title="Idade" description="Só guardamos a faixa. Ela liga as proteções para menores de 18 anos.">
      <FieldRow title="Faixa de idade" description="Ao mudar para menos de 18, convites de equipe e e-mails de novidades são desligados.">
        <select className="select w-full max-w-xs" aria-label="Faixa de idade" value={band ?? ""} disabled={isPending} onChange={(e) => change(e.target.value)}>
          {!band && <option value="">Escolha</option>}
          {AGE_BANDS.map((b) => (
            <option key={b} value={b}>
              {AGE_BAND_META[b].label}
            </option>
          ))}
        </select>
      </FieldRow>
    </SettingsGroup>
  );
}

import { FieldRow, SettingsGroup } from "@/features/stagebook/settings/components/settings-card";
import Link from "next/link";
import { textLink } from "@/components/kit/TextLink";
import { TRUST } from "@/features/trust/lib/catalog";
import { AGE_BAND_META, type AgeBand } from "../lib/age";

/** Só leitura: a faixa é respondida no cadastro e não muda pelas telas. */
export function AgeInfo({ current }: { current: AgeBand | null }) {
  if (!current) return null;
  return (
    <SettingsGroup title="Idade" description="Informada no cadastro. Ela liga as proteções para menores de 18 anos.">
      <FieldRow title="Faixa de idade" description={<>Não muda por aqui. Está errada ou você completou 18 anos? <Link href={TRUST.tab("pedidos")} className={textLink()}>Peça a correção</Link>.</>}>
        <p className="font-bold">{AGE_BAND_META[current].label}</p>
      </FieldRow>
    </SettingsGroup>
  );
}

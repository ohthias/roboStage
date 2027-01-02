// ---------------------------------------------------------------------------
// /dashboard/labtest/[id]/edit
// Edita os dados de organização, as metas e o estado do teste. A configuração
// (modo, protocolo, missões, parâmetros) não muda aqui, para não invalidar
// execuções registradas: ela aparece só para leitura.
// ---------------------------------------------------------------------------

import { unavailable } from "@/features/account/components/UnavailableArea";
import { notFound } from "next/navigation";
import { getResourceTags } from "@/features/stagebook/actions/tags";
import { getResourceMilestone } from "@/features/stagebook/actions/milestones";
import { getModeMeta, summarizeConfig } from "@/features/labtest/lib/catalog";
import { getTestEditData } from "@/features/labtest/actions/labtest";
import { editablePlan, lockedConfigFacts } from "@/features/labtest/lib/edit-plan";
import { EditTestForm } from "@/features/labtest/components/edit/edit-form";

export const metadata = { title: "Editar teste · LabTest" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditTestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const blocked = await unavailable("labtest");
  if (blocked) return blocked;

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const data = await getTestEditData(id);
  if (!data) notFound();

  // Etiquetas falhando não podem impedir a edição dos outros dados.
  const [tags, milestone] = await Promise.all([
    getResourceTags("labtest", id).catch(() => []),
    getResourceMilestone("labtest", id).catch(() => null),
  ]);

  const { test, folders, stats, otherNames } = data;
  const configSummary = summarizeConfig(test.mode, test.config);

  return (
    <EditTestForm
      test={{
        id: test.id,
        name: test.name,
        description: test.description,
        folderId: test.folderId,
        season: test.season,
        status: test.status,
        completedAt: test.completedAt?.toISOString() ?? null,
        reopenedAt: test.reopenedAt?.toISOString() ?? null,
        createdAt: test.createdAt,
        modeLabel: getModeMeta(test.mode).label,
        configSummary,
      }}
      folders={folders}
      initialTags={tags}
      initialMilestone={milestone}
      stats={stats}
      otherNames={otherNames}
      plan={editablePlan(test.mode, test.config)}
      lockedFacts={lockedConfigFacts(test.mode, test.config, configSummary)}
    />
  );
}

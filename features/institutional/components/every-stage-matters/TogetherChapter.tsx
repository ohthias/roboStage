import { ECOSYSTEM_MESSAGE } from "@/features/institutional/lib/every-stage-matters";
import { Chapter } from "./Chapter";
import { EcosystemConnections } from "./EcosystemConnections";

/**
 * Capítulo 04 · Juntos. As vertentes do RoboStage e as etapas que cada uma
 * apoia (EcosystemConnections). O fechamento (ManifestoClosing) vem logo
 * depois, como o fim da história.
 */
export function TogetherChapter() {
  return (
    <Chapter id="juntos" tone="muted">
      <div id="ecossistema" className="scroll-mt-28">
        <EcosystemConnections />
      </div>
      <p className="mt-14 max-w-3xl border-l-4 border-primary pl-6 text-xl font-bold leading-snug sm:text-2xl">{ECOSYSTEM_MESSAGE}</p>
    </Chapter>
  );
}

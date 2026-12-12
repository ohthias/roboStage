import { StageLoader } from "@/components/stage";

/**
 * Entrada na área logada (vindo do site, do login ou do onboarding).
 *
 * O layout do dashboard monta o menu lateral com várias consultas antes de
 * qualquer coisa aparecer. Sem esta tela, o clique em "Dashboard" deixava a
 * página antiga parada por alguns segundos e parecia que o site tinha travado.
 * O motion (StageLoader) é só CSS: aparece no primeiro byte, sem esperar JS.
 */
export default function ProtectedLoading() {
  return (
    <StageLoader
      kicker="Dashboard"
      title="Abrindo seu dashboard no"
      messages={["Carregando suas equipes…", "Buscando notificações…", "Organizando seus atalhos…"]}
      marquee={["Treine", "Pontue", "Analise", "Organize", "Evolua"]}
      label="Abrindo seu dashboard"
      badge="Já vai!"
    />
  );
}

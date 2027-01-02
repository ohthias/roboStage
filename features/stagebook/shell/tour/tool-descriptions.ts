/**
 * O que cada ferramenta do painel é, em uma frase: página de ferramentas e tour.
 * Chave = href do item em nav-model.ts. As páginas da competição
 * (/fll/score, /obr/timers…) são reconhecidas pelo fim do caminho.
 * Ferramenta nova sem frase aqui aparece só com o nome
 * (o teste dashboard-tour.test.ts avisa).
 */
import type { NavItem } from "../nav-model";

const BY_HREF: Record<string, string> = {
  "/dashboard/engrena/projetos":
    "junta páginas, quadros, testes, eventos e metas de uma mesma iniciativa, sem copiar nada.",
  "/dashboard/documents": "páginas e pastas da equipe, com blocos que trazem testes, metas e projetos para o texto.",
  "/dashboard/thinklab": "fluxogramas, gráficos e desenhos que entram nas páginas, nos projetos e nos slides.",
  "/dashboard/engrena/acervo":
    "imagens, vídeos, PDFs, código e modelos 3D de todas as ferramentas em um lugar, mostrando onde cada um é usado.",
  "/dashboard/kanban": "quadros de cards com responsável, prazo, subtarefas e dependências.",
  "/dashboard/engrena/tarefas": "tudo o que está com você, de todos os quadros, em ordem de prazo.",
  "/dashboard/calendar": "treinos, reuniões, prazos e competições, com lembretes e eventos que se repetem.",
  "/news?categoria=eventos#lista": "torneios, etapas e prazos de inscrição das ligas, para colocar no seu calendário.",
  "/dashboard/labels": "um catálogo único para o painel todo: as tags dizem do que um item trata, e as metas, para onde ele leva.",
  "/dashboard/engrena/ciclos":
    "fases da equipe, como a preparação para o regional, com objetivo, progresso e retrospectiva.",
  "/dashboard/engrena/trama": "mapa de como ideias, testes, tarefas e decisões se ligam.",
  "/dashboard/engrena/rastro": "linha do tempo do trabalho, para entender o que foi feito, como e por quê.",
  "/dashboard/engrena/decisoes": "registros de decisão: o contexto, as alternativas, o que foi escolhido e por quê.",
  "/dashboard/team": "membros, funções e atividade da equipe.",
  "/dashboard/engrena/notificacoes": "menções, pedidos de revisão e avisos, com filtros e tipos que você pode silenciar.",
  "/dashboard/labtest":
    "testes do robô: escolha um modo, registre cada execução e acompanhe a evolução.",
  "/dashboard/labtest/anatix": "a telemetria do robô: sensores, motores e estados ao vivo, com cada sessão guardada para comparar.",
  "/dashboard/quickbrick":
    "o caderno do robô: cada versão com fotos e anotações, o projeto 3D do Studio 2.0 e as estratégias, riscos e missões.",
  "/dashboard/ensino/provas": "provas com código para a turma ou direto para a equipe, com correção na hora e resultado por aluno, questão e tema.",
  "/dashboard/ensino/simulados": "simulados prontos da OBR Teórica ou montados por você, com várias tentativas.",
  "/dashboard/ensino/questoes": "as suas questões, com gabarito, para usar em quantas provas quiser.",
  "/dashboard/ensino/planos": "monte a aula com momentos prontos, organize por turma e data, dê no telão e publique para a turma.",
  "/dashboard/minhas-provas": "as provas da sua equipe, o que você começou e os resultados liberados. Aqui também entra o código do professor.",
  "/dashboard/diario": "o registro do dia: o que você fez, resolveu e aprendeu, em branco ou a partir de um template.",
  "/dashboard/leagues": "as competições de que você participa ou acompanha e o que cada liga libera nas ferramentas.",
  "/news": "notícias, eventos, tutoriais e histórias das competições e do RoboStage.",
};

export function describeTool(item: NavItem): string | null {
  if (item.external) {
    return item.label === "ShowLive" ? "a plataforma de eventos ao vivo do RoboStage. Abre em outra aba." : null;
  }
  if (BY_HREF[item.href]) return BY_HREF[item.href];
  // Legado: /dashboard/team/<id>?tab=legado
  if (item.href.includes("tab=legado")) {
    return "o que a equipe aprendeu e construiu, guardado para as próximas temporadas.";
  }
  // Páginas da competição: /fll, /fll/score, /obr/timers, /fll/rubric, /obr/artistica/rubric, /ftc/arena
  if (/^\/(fll|ftc|obr|wro|frc)$/.test(item.href)) return "regras, temporada e recursos da competição.";
  if (item.href.endsWith("/score")) return "calcula a pontuação de uma partida, missão por missão.";
  if (item.href.endsWith("/timers")) return "cronômetros de partida para treinos e eventos.";
  if (item.href.endsWith("/rubric")) return "as rubricas de avaliação dos juízes, para preencher e exportar.";
  if (item.href.endsWith("/artistica")) return "fichas, ensaios e cronograma da OBR Artística.";
  if (item.href.endsWith("/docs")) return "manuais, regras e documentos oficiais da temporada.";
  if (item.href.endsWith("/arena")) return "a arena e as regras da temporada.";
  return null;
}

# Arquitetura

```
app/            só rotas, layouts e route handlers finos
components/
  stage/        Stage UI: única fonte de UI genérica
  layout/       Navbar, Footer, Header, Breadcrumbs, PageHero, Hero
  providers/    Toast, Confirm, Theme, Clerk (AppProviders em app/layout.tsx)
features/       uma pasta por funcionalidade
lib/            transversal, sem regra de nenhuma funcionalidade
types/          só global: *.d.ts e League/Season (types/league.ts)
data/           JSON de origem, fora do public
db/             schema e cliente Drizzle
public/         arquivos servidos como estão (ver public/README.md)
```

## app/

Só `page.tsx`, `layout.tsx`, `route.ts`, `loading.tsx`, `error.tsx`, `not-found.tsx`.
Componente, action, constante ou hook de uma rota vai para `features/<funcionalidade>/`.

## features/

```
features/
  leagues/
    fll/ obr/ ftc/     home, docs, guias, confere-ai, partiu-mesa, scouting FTC…
    shared/            CompetitionSections, DocsSearch, navigation, routes, competicoes
  scoring/             scores.ts, mission-scoring.ts, useScoreCalculator, FormMission, future-edition
  quickbrick/<tool>/   arena-builder, estrategia, heatmap, notebook, swot… (+ shared/)
  labtest/             inclui anatix/
  stagebook/           editor, documents, folders, kanban, journal, calendar, team, settings, shell
  thinklab/ showlive/ timers/ flashqa/ empathy-map/ rubric/
  institutional/       news, roboticar, páginas de produto, licenças, changelog
  home/                home do site + dashboard/ (home logada por persona)
  onboarding/
```

Dentro de uma funcionalidade (ou subpasta, como `quickbrick/heatmap/`):

| Pasta/arquivo | O quê |
|---|---|
| `components/` | React |
| `hooks/` | hooks da funcionalidade |
| `lib/` | lógica sem JSX, storage, queries |
| `actions/` ou `actions.ts` | server actions (`"use server"`) |
| `types.ts` ou `types/` | tipos da funcionalidade |

Regras:

- Funcionalidade não importa de dentro de outra se der para evitar. Se duas precisam, a peça sobe:
  UI genérica → `components/stage/`, lógica sem regra de negócio → `lib/`.
- `stagebook/` é o espaço logado (dashboard). Ferramentas com página própria (labtest, quickbrick,
  thinklab, showlive) ficam na própria pasta, mesmo quando abertas pelo dashboard.

## LabTest (`features/labtest/`)

Três modos para o usuário: **Competitivo**, **CalibraBot** e **Personalizado** (`modes/`). No banco o
Competitivo continua com o valor legado `runs` do enum `test_mode` (IDs, links e `?modo=runs` seguem
valendo; a URL nova é `?modo=competitivo`).

| Camada | Pasta | O quê |
|---|---|---|
| Core | `core/` | contratos (`types.ts`), estatística (`statistics.ts`), validação em runtime (`validation.ts`) |
| Engines | `engines/` | motores reutilizáveis (mission, navigation, mechanism, cycle, performance, rubric, match) e as partes estruturadas de uma tentativa (missões, eventos, cenas, ciclos, participantes, contadores) |
| Protocols | `protocols/` | modelos de protocolo, métricas e o runtime (config ↔ registry, validação de tentativas, achatamento para as telas genéricas) |
| Competitions | `competitions/` | `registry.ts` (competições, modalidades, protocolos, regulamentos) e uma pasta por competição |
| Analytics | `analytics/` | indicadores universais e do protocolo, metas, versões, gargalos, agrupamentos |

- Teste de protocolo: `tests.config = { protocol: {id, version}, competition, ruleset, settings, goals, objective, conditions, catalog?, sources?, compare? }` (`tests.season` fica `null`);
  tentativa em `test_executions.results.protocol`, validada no servidor (`parseProtocolRecord`), placar recalculado.
- Testes antigos (FLL por missões, Future Edition, rodada OBR) não mudam: `resolveTestProtocol` dá a eles o
  protocolo equivalente (`legacy`), e criação/execução/análise seguem nos componentes de antes.
- Versões do experimento e conclusões: tabelas `test_versions` e `test_conclusions`; cada execução guarda
  `version_id` (versão vigente no lançamento). Migração: `drizzle/0015_labtest_competitive.sql` (também cria `test_links`; só adições).
- **Competição nova** (FRC, WRO…): pasta em `competitions/<id>/`, entrada em `COMPETITIONS` e, se houver
  partida, o regulamento em `RULESETS`. Não registre competição sem protocolo funcional. Ids de protocolo
  (`<competição>.<modalidade>.<protocolo>`) nunca mudam; mudança de regra = nova `version`.
- Integrações ativas e contratos futuros: `integrations/index.ts` (só as "active" aparecem na interface).

**Separação Competitivo × CalibraBot.** O Competitivo mede o que vale na competição (missão, saída,
round, ensaio, partida, estratégia). Estudo técnico isolado (garra, sensor, seguidor de linha) é do
CalibraBot. Protocolo que deixou de fazer sentido não é apagado: `status: "deprecated"` com
`deprecated: { reason, replacement?, calibrabot? }`. Some da criação, mas testes e tentativas antigas
continuam abrindo, executando e entrando na análise (`buildProtocolConfig(…, { allowDeprecated })` só em
testes e migrações). O vínculo "teste → falha → estudo" fica em `test_links` (`actions/links.ts`).

**Catálogos oficiais, sem cópia no código.** Protocolos com `catalog` leem as missões do mesmo arquivo
do pontuador — FLL Challenge: `data/leagues/fll/seasons/*.json`; Future Edition:
`data/leagues/fll/future-edition.json` (nunca um no lugar do outro). Na criação,
`competitions/fll/catalog.server.ts` copia só as missões escolhidas para `config.catalog`
(`{ source, season, hash, takenAt, missions }`); a tentativa é pontuada no servidor por esse snapshot
(`scoreSnapshotMission`) e guarda `rules: { season, hash }`. Mudar o JSON depois não altera o histórico.
Não edite os arquivos de missão para o LabTest: adapte em `competitions/fll/catalog.ts`.

**Integrações por referência + snapshot.** `config.sources` guarda `{ tool, id, name, updatedAt, summary }`
de projetos do Criador de cenas, Design de palcos e Estratégia da Aliança (lidos no navegador por
`integrations/local-projects.ts`, que usa o storage das próprias ferramentas), e as listas importadas viram
`settings` do teste. Sem esses projetos, tudo se cadastra à mão. O Cycle Test entra pelo relógio
compartilhado (`features/leagues/ftc/cycle-test/lib/session.ts`) e pela importação de sessões.

**Execução.** `components/protocol/ProtocolExecution.tsx` monta a tela pelo protocolo:
missões (rápido/detalhado, reaproveitando os controles do pontuador), roteiro de cenas ao vivo,
marcação rápida de acontecimentos (`ok | early | late | missed | wrong`), contadores do TeleOp,
botões do treino de objetivos, cronômetro por fases do regulamento, cooperação por participante.
Desfazer (Ctrl+Z), atalhos (S/P/F, Ctrl+Enter) e `clientKey` por tentativa: o servidor recusa salvar a
mesma tentativa duas vezes.

**Análise.** Sem dado ≠ zero; métricas de dispersão/confiabilidade só com amostra mínima
(`minSampleOf`, padrão 3); qualitativas (`qualitative: true`) aparecem separadas e nunca como nota
oficial. Protocolos `compares` (Comparação de estratégias) não têm tentativas: agrupam testes do mesmo
espaço e modalidade (`actions/compare.ts`, `analytics/compare.ts`) e mostram planejado × observado com n.

**Bibliotecas do CalibraBot por liga.** `lib/calibra-libraries.ts` reúne os testes prontos de componente
de cada liga: FLL Challenge, Kit Ciência e IA (Future Edition), OBR Resgate, OBR Artística e FTC. Cada teste
tem `grupo`, `comoMedir`, `repeticoes`, `bomSinal` e medições (`menorMelhor` para erros e desvios; `calc` para
campos calculados — formatos em `lib/calc.ts`). Só aparecem as bibliotecas das ligas do usuário
(`librariesFor` + `modalitiesForLeague`), e o servidor confere a liga. O teste criado guarda uma cópia
(`config.tipo = "biblioteca"`), então mudar a biblioteca não altera testes existentes; ids de teste e de
medição não mudam. Testes antigos `tipo: "obr"` e `"kit-ia"` continuam valendo (`obr-presets.ts` é atalho
para a biblioteca `obr-resgate`). Link direto: `/dashboard/labtest/new?modo=calibrabot&biblioteca=<id>&teste=<id>`
(`calibrabotHref`), usado pelas falhas da OBR Resgate e pelos protocolos técnicos descontinuados.

**Modo Personalizado.** Parâmetros de 5 tipos (número, duração em segundos com cronômetro na execução,
sim/não, lista de opções, texto), com unidade, meta e "menor é melhor" (`config.parametros[]`:
`nome`, `rotulo`, `tipo`, `min`/`max`, `unidade`, `meta`, `menorMelhor`, `opcoes`). Até 15 parâmetros.
Modelos prontos em `lib/custom-templates.ts`; "copiar de outro teste" usa `actions/custom.ts`
(`draftFromConfig`, sem campos calculados). Na execução, o servidor confere o tipo de cada valor de
`parametros` (lista só aceita as opções; número respeita mín/máx).

**Página do teste (painéis).** As abas mudam conforme o modo e a competição (`tabsFor` em
`app/(protected)/dashboard/labtest/[id]/page.tsx`): Análise, a aba de foco (Missões, Partidas, Pista,
Apresentação, Partida, Calibração ou Parâmetros), Destaques, Meu painel, Execuções e Versões; comparações de
estratégia só têm Comparação e Versões.
- Foco: `lib/test-focus.ts` (`resolveFocus`, `summarizeFocus`, `focusWidgets`, `focusPresets`) +
  `components/view/FocusPanel.tsx`.
- Destaques: `lib/highlights.ts` (recordes, momentos, melhor execução) + `components/view/HighlightsPanel.tsx`;
  as estrelas da equipe ficam no estado da visão (navegador).
- Meu painel: `components/view/PanelLibrary.tsx`. Guarda vários painéis por teste (`ViewState.panels`) e
  modelos por competição no localStorage (`labtest:panel-templates:<foco>`), além dos painéis prontos da
  competição.
- Os campos de protocolo (`protocolFieldDefinitions`) levam a direção do indicador, "%" nas taxas e as metas
  da criação.

**Ligas da conta no Competitivo.** `competitions/access.ts` (puro) + `access.server.ts`
(`getCompetitiveAccess`). Só aparecem as modalidades das ligas ativas em Ligas e Competições
(`user_league_interests`). Quem participa (`relationType = "participante"`) vê todos os protocolos; quem só
acompanha (`"interessado"`) vê os de `FOLLOWER_PROTOCOLS`, e os demais aparecem bloqueados com o convite
para marcar participação. O servidor confere a mesma regra ao criar teste (`assertCompetitiveAccess`,
inclusive nos rounds dos fluxos antigos). Testes que já existem continuam abrindo e recebendo execuções.
O reconhecimento das ligas (`modalitiesForLeague`) ignora espaços/tabulações e separa OBR Resgate de
OBR Artística quando são ligas diferentes.

**Interface.** O que o usuário vê sai de `components/competitive/presentation.ts` (categoria, chamada de
treino, indicadores principais). Motor, adaptador e schema não aparecem na tela.

## lib/

| Arquivo | O quê |
|---|---|
| `data/static-data.ts` | catálogo de missões, Future Edition e tools-about (`server-only`) |
| `data/missions-client.ts` | o mesmo no navegador, via `/api/data/*` e imports sob demanda |
| `assets.ts` | `asset("/images/...")` tipado com `assets-manifest.ts` (gerado: `npm run data:assets`) |
| `r2.ts`, `audio.ts`, `format.ts`, `action-result.ts` | utilitários |
| `hooks/` | `use-mobile`, `useUndoable`, `useChangeNotifier` |

## data/

```
data/
  leagues/fll/seasons/<temporada>.json   missões oficiais por temporada
  leagues/fll/future-edition.json
  leagues/fll/mission-guide/<temporada>.json
  leagues/obr/confere-ai.json
  docs/<liga>.json                       documentos oficiais por liga
  tools-about.json
  confere-ai.json                        checklist FLL
```

Sempre importado (`import x from "@/data/..."` ou `import()` sob demanda), nunca lido por URL.
Temporada nova: crie `seasons/<temporada>.json`, inclua em `MISSIONS_CATALOG`
(`lib/data/static-data.ts`) e em `SEASON_ORDER` (`scripts/generate-mission-images.mjs`),
depois rode `npm run data:mission-images`.

## Rotas

Fonte única: `features/leagues/shared/lib/routes.ts`. Dela saem o `app/sitemap.ts`, o `proxy.ts`
(quem precisa de login) e as guardas de rota das competições. O teste `tests/routes.test.ts`
confere o registro contra as pastas do `app/` e falha se algo divergir.

**Página nova em `app/(public)/[competicao]/`:**

1. Registre o caminho em `COMPETITION_ROUTES`, com as competições que a aceitam (`leagues`) e as
   regras dos segmentos dinâmicos (`params`: lista fechada, função por competição ou `"any"`
   quando a própria página valida). `noindex: true` tira do sitemap (redirecionamentos,
   parâmetros livres).
2. Se a página não existir em todas as competições ou tiver parâmetro com lista fechada, ponha
   a guarda num `layout.tsx` da pasta:
   ```ts
   import { competitionRouteLayout } from "@/features/leagues/shared/lib/route-guard";
   export default competitionRouteLayout("quickbrick/heatmap");
   ```
   As pastas `(fll)`, `(ftc)` e `(obr)` já têm `leagueOnlyLayout("<liga>")`. A guarda fica no
   layout porque boa parte das páginas é `"use client"` e não consegue responder 404 antes de
   renderizar: sem ela, `/obr/<página-da-fll>` abria com status 200 e o conteúdo errado (soft 404).
3. `npm test`: o teste acusa página sem registro, registro sem página, rota restrita sem guarda,
   URL do sitemap sem página e `href` escrito no código que leva a lugar nenhum.

**Login:** `requiresAuth()` exige sessão só em `/dashboard` e nas APIs fora de
`PUBLIC_API_PREFIXES`. O resto do site é público, e endereços que não existem caem no 404 com
status 404 (antes iam para o `/sign-in`).

**Chave de competição:** use `isCompetitionKey()` (ou `Object.prototype.hasOwnProperty.call`),
nunca `chave in OBJETO` nem `OBJETO[chave]` para validar: `"constructor" in {}` é `true`.

**Páginas de erro:** `app/not-found.tsx` (site), `app/(public)/[competicao]/not-found.tsx`
(dentro do layout da competição) e `app/(protected)/dashboard/not-found.tsx` (com a barra
lateral; `dashboard/[...rest]` encaminha URLs desconhecidas do painel para ele). As três usam
`components/layout/NotFoundView.tsx`.

**Endereços antigos:** redirecionamentos permanentes ficam em `next.config.ts` (`redirects()`).

## Desempenho

A Stage UI tem um **modo leve** para aparelhos com pouca potência (`<html data-perf="lite">`,
decidido no `<head>` antes da primeira pintura). Regras e API em `components/stage/README.md`
(seção "Modo leve"). Em resumo:

- efeito caro novo (filtro, desfoque, `mix-blend-mode`, animação em laço, medição na rolagem):
  desligue com `perf-lite:` no CSS ou `useLowPower()` no JS;
- links em páginas longas: `import Link from "@/components/stage/core/StageLink"`, que não
  pré-carrega no modo leve;
- animação em laço fora da Stage UI: pause fora da tela (`useInView({ once: false })` ou
  `usePauseOffscreen()`) e com a aba escondida;
- não importe `package.json` em componentes que possam ir para o navegador (o arquivo inteiro vai junto): a versão está em `process.env.NEXT_PUBLIC_APP_VERSION`.

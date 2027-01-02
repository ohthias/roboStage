# Arquitetura

```
app/            só rotas, layouts e route handlers finos
components/
  kit/          complementos do kit ferramenta (o que a Stage UI ainda não tem)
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
  emotions/            Faz Parte: conteúdo, relatos (moderação), reflexões privadas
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
  UI genérica → Stage UI (pacote `@robostage/stageui`), lógica sem regra de negócio → `lib/`.
- `stagebook/` é o espaço logado (dashboard). Ferramentas com página própria (labtest, quickbrick,
  thinklab, showlive) ficam na própria pasta, mesmo quando abertas pelo dashboard.

## Interface: Stage UI

Toda a interface sai do pacote [`@robostage/stageui`](https://www.npmjs.com/package/@robostage/stageui)
(com `framer-motion` e `lucide-react`). O `app/globals.css` importa `@robostage/stageui/styles.css`.

| Onde | Use |
|---|---|
| Páginas públicas, home, boas-vindas | `Button`, `ButtonLink`, `Card`, `Section`, stickers |
| Telas de trabalho (LabTest, QuickBrick, Engrena, equipes, configurações) | kit ferramenta: `ToolButton`, `IconButton`, `ToolInput`, `Segmented`, `ToolTabs`, `ToolDialog`, `InlineAlert`, `ToolBadge` |
| O que o kit ainda não tem | `components/kit`: `ToolSelectBox`, `ToolTextarea`, `ToolCheckbox`, `ToolToggle`, `ToolTable`, `ToolTag`, `ToolSpinner`… |
| Link de texto (frase, lista, "ver mais") | `TextLink` ou `textLink()` de `components/kit/TextLink`; de fora do site já abre em nova aba, com aviso |
| Link, `<summary>` ou `<label>` com cara de botão | `toolButton({ variant, size })` de `components/kit` |

Não escreva `btn`, `input`, `select`, `badge`, `alert`, `modal`, `tabs` ou `card` do daisyUI no
`className`: o teste `tests/stage-ui-usage.test.ts` acusa. Constantes de status guardam o tom
(`tone: "success"`), não a classe. Continuam liberados `tooltip`, `skeleton` e a mecânica do `dropdown`.

Versão nova da biblioteca: `npm install @robostage/stageui@latest`.

## Bancada (dashboard)

`/dashboard` é a bancada: um fio de trabalho no topo e blocos embaixo. Tudo parte do perfil.

| Onde | O quê |
|---|---|
| `features/bench/lib/profile.ts` | perfis, funções, ferramentas à mão, blocos e as regras de ligar e desligar |
| `features/bench/lib/thread.ts` | os fios (teste, aula, evento, liga, caderno, projeto): cada etapa e a ação que leva à próxima |
| `features/bench/actions.ts` | o que cria a etapa seguinte já preenchida e ligada (tarefa, página, quadro) |
| `features/bench/components/blocks.tsx` | um componente por bloco |
| `features/stagebook/shell/nav-model.ts` | catálogo das ferramentas por finalidade; a barra e `/dashboard/ferramentas` leem daqui |
| `components/kit/ToolPage.tsx` | cabeçalho de toda ferramenta: `ToolHeader`, `ToolFact`, `ToolNav` |

- A função principal vem de `users.personaType` e não se troca na bancada. As outras funções ligam e desligam
  em "Organizar a bancada" e ficam em `user_preferences.bancada_layout`, por perfil.
- Função não dá acesso: quem decide é `accountCapabilities`.
- Função nova: id em `FUNCTION_IDS`, entrada em `FUNCTIONS` e os perfis que podem ligar em `PROFILES`.
- Cor cheia, malha e fita ficam só no fio do topo. O resto usa linha e texto.

## Datas, calendário, tags e metas

**Dia e hora** passam por `lib/day.ts`, em Brasília. O servidor roda em UTC: `new Date().getDate()` e
`toLocaleDateString` sem `timeZone` erram o dia. Três tipos de valor: hora marcada (`dayKey`), dia inteiro
(`floatingDay`) e prazo de tarefa ou meta (`dueDay`, `dueIn`, `isLate`; no SQL, `lateBefore()`).

| Onde | O quê |
|---|---|
| `calendar/lib/events.server.ts` | `eventsBetween` e `upcomingEvents`: toda lista de eventos sai daqui, com as séries abertas |
| `calendar/lib/recurrence.ts` | regra da série; `except` guarda os dias tirados |
| `calendar/lib/layout.ts` | faixas do mês e colunas da grade de horas |
| `calendar/actions.ts` | `updateEvent`, `moveEvent` e `deleteEvent` recebem `{ occurrence, scope: "one" \| "following" \| "all" }` |
| `lib/label-items.server.ts` | tudo o que leva uma tag ou uma meta |

- Ferramenta nova com tag e meta: adaptador em `labels-core.ts`, linha em `PLACES` (`label-items.server.ts`) e a tabela em `mergeTags`.
- Vista, dia, tag e meta do calendário ficam no endereço: `/dashboard/calendar?view=&date=&tag=&meta=&evento=`.

## QuickBrick Studio (caderno do robô)

O perfil da liga (`quickbrickProfile` em `features/stagebook/lib/league-features.ts`: `fll`, `ftc`, `obr-resgate`, `obr-artistica`, `geral`) decide os diagramas e as temporadas, em `notebook/lib/notebook-profiles.ts`.

Para criar um diagrama:

1. A lógica em `features/quickbrick/robot-diagrams/lib/<nome>.ts`: `sanitize…` (aceita qualquer lixo e, aplicada duas vezes, dá o mesmo resultado), contas, avisos e `summarize…`. Regra de competição não se copia: importe de `features/leagues/`.
2. Registre em `DIAGRAM_KINDS`, `DIAGRAM_META`, `DiagramData` e `summarizeDiagram` (`notebook.ts`), em `SANITIZE` (`robot-diagrams/lib/index.ts`), no perfil e em `diagram-icon.tsx`.
3. A visualização só de leitura em `diagram-views.tsx` ou `league-views.tsx`: ela serve à impressão, aos Documentos e ao dossiê (`/dashboard/quickbrick/[id]/dossie`).
4. O editor em `robot-diagrams/components/`, com `EditorLayout` e `useDiagram`, e o caso em `DiagramEditor.tsx`.

`saveDiagram` recebe a versão de onde a tela partiu (`updatedAt`). Se outra pessoa salvou antes, devolve `conflict` e não grava. `updatedAt` do diagrama marca o conteúdo: renomear não mexe nele.

## Robô universal do QuickBrick

Um robô criado em `/obr/quickbrick/criador-de-robos` serve em todas as ferramentas.

| Onde | O quê |
|---|---|
| `features/quickbrick/shared/lib/robot-core/` | contrato `RobotSpec` (mm, versionado), validação, medidas, modelos prontos, conferência e biblioteca do navegador |
| `shared/lib/stage3d/robot.ts` | o robô em 3D, no mesmo motor dos palcos |
| `robot-core/catalog.ts` e `lego-parts.ts` | catálogo de peças reais: medida, peso, ligação, e o que vem no conjunto SPIKE Prime 45678 |
| `robot-core/assembly.ts` | robô montado com peças: posição, montagem automática, conferência das ligações; `deriveRobot` tira das peças as medidas do `RobotSpec` |
| `shared/lib/stage3d/parts.ts` | desenha as peças: malha LEGO (`part-meshes.ts`), ficha da eletrônica (`electronics.ts` + `solids.ts`) ou desenho simples |
| `shared/components/stage/RobotArt.tsx` e `RobotPicker.tsx` | o robô visto de cima e a escolha de robô para qualquer ferramenta |
| `robot-core/bench.ts` e `slope.ts` | a bancada do Criador de Robôs: arrastar, encaixar, espelhar, passo a passo, contagem de peças e inclinação máxima |
| `robot-core/wiring.ts` | mapa de pinos das placas, terminais de cada peça, ligação automática, conferência dos fios e o programa inicial em C++ |
| `robot-core/pins.ts` | o que cada pino aciona ou lê (`PinBoard`): o teste na mesa e o simulador usam a mesma conta |
| `robot-core/engineering.ts` | folga até tombar, força da garra, peso por peça e parafusos estimados |
| `robot-core/custom.ts` | peças por medidas: a referência (`meu:chapa:w=80;l=120`) guarda tudo, então a peça viaja com o robô sem cadastro |
| `robot-core/plate.ts` e `robot-builder/components/PlateEditor.tsx` | chapa livre (`meu:placa:…`): contorno, furos, aberturas, ferramentas automáticas, andares e conferência. `cable: true` na abertura deixa o fio passar |
| `robot-core/designs.ts` e `templates.ts` | os robôs base, montados com peças. Sem three: telas leves usam. Mexeu nas medidas, rode `tests/obr-sim-run` (os exemplos do simulador dependem delas) |
| `robot-core/studio-import.ts` | abre LDraw. `ldraw-origins.json` diz a origem de cada desenho e é gerado por `scripts/lego-meshes.py` |
| `stage3d/flat.ts` | contorno único de cada chapa, usado na tela, no laser e na impressora; `plateMounts` calcula os furos pelo que está montado nela |
| `stage3d/{wires,connectors,spots}.ts` | de onde sai e aonde chega cada fio, o conector de cada ponta e o caminho em feixe. Peça nova com pinos próprios entra em `PINS` |
| `stage3d/cut-files.ts` e `robot-files.ts` | DXF R12 e SVG em mm (camadas CORTE e MARCA), folha de corte, e a lista de partes do robô com STL, 3MF, GLB e OBJ |
| `stage3d/{grippers,custom-parts,wires,print-files}.ts` | garras com mecanismo, peças próprias, fios e STL/3MF. Constantes comuns ficam em `shapes.ts`, sem imports internos: importação circular as deixa `NaN` |
| `features/quickbrick/room/` | sala da equipe: um lugar por parte, versão por parte e consulta a cada 4 s. O servidor recusa quem não está no lugar ou partiu de versão velha |
| `app/api/quickbrick/abrir` | abre o `.io` no servidor, porque a senha do formato não vai ao navegador; não guarda nada |
| `arena-builder/lib/arena-stage.ts` | arena do Resgate → `StageSpec`, para abrir no 3D |
| `shared/lib/stage3d/arena-props.ts` | os elementos da arena com o material do manual (tijolo, passagem, lombada, pilar, vítimas) |

**Andares da arena** (`arena-builder/lib/elevation.ts`): ninguém grava altura. Ela sai do trajeto: cada
ladrilho de rampa vale `STEP_MM`, e `Tile.over` guarda o ladrilho que passa por cima. Quem percorre a linha
usa `arenaGraph().neighbor`, nunca a grade direto, senão troca de andar no cruzamento.

**Criador de Arenas** (`arena-builder/`): `lib/trace.ts` transforma o arraste em retas, curvas e cruzamentos;
`lib/variation.ts` sorteia outra arena com a mesma pontuação; `lib/materials.ts` monta a folha de montagem.
`Project.stage` diz se vale a regra da Nacional. Impressão usa `components/kit/PrintSheet.tsx`.

**Nacional do Resgate** (`obr-resgate/lib/`): `national-score.ts` e `round-plan.ts` alimentam os diagramas
`nota-nacional` e `plano-rodada`. Os pontos continuam vindo de `rules-2026.ts` e `score.ts`.

- No robô, x é a direita e y é a frente; `toWorld()` leva para o palco ou a arena. Não refaça essa conta.
- Cada cena, palco ou arena guarda uma **cópia** do robô. Se o original mudar, o `RobotPicker` oferece atualizar.
- Peça nova: linha no catálogo, desenho (ficha em `electronics.ts`, ou entrada em `scripts/lego-parts.json` e `python3 scripts/lego-meshes.py <id>`) e miniatura (`scripts/part-thumbs.mjs <id>`). O teste `robot-assembly` cobra os três. Não renomeie ids: robôs salvos usam.
- Peça com pinos também precisa dos terminais em `terminalsOf` (`wiring.ts`), e placa nova, de uma entrada em `BOARDS`. O teste `robot-wiring` cobra os terminais. `RobotSpec.wiring` guarda só os fios de sinal.
- Geometria, material ou textura que fica em cache passa por `keep()` (`procedural.ts`), para a tela fechada soltar a memória.
- Campo novo no `RobotSpec` precisa de valor padrão em `sanitizeRobot`; mudança incompatível sobe `ROBOT_SPEC_VERSION`.

## QuickDoc

`features/quickdoc/`, página `/{liga}/docs/quickdoc`. Sem login: documentos no `localStorage`, fotos no IndexedDB (`lib/images.ts`).

- Modelo novo é só um schema em `lib/templates/`. Os da OBR ficam em `obr.ts`, com a página do manual em `requirement` e `hint`.
- `lib/fill.ts` traz robô, arena, rodada, simulados e outros documentos. Resposta da equipe só é trocada se ela pedir.
- Outra ferramenta abre um documento preenchido por `components/OpenInQuickDoc.tsx`; sempre cria um novo.
- HTML, PDF e texto desenham o mesmo `DocModel`. Bloco novo precisa dos três. `deliverable` sai sem a marca do RoboStage.
- Não renomeie ids de modelo nem de campo: são as chaves dos documentos salvos.

## Tipos de conta e o que cada um usa

`features/account/lib/capabilities.ts` é a fonte única. Não compare `persona` para liberar ou esconder um recurso.

| Onde | Use |
|---|---|
| Server Action de uma ferramenta | `resolveToolScope("labtest")` no lugar de `resolveStagebookScope()` |
| Outra ação do servidor | `requireAccountCapability(userId, "exams.create")` |
| Página | `const blocked = await unavailable("labtest"); if (blocked) return blocked;` |
| Componente do navegador | `useAccountCapabilities()` (só esconde; quem decide é o servidor) |
| Busca, fixados, recentes | `canSeeKind(caps, kind)`; links: `canOpenHref(caps, href)` |

- Tipo de conta e cargo na equipe são verificações separadas, e as duas precisam permitir.
- Perder o acesso nunca apaga dados. Um gráfico do LabTest que já está num documento continua visível para quem lê o documento.
- Provas, simulados, questões e planos: o menu de cada conta já está em `nav-model.ts`. Ao publicar uma página, vire a chave dela em `TEACHING_AREAS`.
- A trava de 48 h e a troca única para Professor estão em `stagebook/lib/persona-lock.ts` (`personaChoices`).

## Torque

`features/torque/`, API `/api/torque`. Páginas: `/torque` (jogo), `/torque/palavras` (dias encerrados) e `/torque/turma` (palavra do professor). Sem banco.

| Arquivo em `lib/` | O quê |
|---|---|
| `game.ts` | modos, marcas, dica, texto para compartilhar |
| `draft.ts` | a palavra sendo digitada, com casas puladas |
| `progress.ts` | o que fica no navegador |
| `schedule.ts` | sorteio das palavras de cada dia |
| `daily.server.ts` | palavras do dia, `play` e dias encerrados |
| `class-word.server.ts` | palavra da turma, cifrada no link |

- `words.ts`, `schedule.ts` e os `*.server.ts` nunca podem ser importados por componente do navegador; um teste confere.
- Palavra nova entra em um **lote novo** no fim de `BATCHES`, com `from` em um dia que ainda não chegou. Os dias anteriores não mudam.
- O navegador envia todas as jogadas e o servidor refaz o jogo. A resposta só sai no fim, e a dica só depois de gastar a linha. Nada é guardado.
- Tentativas aceitas: `data/torque/palavras-pt.txt.gz`, gerado a partir do dicionário VERO.

## Central da Artística

`features/leagues/obr/artistica/`, página `/obr/artistica?papel=competidor|tecnico|organizador`. Sem servidor: tudo em `localStorage` (`robostage:obr-artistica:v1`) e em arquivos `.json`.

| Onde | O quê |
|---|---|
| `lib/rules.ts` | regras, listas e documentos por etapa, com a página do manual de 2026 no comentário |
| `lib/sheets.ts` | fichas, pesos, nota final, onde ganhar mais e diferenças equipe × técnico |
| `lib/event.ts` | classificação, planilha e cronograma |
| `lib/store.ts` + `hooks/useArtistica.ts` | dados, limpeza, arquivos e o estado compartilhado entre telas e abas |
| `components/SheetForm.tsx` | a ficha, uma só para os três papéis |

- Regra ou peso novo muda só em `rules.ts` ou `sheets.ts`. Os ids dos critérios vão nos dados salvos: não renomear.
- O cronômetro (`/obr/timers/artistica`) recebe `?equipe=<id>` ou `?etapa=<id da equipe>&palco=1|2` e nunca escreve na ficha: quem avalia decide se usa.
- Guarda nomes de equipes, nunca de estudantes.
- O organizador é de propósito enxuto (um aparelho, uma tabela). Telão, público e vários juízes são do ShowLive: `components/ShowLiveBridge.tsx` só anuncia o que ele já faz.

## Editores de palco e de cenas

O Design de palcos e o Criador de cenas usam a mesma moldura, `features/quickbrick/shared/components/stage/EditorShell.tsx`: trilho de ícones que abre um painel, tela ocupando a janela, `FloatingBar` com as ferramentas e propriedades só do que está selecionado.

- Painel novo: um item em `rail`. Ferramenta nova: `TOOLS` (palco) ou `CHOREO_TOOLS` (cenas).
- Arrastar da biblioteca para a tela: `DRAG_TYPE` + `svgPoint()`, que converte o ponto da tela em mm.

### Peças do palco

`stage-core/pieces.ts` é a única definição das peças. `buildPiece(o)` devolve partes em mm (degrau, prega, montante) e uma frase com o que se ajustou. Dali saem o 3D (`stage3d/pieces3d.ts`, uma malha por material), a planta (`PieceTop`), a miniatura, a lista de corte e o `.stl`.

- Direção: **maquete de cenógrafo**. Compensado com o topo laminado à vista (`ply: true`), tinta fosca, lona, veludo, ferragem real. Nada de cor chapada saturada, forma primitiva solta ou boneco com rosto.
- Acabamentos em `stage3d/surfaces.ts`: cor e relevo calculados, sem imagem baixada. Textura em medida real, então o veio não estica.
- Elenco: `figures.ts` (manequim articulado) e `stock-robots.ts` (robôs montados com peças do catálogo do Criador de Robôs, no tamanho real).
- Miniaturas (`thumbs.ts`): a peça de verdade, desenhada uma vez por visita. Sem WebGL, fica a planta.
- Peça nova: um `case` em `buildPiece`, um tipo em `contract.ts` e um item em `library.ts`. A quantidade de partes muda com a medida; nada só estica.
- Toda parte cabe em `w × d × h`, que é o volume da colisão. `tests/stage-pieces.test.ts` confere em seis tamanhos.
- `plain: true` desliga as partes: é o que a arena do Resgate usa.
- Troca de medida do palco: `refitStage()`. O que atravessa o palco cresce, o resto fica no tamanho real.
- O entorno do 3D (tela, som, mesa, juízes) é só desenho do motor: não entra no projeto nem nas exportações.

### Telão

O que aparece no telão é um quadro só (`ScreenPlayer.canvas`, 1280 × 720). A prévia, a tela do 3D, a janela do projetor e o vídeo gravado leem esse mesmo quadro, então não saem de sincronia.

- Dados: `ShowDoc.screen` (itens presos a uma cena, com tempo contado do início dela) e `StageSpec.screenImage` (imagem fixa do palco, usada quando nenhum item está no ar).
- `stage-map/lib/screen.ts` decide o que está no ar em cada instante: puro, testado em `tests/stage-screen.test.ts`.
- `stage-map/lib/screen-player.ts` desenha e mantém os vídeos no tempo do `ShowClock`. `start()` e `dispose()` podem se repetir, porque o React monta duas vezes em desenvolvimento.
- No 3D, `StageEngine.setScreen()` pinta toda superfície chamada "telao". A tela do entorno some quando o palco tem uma "Tela de exibição" própria.
- Os arquivos ficam no IndexedDB (`blobKey`); só vão dentro do JSON na exportação com mídia.

## Simulador do Resgate

`features/leagues/obr/simulador/`, página `/obr/simulador`. Tudo roda no navegador.

A página ocupa a tela toda, sem o cabeçalho e o rodapé do site: por isso mora em `app/(public)/(tela-cheia)/obr/`, fora de `[competicao]`.

| Onde | O quê |
|---|---|
| `lib/lang/` | a API do robô (`api.ts`), o compilador do C++ reduzido, a máquina que executa e os blocos → C++ |
| `lib/sim/` | pista e obstáculos (`world`), robô, sensores e queda (`robot`), falhas com regra e página (`failures`), árbitro e pontos (`referee`), rodada (`runner`) |
| `lib/sim/sim.worker.ts` + `hooks/useSimulation.ts` | a rodada num Web Worker; a tela lê uma loja, sem redesenhar a página a cada quadro |
| `components/block-setup.ts`, `block-defs.ts`, `blocks.css` | editor de blocos: formas do Scratch (renderizador zelos e paleta contínua do Blockly), cores, textos e categorias. Tipos e campos dos blocos vão nos programas salvos: não renomear |
| `lib/examples.ts`, `challenges.ts` | as pistas de treino e seus programas. As duas listas são iguais, e cada programa chega ao fim sem falhas (`tests/obr-sim-run`) |
| `lib/tracks.ts` | `layTrack` monta a pista a partir do caminho; `drawTrack` sorteia por nível e número. Mudar o sorteio muda as pistas dos links `?arena=gen:<nível>:<nº>` já compartilhados |
| `lib/arenas.ts` | abre a pista pela chave: `ex:`, `gen:` ou `my:`. As sorteadas dividem um programa só (`gen:livre`) |
| `lib/rounds.ts`, `lib/notes.ts`, `components/SendDialog.tsx` | últimas rodadas e o que vai para o QuickDoc (`quickdoc/lib/open.ts`, `sendFromSim`) |

- Blocos e C++ usam o **mesmo** caminho: os blocos viram C++ e passam pelo mesmo compilador. Função nova entra em `API`; a ajuda da página sai dali.
- **Tarefas** (`robo.repetirTarefa(f)`, bloco `obr_tarefa`): várias linhas de execução no mesmo `Vm`, com um processador só. Cada uma usa a vez por 1 ms; `delay` e ações da garra cedem a vez. A ordem é fixa, e programa de uma tarefa só dá o mesmo resultado de antes.
- Toda ordem aos motores passa por `Simulation.motors`, que avisa quando duas tarefas disputam a direção (`Frame.clash`).
- O passo é fixo (5 ms) e o sorteio tem semente: mesma arena, robô e programa dão o mesmo resultado.
- Pinos do Arduino (`pinMode`, `analogWrite`, `analogRead`, `pulseIn`…) valem pelos fios do robô, por `PinBoard`. Bibliotecas não: servo, I2C e shield usam as funções `robo.`.
- Arena real (`SimConfig.real`) usa um sorteio próprio, com semente: desligada, nada muda nas outras rodadas. "Repetir" roda dez sementes num worker à parte.
- Nome pronto novo em `CONSTANTS` não pode quebrar programa salvo: só os de `LOCKED` são proibidos para variáveis.
- Os pontos vêm do Pontuador (`scoring.ts`) e das regras da Nacional (`rules-2026.ts`, `score.ts`). Não refaça a conta no simulador.
- Checkpoints: no máximo 3 por arena, automáticos ou marcados pela pessoa (`arena-builder/lib/checkpoints.ts`).
- Segunda placa (`SimConfig.program2`): programa próprio, no mesmo relógio. No estado salvo, a chave é `<arena>#2`. A câmera (`lib/sim/camera.ts`) é calculada, já separada por cor.
- O programa do usuário nunca é executado com `eval`. Ele só vai ao servidor na sala da equipe (`?sala=<id>`), e nesse caso não é gravado neste navegador.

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

## Acessibilidade e teclado

- **Uma `<main id="conteudo">` por página.** É o alvo do "Pular para o conteúdo" do layout raiz. O
  dashboard e o QuickBrick já têm a delas no layout: a página usa `<div>`.
- **Abas, rádios e menus** com `role` certo ganham as setas de graça (`KeyboardNav`). As setas movem o
  foco; Enter ou Espaço escolhem, porque em várias telas a escolha salva no servidor.
- **Modais:** `Modal`, `Sheet`, `FormDialog` e `ToolDialog`, ou `useDialogBehavior` num painel próprio.
  Nunca `<dialog open>`: ele não prende o foco.
- **Preferências do navegador** (movimento, contraste, atalhos): `@robostage/stageui/core/a11y-prefs`.
  Não ponha `data-motion` fixo no `<html>`.
- **Atalhos do painel:** `features/stagebook/shell/lib/shortcuts.ts`.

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
decidido no `<head>` antes da primeira pintura). Regras e API em `node_modules/@robostage/stageui/README.md`
(seção "Modo leve"). Em resumo:

- efeito caro novo (filtro, desfoque, `mix-blend-mode`, animação em laço, medição na rolagem):
  desligue com `perf-lite:` no CSS ou `useLowPower()` no JS;
- links em páginas longas: `import Link from "@robostage/stageui/core/StageLink"`, que não
  pré-carrega no modo leve;
- animação em laço fora da Stage UI: pause fora da tela (`useInView({ once: false })` ou
  `usePauseOffscreen()`) e com a aba escondida;
- não importe `package.json` em componentes que possam ir para o navegador (o arquivo inteiro vai junto): a versão está em `process.env.NEXT_PUBLIC_APP_VERSION`.

## ThinkLab

`features/thinklab/`. O quadro é um JSON (`types.ts`, `Board` versão 2) em `thinklab.config`.

| Onde | O quê |
|---|---|
| `lib/render.ts` | o único desenhista: item → SVG em texto, sem navegador. Editor, miniaturas, páginas do Engrena e arquivos exportados saem daqui |
| `lib/board.ts` | porta de entrada: `readBoard` limpa o que vem do banco e do navegador e converte o formato antigo (`legacy.ts`) |
| `lib/geometry.ts`, `layout.ts`, `edit.ts` | formas e caminho das setas; "arrumar" em camadas; operações do editor |
| `lib/outline.ts` | texto → fluxo, mapa, linha do tempo, árvore, ciclo, colunas, escada ou causas. Modo novo: uma função em `BUILD`, um exemplo e um botão no `OutlinePanel` |
| `lib/draw.ts`, `brush.ts` | caneta, marca-texto, pincel e "endireitar" (traço torto → forma) |
| `lib/chart-core.ts`, `chart-svg.ts`, `test-numbers.ts`, `test-chart.ts` | gráficos e a ponte com o LabTest (o placar vem de `scoreEntries`) |
| `lib/art.ts`, `stickers.ts`, `art-kit.ts`, `icons.ts`, `templates.ts` | peças, adesivos (gerais e por competição), os traços que eles usam, ícones e modelos |
| `lib/leagues.ts`, `my-leagues.ts` | ligas do perfil → coleções. Não usa `resolveProfileKey`, que não conhece WRO nem FRC |
| `hooks/useBoard.ts` | histórico e salvamento automático, com aviso quando outra pessoa salvou antes |
| `components/Stage.tsx`, `Editor.tsx` | a folha (mouse, dedo, caneta) e a moldura |
| `actions/integrations.ts` | LabTest → quadro; quadro → página, tarefa e Trama |

- Cor é papel (`red`, `ink`…), não hex: `lib/tones.ts` resolve no claro e no escuro. Cor de equipe é o único hex aceito.
- Imagem do site só de `/images/` (`isSafeImage`): outro caminho seria chamado com a sessão de quem abre.
- `saveThinkLab` exige a versão aberta (`base`); sem ela, recusa.
- Tudo que se arrasta tem caminho pelo teclado: Enter põe a forma no centro, Alt+N soma à seleção, L liga dois itens, setas andam pela folha. Ação que tira da tela o botão com foco chama `focusSheet()`, e o resultado vai em `say()`.
- Entradas usam `.thinklab-in` e o apagado da escolha para exportar, `.thinklab-dim` (`thinklab.css`); o painel, `framer-motion`. Os dois respeitam menos movimento.
- `thinklab.css` garante 4,5:1 nas telas com a classe `thinklab`, inclusive nos diálogos.
- Todo texto passa por `esc` e todo item por `cleanItem`. Tipo de item novo precisa dos dois e de um `case` em `render.ts`.
- Ids de peça, ícone e modelo, e os nomes dos campos, vão nos quadros salvos: não renomear.
- Peça nova: um item em `ART`, com contorno de 2,5 (`stroke-width="2.5"`), porque é dele que sai a borda de adesivo do tema escuro.
- Adesivo de competição novo: uma linha na lista da liga em `stickers.ts`. Só desenho próprio: nada de logo, mascote ou peça oficial.
- Três traços (`Look`): `stage` (o padrão dos quadros novos, na linguagem da Stage UI), `clean` e `hand`. Só o desenho muda; tamanho e lugar são os mesmos.
- Só `TURNS` (texto, peça, ícone, emoji e imagem) inclina: as setas dependem dos lados retos das formas.
- `updatedAt` é a versão do desenho. Mudar nome, tags ou meta não pode mexer nele.

## Ensino

`features/ensino/`. Páginas do autor em `/dashboard/ensino/*`, do aluno em `/prova`, `/prova/r/[id]` e `/dashboard/minhas-provas`; aula publicada em `/aula/[slug]`.

- `lib/exam-core.ts`: regras puras (código, ordem, correção, prazo, o que o aluno vê). Regra nova começa aqui, com teste.
- `lib/exams.server.ts`: lado do autor. `findManagedExam` confere espaço e cargo; é o que basta para encerrar, ver e exportar. Criar e editar pedem também `exams.create` (`creatorScope` nas actions).
- `lib/answer.server.ts`: lado do aluno. `findExam` + `ownAttempt` são a porteira; o que vai ao navegador passa por `toStudentItems`. Não devolva `exam.items` direto.
- A prova guarda uma **foto** das questões (`exams.items`) com ids sorteados. A resposta é salva pelo índice original da alternativa; a tela só conhece a posição.
- A ordem de cada aluno sai do id da tentativa, então não é guardada.
- Aula e plano são documentos; `teaching_docs` guarda o tipo e a versão publicada, sem blocos vivos (`publicContent`).
- A estante (turma, tema, data, trilha, par plano e aula) também é de `teaching_docs`: organizar não mexe na página. Trilha é `teaching_trails`; a pública (`/aula/trilha/[slug]`) só lista aula no ar.
- `lib/sections.ts` parte a aula pelos títulos grandes e lê o tempo em "Prática (20 min)". Telão (`/apresentar/[id]`), passo a passo do aluno e ao vivo usam a mesma divisão, então toda aula já escrita serve.
- Slides: o divisor da página separa os de uma mesma parte. `lib/slides.ts` escolhe o desenho pelo conteúdo e guarda no `look` de `teaching_docs` só o que o professor trocou. Desenho novo: `LAYOUTS`, a regra em `detectLayout` e o estilo em `components/class/slides.css`. Modelo novo: `lib/slide-models.ts`; aparece na montagem e no menu "/".
- O texto da montagem segue `lib/sheet.ts`. Prévia (`sheetJson`) e página (`sheetNodes`) têm de gerar o mesmo HTML: `tests/slides.test.ts` confere.
- Ao vivo guarda só o número da parte (`live_step`, `live_at`). O celular pergunta em `/api/aula/[slug]/ao-vivo`; sem notícia por 3 minutos, acabou.
- Nome de aluno (sorteio, grupos, placar) e andamento de quem lê ficam no navegador. Não crie ação que os receba.
- `import/`: leitura de PDF, Markdown, Excel e CSV. Roda **no navegador**, carregada só quando alguém escolhe um arquivo (`read-file.ts` → texto ou planilha → `parse-*.ts`, puros e testados). O servidor só recebe as questões confirmadas e refaz a limpeza (`importable`); sem gabarito válido, recusa a importação inteira. `lesson.ts` transforma a atividade em página do Engrena.
- No Engrena, prova em rascunho e questão são `staffOnly`: competidor não vê nem o título. Blocos nunca levam código, nota ou gabarito.

## Eventos

`features/events/`, seção Eventos da página do NECTA (`/news?categoria=eventos`; `/eventos` redireciona). As seções saem do tipo da publicação (`features/institutional/lib/necta-sections.ts`), não da categoria digitada no editor. O NECTA (tabela `news`) é a única fonte; não há cadastro de evento aqui.

- `lib/event-core.ts`: regras puras (datas em Brasília, filtros, `.ics`, JSON-LD, o que conta como mudança).
- `lib/events.server.ts`: lê as publicações do tipo Evento. O estado separa "vazio" de "NECTA fora do ar" e de "colunas ainda não criadas" (`docs/necta/`).
- Adicionar grava `necta_slug` e uma foto (`necta_snapshot`) em `calendar_events`. `notifyEventChanges` compara com o NECTA quando o editor chama `/api/revalidate/news` e uma vez por dia (`/api/cron/eventos`). O compromisso só muda com a confirmação da pessoa.

## Central de Segurança

`features/trust/`. A pessoa usa em Configurações, `/denunciar` e `/conta/situacao`; a revisão, em `/dashboard/moderacao/seguranca`. Guia de operação: `docs/lgpd/central-de-seguranca.md`.

- `lib/catalog.ts`: categorias, textos, regras e rotas. `lib/integrity-rules.ts` e `lib/data-guard.ts`: regras puras, com teste.
- `requireAuthenticatedUser` recusa conta suspensa e menor de 12 anos sem autorização. O que precisa funcionar mesmo assim (contestar, baixar, apagar, denunciar) usa `requireSignedInUser`.
- `limitAction` também aplica as restrições de conta: ação nova de um tipo da lista `RESTRICTED_BY` já nasce coberta.
- As verificações `check…` do Stage Integrity rodam depois de salvar, engolem os próprios erros e nunca bloqueiam. Regra nova: função em `integrity-rules.ts`, texto em `RULE_TEXT` e `EVIDENCE_LABEL`, chamada em `integrity.server.ts`.
- Ação de revisão: `requireTrustReviewer()`, depois `recordAudit()`, depois a mudança. Nessa ordem.
- Texto que sai da plataforma: `const { guard, dialog } = useDataGuard()`.

# Changelog

Todas as mudanças relevantes do **RoboStage** são documentadas neste arquivo.

O RoboStage utiliza o versionamento **`YYYY.N`**, em que:

* `YYYY` representa o ano da atualização;
* `N` representa a ordem da atualização dentro daquele ano.

Exemplo: `2026.1` corresponde à primeira atualização oficial de 2026.

---

## [2027.1] — Built to Test

**Data:** 01/01/2027

### Páginas institucionais refeitas

* **Início:** a página abre com uma animação: uma peça corre pela pista e liga o placar, o gráfico e o cronômetro. Há botão de pausa. Logo ao lado, a busca "O que você quer fazer?" leva direto à ferramenta. Dá para escolher quem você é e a sua competição.
* **Simulador na rolagem:** 65 quadros reais do Simulador da OBR acompanham a rolagem, até o fim da pista.
* **Busca em todo o site:** lupa no menu, ou Ctrl/⌘ + K.
* **17 páginas refeitas:** Início, Sobre, Apoie, Ajuda, Recursos, Legal, Marca, Changelog, Roadmap, Licenças, NECTA, Roboticar, Anatix, ShowLive, LabTest, Equipe e Engrena. Cada uma tem atalhos no topo e dúvidas comuns onde ajudam.
* **Páginas das ferramentas:** LabTest, Equipe, Engrena, ShowLive e Anatix mostram a tela de verdade, o que cada parte faz, o passo a passo e como usar em cada competição. A competição escolhida vale para todas.
* **Telas do painel e do ShowLive:** 29 telas com uma equipe e eventos de exemplo, na home, em Recursos e nas páginas das ferramentas.
* **Fotos:** oito fotos de robôs de competição, com licença aberta. Os créditos estão em Licenças.
* **Bordas de seção:** no máximo um recorte por página, para marcar a virada principal.
* **Movimento:** GSAP nas animações de rolagem. O modo leve não desliga mais as animações do site: em aparelho fraco elas rodam com menos quadros e sem textura. Só "reduzir movimento" para tudo.
* **Acessibilidade:** contraste revisto nos dois temas.

### Every Stage Matters, Faz Parte e roadmap

* **Every Stage Matters:** página refeita. O topo é um circuito com as oito etapas, e cada parada leva direto à etapa. Cada uma mostra a pergunta, o que fazer na reunião e a tela da ferramenta que ajuda. Cinco rituais no papel e no RoboStage, cartões para imprimir e um mapa de ferramentas por etapa. Os links antigos para partes da página continuam valendo.
* **Faz Parte:** todas as telas públicas refeitas. "Como você está chegando hoje?" leva à leitura certa em um toque, e a palavra escolhida não é enviada nem guardada. O contato do CVV aparece também na página inicial. Regras de envio, moderação e privacidade não mudaram.
* **Roadmap:** sete entregas marcadas para fevereiro, março, abril e maio passaram para a v2027.1: NECTA, OBR, ThinkLab, ShowLive, WRO, Ensino e Criador de Robôs. A página mostra de que mês cada uma veio.
* **Correções:** o simulador da home não fica mais preto enquanto carrega, as telas do passo a passo não deslizam com "reduzir movimento" e as engrenagens param fora da tela.

### Visual mais calmo e celular

* **Menos camadas:** papel, uma faixa de areia e uma cor forte por página, com o fecho em vermelho. Textura só na areia. Saíram adesivos, fitas, telas tortas, sombras duras repetidas e rótulos em letra de máquina.
* **Celular:** listas longas mostram os primeiros itens e um botão "Ver mais", telas passam para o lado, o rodapé abre por grupos e a letra pequena cresceu. Nos pontuadores, os botões de resposta têm 44 px de altura.
* **Ligas:** fotos da FLL, OBR, FTC, WRO e FRC com crédito, e os logos das temporadas da FRC e da WRO nos cartões e nos pontuadores.
* **Documentos:** no celular os cartões eram cortados à direita. Agora cabem na tela.
* **Alinhamento:** o topo e as seções das páginas de liga usam a mesma largura.

### Editor de chapas e robôs base redesenhados

* Criador de Robôs, **Chapas**: desenhar o contorno arrastando os cantos, furar e abrir janelas, com a sombra das peças presas e o outro lado igual. O editor ajusta a chapa às peças, abre espaço para as rodas, faz a passagem dos cabos, alivia o peso e põe um andar novo com espaçadores. A conferência avisa o que raspa, racha ou perde apoio.
* Os **fios** atravessam a chapa só pela borda ou pela passagem de cabos. A chave geral ganhou a janela dela.
* **Robôs base** refeitos com peças, chapas, fios e furos prontos: Seguidor de linha, Resgate completo, Resgate com câmera (novo), Esteira com caçamba e Omni para o palco. As medidas mudaram um pouco, e o exemplo avançado do simulador foi ajustado.
* **16 peças novas**: suportes de motor e de sensor, cantoneira, dobradiça, velcro, para-choque, rodízios, borne de distribuição, voltímetro, porta-fusível e dois motores TT com encoder.

### Conexões reais, mais peças e exportação para laser e impressora 3D

* **Fios em 3D** com o conector de verdade em cada ponta: Dupont, borne de parafuso, solda, plugues do SPIKE e do EV3, XT60, USB e o cabo chato da câmera. Fios da mesma peça andam juntos, contornam as chapas pela borda e levam abraçadeira. A energia passa pela chave geral e pelo regulador, quando o robô os tem.
* **Chapas** com os furos do que está preso nelas (placas eletrônicas e espaçadores), mais parafusos, porcas e calços. O shield L293D agora encaixa em cima do Arduino.
* **Exportar**: robô inteiro em GLB, OBJ ou STL; bases e partes uma a uma em DXF, SVG, STL e 3MF; folha de corte arrumada por tamanho de chapa; tudo num `.zip` com a lista.
* **53 peças novas**: 32 entre placas, pontes H, sensores, câmeras (Pixy2, HuskyLens), servo de 20 kg, baterias, reguladores, chapas e perfis, e 21 LEGO Technic.
* **Criar peça** ganhou base do robô (com recorte das rodas e rasgos para cabos), chapa redonda, suporte de motor metálico e suporte de servo.

### Garras, peças próprias, câmera e sala da equipe

* **Antes do deploy, rodar `drizzle/0033_salas_de_robo.sql`** (só acrescenta, pode rodar mais de uma vez).
* Criador de Robôs, **garras**: dedos que giram ou deslizam em paralelo, caçamba e coletor de rolo, com engrenagens e servo desenhados. Dá para escolher movimento, formato do dedo, altura e quantas vítimas cabem.
* Os **fios** aparecem no 3D, saindo do pino certo de cada placa. O botão "Fios" esconde.
* **Criar peça**: garra, caçamba, chapa, cantoneira, suportes, viga, roda, engrenagem, espaçador e caixa, por medidas. A peça entra no robô e baixa em STL ou 3MF.
* **Abrir do BrickLink Studio**: arquivos `.io`, `.ldr` e `.mpd`, com a lista do que não tem correspondência.
* 46 peças novas: 12 eletrônicas e garras (câmera do Raspberry Pi, PCA9685, TCA9548A, power bank, LCD) e 34 LEGO Technic.
* Simulador: **câmera** com imagem ao vivo e funções para linha, cor e vítima; **segunda placa** com programa próprio e troca de mensagens; garras que levam mais de uma vítima.
* **Salas da equipe** em `/dashboard/quickbrick/salas`: robô, programa e arena compartilhados, uma pessoa por parte. Só membros da equipe entram, e não há conversa livre.

### Criador de Robôs e Simulador: fios, engenharia e Arena real

* Criador de Robôs, **Ligar os fios**: cada peça num pino, numa porta ou num canal da ponte H, com ligação automática e aviso de conflito. "Testar na mesa" mostra qual roda gira e o valor de cada sensor. O programa inicial, com os pinos do robô, pode ser baixado em `.ino`.
* Criador de Robôs, **Engenharia**: folga até tombar, com sugestão de onde pôr a bateria; carga que a garra aguenta; peso de cada peça; parafusos estimados, que também vão para a lista de peças.
* Vista **Por baixo** e quatro peças novas: ponte H DRV8833, servo MG90S e dois motores com encoder.
* Simulador: o C++ aceita `pinMode`, `digitalWrite`, `analogWrite`, `digitalRead`, `analogRead`, `pulseIn` e `delayMicroseconds`, valendo os fios do robô. Há blocos para os pinos e para a rotação das rodas.
* Simulador, **Arena real**: largada, motores, luz e vítimas mudam a cada rodada. "Repetir" testa o programa dez vezes e deixa assistir a qualquer uma.

### Auditoria da branch: correções

* **ThinkLab:** um quadro novo abria com o conteúdo do quadro anterior, e uma falha de rede ao abrir gravava o modelo por cima do quadro salvo. As duas coisas foram corrigidas.
* **Rotas:** endereço que não existe volta a dar 404 (ia para o login, e imagem inexistente dava erro 500). O livro de regras e a atualização da BIOGLOW abriam em 404: os arquivos foram renomeados.
* **Banco:** a `drizzle/0027_colunas_do_painel.sql` cria três colunas que faltavam em banco novo. Em produção elas já existem.
* **Torque:** sem `TORQUE_SEED`, o segredo sai de `CLERK_SECRET_KEY`, e não mais de um valor escrito no código. **Antes do deploy:** defina `TORQUE_SEED` e não troque depois.
* **Limite de uso:** as páginas que o site busca sozinho para os links contam à parte. Antes, navegar rápido pelo painel terminava em "muitas ações".
* **Celular:** Configurações, Ligas, Documentos e a página do teste do LabTest não rolam mais para o lado.
* **Acessibilidade:** contraste nos dois temas, nomes de botões, calendário e Kanban pelo teclado, títulos nas telas de edição.
* **Desempenho:** páginas das competições prontas no deploy, imagens dos timers e do QuickBrick em WebP, bibliotecas de PDF e 3D só quando usadas, tema escuro sem piscar claro.

### LabTest: revisão, contraste e testes

* **Round 2:30 da FLL:** se o salvamento falhava, a tela voltava ao teste como se tivesse dado certo e o round se perdia. Agora ela fica aberta e avisa. O cronômetro segue o relógio: com o celular lento ou a aba em segundo plano ele atrasava.
* **Placar da FLL e da Future Edition:** o servidor refaz a conta e grava o resultado dele.
* **Relatório:** runs da FLL e rodadas da OBR saíam sem pontuação. O PDF não corta mais linha nem gráfico no meio, e não sai mais com cartão em branco. O CSV usa vírgula decimal (o Excel lia `1.5` como data) e não executa fórmula escrita num comentário. Calibração não ganha mais um "Total" que somava leituras.
* **Anatix:** lote que não chega ao servidor é reenviado, sem duplicar. Antes ele era descartado.
* **Equipe:** membro apaga só as conclusões, os laboratórios e as sessões do Anatix que criou. Técnicos e mentores apagam tudo.
* **Contraste:** no tema escuro, o vermelho e o azul dos botões ficaram um pouco mais escuros (4,6:1 com o texto; eram 3,8:1).
* **Testes:** `security` e `exams` reescritos, e `isolamento` chama todas as Server Actions sem login e com a conta de outra pessoa.

### ThinkLab refeito

* **Escrever vira diagrama:** um passo por linha vira fluxograma, mapa de ideias, linha do tempo, árvore, ciclo, colunas, escada ou causa e efeito, desenhado enquanto se digita. O texto pode ser reaberto depois.
* **Gráficos de verdade:** colunas, barras, empilhado, linha, área, rosca e radar, com números digitados, colados de uma planilha ou lidos de um teste do LabTest.
* **Traço Palco:** os diagramas e gráficos novos usam a linguagem do RoboStage, com contorno firme, sombra dura, tarjas inclinadas e pinos de encaixe nas setas. Limpo e À mão continuam disponíveis.
* **Adesivos:** 26 gerais e coleções da FLL, OBR Resgate, OBR Artística, FTC, WRO e FRC, que aparecem conforme as ligas do perfil. Cada competição também tem um modelo próprio.
* **Desenhar:** caneta, marca-texto, pincel e borracha. "Endireitar" transforma o círculo torto em círculo de verdade.
* **Escalar e agrupar:** alças para grupos e seleções, escala em %, medidas exatas, inclinação, molduras com nome, mesmo tamanho e mesmo espaço.
* **24 formas**, entre elas balão, bandeira, bloco, engrenagem, ficha e moldura.
* **Desenhos próprios:** 31 peças de robótica com duas cores e opções (rodas, garra, dentes, tempo), ícones e cartões de missão.
* **Uma folha e uma barra:** as opções só aparecem para o que está selecionado. Setas ficam presas às formas, e o "+" cria o próximo passo já ligado. Tema claro e escuro, celular e teclado.
* **No Engrena:** tarefas, testes, metas e páginas entram no quadro com o estado atual; o quadro vira página, tarefa, imagem do Acervo ou parte de um projeto. A busca encontra pelo texto do desenho, a Bancada mostra miniaturas e as páginas exportadas em HTML e PDF levam o desenho.
* **Exportar:** PNG, SVG e PDF com as fontes embutidas, ou copiar a imagem. Dá para escolher na folha só o que vai para o arquivo.
* **Movimento:** painéis, barras e seleção entram e saem com transições curtas, que somem para quem pede menos movimento.
* **Teclado e leitor de tela:** dá para criar, ligar, selecionar e percorrer o quadro sem mouse; o que muda é anunciado, e o arquivo exportado leva o texto do desenho. Contraste de pelo menos 4,5:1 no claro e no escuro.
* **Celular:** todas as 24 formas na barra, caixas de opções sempre dentro da tela e diagrama visível acima do painel enquanto se escreve.
* **Segurança:** imagem do quadro só vem da pasta pública do site; salvar exige a versão aberta; quadro acima do limite é recusado com aviso, em vez de cortado.
* Quadros antigos abrem convertidos e o original fica guardado no banco (`config.legacy`).
* Corrigido: todos os quadros dividiam o mesmo rascunho no navegador; uma falha ao abrir podia gravar o modelo padrão por cima; duas pessoas da equipe apagavam o trabalho uma da outra sem aviso.

### Carro autônomo, RoboSports e um só visual nos pontuadores

* `/wro/score` de 2024, 2025 e 2026 ganhou o carro autônomo da Future Engineers (Open e Obstacle Challenge, com o total do evento) e a RoboSports (três partidas de Double Tennis, com sorteio do tempo em 2026).
* Os pontuadores da WRO e da FRC agora têm o mesmo desenho do pontuador da FLL: cabeçalho, cronômetro fixo no topo, cartões de missão e resumo ao lado.
* As peças comuns estão em `features/scoring/components` (`ScoreHero`, `TimerBar`, `MissionShell`, `ScoreInputs`, `SummaryPanel`, `ScoreLayout`). O pontuador da FLL usa as mesmas.

### Temporadas anteriores na WRO e na FRC

* `/wro/score` e `/frc/score` mostram as temporadas, como na FLL. Cada uma tem a sua página: WRO 2027, 2026, 2025 e 2024; FRC REBUILT, REEFSCAPE e CRESCENDO, com a BIOCORE marcada como "em breve".
* O cronômetro da FRC também roda as três temporadas. Os documentos de cada ano estão em `/wro/docs` e `/frc/docs`.

### FRC, antes do previsto

* A FIRST Robotics Competition virou uma competição do RoboStage. `/frc` ganhou a preparação para a BIOCORE e a lista de ferramentas, e muda de texto sozinha no kickoff.
* `/frc/score`: placar das duas alianças, com faltas, pontos de ranking e histórico no aparelho.
* `/frc/timers/match`: AUTO, turnos e fim de jogo, com a aliança que está com o HUB ativo.
* `/frc/docs`, `/frc/recall`, `/frc/cheklist`, `/frc/cycle-test` e QuickBrick. A FRC também entra na home, no menu, no rodapé e no painel.
* Corrigido: a partida da FRC dura 2min40 (20 s de AUTO e 2min20 de TELEOP), e não 2min30.

### WRO

* A World Robot Olympiad virou uma competição do RoboStage. `/wro` mostra a temporada 2027 (The Future of Work), as datas, a preparação e as quatro categorias, com busca por ano de nascimento.
* `/wro/score`: as quatro missões do Smart Warehouse (Future Engineers 2027), com total do evento, e as mesas da RoboMission para treino.
* `/wro/timers`, `/wro/docs`, `/wro/recall`, `/wro/cheklist` e QuickBrick. A WRO também entra na home, no menu, no rodapé e no painel.
* RoboMission, Future Innovators e RoboSports recebem as regras de 2027 quando a WRO publicar.

### OBR Robótica Artística

* **Central da Artística** (`/obr/artistica`), com três visões: competidor (próximo passo, recursos, ensaios, fichas e nota estimada), técnico (várias equipes, avaliação com a mesma ficha, comparação e recado) e organizador (uma tabela que já é a classificação, cronograma, montagem da área e o caminho para o ShowLive).
* Fichas, pesos, extras e desempate de 2026, para a Estadual e a Nacional.
* Cronômetro de palco: registra intervenções, calcula os descontos e guarda a passagem na equipe ou na etapa.
* Ensaio da entrevista: painéis recolhíveis, ficha de 100 pontos e os mesmos quatro recursos da Central.
* Design de palcos e Criador de cenas com interface nova: painéis num trilho de ícones, tela ocupando a janela, barra de ferramentas flutuante e propriedades do que está selecionado. Itens e elenco são arrastados para o palco; a biblioteca ganhou busca e miniaturas. Os painéis agora abrem no celular.
* Design de palcos: medida oficial da Nacional. Criador de cenas: recursos da equipe com um toque.
* Corrigido: o excesso de tempo desconta só blocos completos de 10 s.
* **Peças que se ajustam ao tamanho** no Design de palcos e no Criador de cenas: a escada ganha degraus, a cortina ganha pregas, a parede ganha módulos. Desenho próprio para cada item, igual no 3D, na planta e na miniatura. Novos: tela de exibição e caixa de som.
* **Telão** no Criador de cenas: imagem, vídeo, texto e contagem regressiva presos às cenas, na linha do tempo e no palco 3D. Abre numa janela para o projetor e grava telão e música num vídeo só. No Design de palcos, uma imagem fixa para o telão.
* 3D refeito como maquete de cenógrafo: compensado laminado, tinta, lona e veludo; sobrado colonial, árvore em planos recortados, case de estrada, periacto e treliça. Robôs montados com Arduino, servos, motores e ultrassom; pessoas viram manequins articulados. Rodas novas também nos robôs montados com peças.
* No 3D: entorno do palco como no manual, cotas na peça selecionada e "Ver as partes". Miniaturas da biblioteca mostram a peça de verdade.
* Lista de corte (.csv e no PDF) e modelo 3D (.stl) de cada peça.
* Trocar entre as medidas da Estadual e da Nacional leva os itens junto.
* Regras conferidas nos manuais de 2026: sustentabilidade até 5 na Estadual, entrevista de 25 min na Nacional, pôster de 120 × 90 cm em retrato, reinício zera os descontos anteriores e recursos descritos como ações.

### Migrações

* `npm run db:migrate` agora aplica as migrações de verdade: confere o que existe no banco e roda só os arquivos que faltam, um por transação. `npm run db:status` mostra sem mudar nada. O `drizzle-kit migrate` parava na 0002.

### NECTA em uma página

* Notícias e calendário de eventos agora são uma página só: `/news`, com filtro por Notícias, Eventos, Comunidade, Tutoriais e Atualizações. Em Eventos ficam o calendário (Mês e Lista), os filtros e as publicações sem data.
* `/eventos` leva à seção nova com os mesmos filtros. O arquivo `.ics` mudou para `/news/[slug]/ics`.

### Importar questões e atividades

* Questões em PDF, Markdown, Excel (.xlsx) ou CSV entram no banco, em uma prova em rascunho ou criam uma prova ou simulado. Dá para conferir, corrigir e marcar o gabarito antes de importar.
* Atividades do simulador da OBR em PDF, Markdown, Excel ou CSV viram aulas em rascunho, já com o link do desafio.
* Modelos em Excel e Markdown para baixar. O arquivo é lido no navegador e não é guardado. Figuras e PDFs digitalizados não são lidos.

### Segurança e LGPD, parte 3

* Limite geral de uso por minuto e limites próprios para arquivos, convites, e-mails, buscas, comentários, exportações e criação de provas. Uma turma na mesma rede responde prova sem travar.
* O banco recusa mudar a faixa de idade e mexer no registro que assina o conteúdo de contas excluídas.
* Listas enviadas pelo navegador têm teto e não repetem itens.
* **Banco:** rode `drizzle/0020_banco_protegido.sql` (antes ou depois do deploy). Opcional: `drizzle/manual/papel_minimo.sql`.

### Calendário de eventos

* `/eventos`: torneios, etapas, seletivas, festivais e prazos publicados no NECTA, em Mês ou Lista, com filtros na URL e destaque para inscrições terminando.
* Cada evento tem link oficial, `.ics` e "Adicionar ao meu calendário" (pessoal ou da equipe, sem duplicar).
* Se a data, o local ou a situação mudar, quem adicionou recebe um aviso e decide se atualiza o compromisso.
* No calendário do painel, a camada "Eventos das minhas ligas" mostra os eventos sem copiar nada.
* **Antes do deploy:** rode `drizzle/0026_eventos_necta.sql`. A página fica vazia até os campos de evento existirem no NECTA (proposta em `docs/necta/`).

### Ensino: provas, simulados, planos e aulas

* **Provas e simulados** com questões do banco da OBR Teórica, próprias ou de um modelo rápido. O autor define tempo, tentativas, embaralhamento, período e quando mostrar nota e gabarito.
* **Código para a turma** em `/prova`. O aluno responde sem conta (ou com login, se o autor pedir), retoma se a conexão cair e vê o resultado quando o autor escolheu.
* **Equipe:** técnicos e mentores aplicam direto, sem código. Só eles veem o resultado de cada pessoa; cada competidor vê o próprio. Tema fraco vira tarefa no Kanban.
* **Resultados** por aluno, questão e tema, com CSV.
* **Planos e aulas** são páginas do Engrena com modelo pronto. A aula pode ser publicada em `/aula/…`, com desafios do simulador da OBR.
* Provas, simulados e questões entram na busca, Trama, Rastro, pastas, tags, metas, fixados, comentários, revisões, calendário e nos blocos do "/".
* Correção, tempo e gabarito ficam no servidor. Quem perde a criação de provas ainda encerra, vê e exporta as que tem.
* **Antes do deploy:** rode `drizzle/0025_provas.sql`. A Política de Privacidade mudou, então todos confirmam a versão nova no próximo acesso.

### OBR Teórica

* O banco passou de 70 para 183 questões autorais: 30 ou mais por nível, com pelo menos 6 de cada tema, e agora com dificuldade.
* Simulados prontos em todos os níveis: a mesma prova para a turma inteira, no tamanho da oficial e com os temas divididos por igual. O link `/obr/teorica/testes?simulado=n3-s1` abre direto na prova.
* Quem tem login guarda o histórico na conta e vê o tema que mais precisa reforçar. Sem login, continua no navegador.
* O histórico do navegador voltou a guardar a nota (antes, depois de recarregar, aparecia 0%).
* **Antes do deploy:** rode `drizzle/0024_teorica_historico.sql`.

### Tipos de conta

* Novo tipo **Professor**, com página inicial e menu próprios. Não mostra LabTest nem QuickBrick no painel.
* O tipo de conta agora define o que cada pessoa usa, e não só a ordem do menu. A mesma regra vale no menu, na home, em Criar, na busca, nos atalhos, nos fixados, na Bancada e no servidor.
* O que a conta pode usar, mas não é prioridade, fica em **Mais recursos**. Link direto para algo indisponível explica o motivo e leva às configurações.
* Antes de trocar de tipo, a tela mostra o que muda. Nada é apagado: o conteúdo volta quando o acesso volta.
* Quem já passou das 48 horas pode mudar uma vez para Professor e tem 48 horas para voltar atrás.
* Técnico/mentor ganhou a opção **Criar provas e simulados** em Preferências, desligada por padrão. A área de provas ainda não foi publicada.
* Entusiasta tem um menu mais curto: Explorar, Criar e testar, e o restante em Mais recursos.
* **Antes do deploy:** rode `drizzle/0023_tipos_de_conta.sql`.

### Torque

* Novo jogo diário em `/torque`: descubra as palavras de robótica do dia, iguais para todos, que mudam à meia-noite de Brasília.
* Quatro modos: fácil (5 ou 6 letras), médio (7 ou 8), difícil (9 ou 10) e binário, com duas palavras ao mesmo tempo em sete linhas. Cada modo tem suas estatísticas.
* Dica: mostra uma letra no lugar certo e gasta uma linha.
* Dá para pular uma letra e voltar nela depois. A palavra incompleta não é enviada.
* 327 palavras com definição, 63 delas próprias da FLL, da FTC ou da OBR. Lotes novos podem entrar em qualquer época.
* `/torque/palavras`: os termos dos dias encerrados, com busca e filtro por liga.
* `/torque/turma`: o professor escreve uma palavra e envia o link. Sem conta, e nada fica guardado no servidor.
* **Antes do deploy:** defina `TORQUE_SEED` e não troque depois.

### Simulador do Resgate

* Nova página em `/obr/simulador`: escolha a arena e o robô, programe em blocos ou C++ e veja a rodada em 2D ou 3D.
* Três arenas de treino (iniciante, intermediária e avançada), cada uma com um programa inicial, além das arenas do Criador de Arenas.
* Sensores ao vivo, passo a passo, velocidade, ruído opcional, rastro e falhas por ladrilho, com a pontuação da etapa Regional e Estadual ou da Nacional.
* Os blocos mostram o C++ equivalente, e dá para continuar o programa em C++ a partir deles.
* O programa roda só no navegador, num processo separado, com proteção contra repetição infinita. Nada vai para o servidor.

### Criador de Robôs

* Nova ferramenta em `/obr/quickbrick/criador-de-robos`: monte o robô em 2D e 3D com medidas reais, a partir de quatro modelos prontos ou de um arquivo `.json`.
* O mesmo robô pode ser usado no Criador de Arenas, no Design de Palcos e no Criador de Cenas. Projetos antigos abrem como antes.
* Criador de Arenas ganhou **Ver em 3D**: percurso, obstáculos, sala de resgate e vítimas com volume, e o robô na partida.
* Arenas agora têm andares: cada rampa sobe ou desce 13,5 cm e o resto do caminho continua naquela altura, inclusive a sala de resgate. Um caminho pode passar por cima ou por baixo de outro.
* No 3D, **Percorrer** leva o robô da partida à chegada, com inclinação nas rampas e gangorras que tombam.
* A verificação da arena acusa falta de 25 cm livres sob uma ponte, subida e descida coladas e trajeto que volta em outra altura.
* A aba Conferir avisa se o robô não passa na passagem, na porta da sala ou nas lombadas da OBR Resgate.

### Stage UI

* A Stage UI agora vem do pacote **`@robostage/stageui`** (0.11.0). A cópia em `components/stage/` saiu do repositório.
* As telas de trabalho (LabTest, Mapa de Palco, Design de Palcos, equipes, configurações, editor, Kanban, calendário, Engrena, QuickScout, ThinkLab e timers) passaram a usar o kit ferramenta no lugar das classes do daisyUI.
* Diálogos do LabTest, do Anatix, dos palcos, do editor e da verificação de identidade agora são o `ToolDialog`: foco preso, Esc e foco de volta ao fechar.
* `components/kit` reúne os complementos que o pacote ainda não tem.
* Página de erro 500 redesenhada.
* Teste novo (`tests/stage-ui-usage.test.ts`) impede a volta das classes cruas.

---

## [2026.10] — Stage UI de ponta a ponta

**Data:** 08/12/2026

A décima atualização de 2026 reorganiza o RoboStage por dentro e por fora. O código ganha uma **arquitetura por funcionalidade** (`app/` só com rotas, `features/` com o resto), e a **Stage UI** passa a desenhar o site inteiro: páginas das ligas, páginas institucionais, ferramentas e o painel. A **FTC** recebe a caixa de ferramentas completa (QuickScout com a API oficial da FIRST, Award Explorer, QuickDoc, Cycle Test, MultiTimer e três ferramentas novas no QuickBrick). A **OBR** ganha a Modalidade Teórica, a preparação da Robótica Artística, as jornadas .BUG do Resgate e quatro ferramentas no QuickBrick. A Stage UI também fica leve em aparelhos com pouca potência, e o site passa a responder **404 de verdade** quando uma página não existe.

### Arquitetura

* Nova organização do código, descrita no `ARCHITECTURE.md`:
  * `app/` guarda só rotas, layouts e route handlers finos;
  * `features/<funcionalidade>/` reúne `components/`, `hooks/`, `lib/`, `actions` e `types` de cada funcionalidade (ligas, scoring, quickbrick, labtest, stagebook, thinklab, showlive, timers, flashqa, rubric, institutional, home, onboarding);
  * `components/stage/` é a única fonte de UI genérica, e `components/layout/` e `components/providers/` ficam com a casca do site;
  * `lib/` guarda o código transversal, e `types/` só os tipos globais (`League`, `Season`).
* Os JSON de origem (missões por temporada, Future Edition, guias de missão, documentos por liga, checklists e tools-about) saíram de `public/` e foram para `data/`. Agora são importados no código, sem leitura por URL. O catálogo de missões fica em `lib/data/static-data.ts` (só servidor) e em `lib/data/missions-client.ts` (navegador, por `/api/data/*`).
* `public/` foi reorganizado. O novo `asset("/images/...")` é tipado por um manifesto gerado com `npm run data:assets`.
* A camada de banco (`db/`) foi reorganizada sem mudar a configuração do Drizzle.
* Temporada nova da FLL agora segue um roteiro fixo: criar `seasons/<temporada>.json`, incluir em `MISSIONS_CATALOG` e em `SEASON_ORDER` e rodar `npm run data:mission-images`.
* A **lista única de rotas** (`features/leagues/shared/lib/routes.ts`) registra todas as páginas de `/{competição}`, com as competições e os parâmetros que cada uma aceita. O sitemap, o proxy e as guardas de rota saem dela, e `tests/routes.test.ts` confere a lista contra as pastas do `app/`.
* O menu das ligas foi centralizado em `features/leagues/shared/lib/nav-model.ts`. O desktop e o celular percorrem a mesma lista de links e grupos.

### Stage UI no site inteiro

* **Navegação:**
  * A Navbar foi refeita com o `NavMenu` da Stage UI (padrão disclosure, Esc, setas e clique fora) e o `Sheet` lateral no celular.
  * Selos "Novo" e "Atualizado" aparecem também no celular.
  * O cabeçalho passa a grudar no topo das páginas internas.
  * O seletor de competições ganhou os logotipos oficiais (`CompetitionLogo`), com versão para o tema escuro.
* **Tema:** o `ThemeToggle` da Stage UI substitui o controle antigo no site e no painel.
* **Páginas institucionais** na Stage UI: Sobre, Patrocinadores, Assets, Changelog, Notícias, Roboticar, Anatix, RoboStage Canopy, Licenças e Ajuda, com o `PageHero` refeito e o novo `PublicKit` (`PublicCta`, `LinkCard`, `IconTile`). Notícias sem foto ganham uma capa estável gerada pela Stage UI.
* **Engrena:** a página pública do Stagebook passa a se chamar **Engrena** (`/engrena`), com animação de engrenagens. Os links antigos `/stagebook` redirecionam.
* **Rodapé:** foi refeito, com grupos de links, redes sociais, ilustrações para o tema claro e o escuro e a WRO marcada como "em breve".
* **FLL:**
  * pontuador por temporada, com `ScoreBar` fixa no rodapé e cartões de missão no padrão `MissionScorer`;
  * Future Edition e o pontuador da Future Edition;
  * rubricas, Partiu Mesa, Guia de Missões, Mapa de Empatia, Confia mas Confira, Anatix e guias de iniciantes (Challenge e Explore).
* **OBR:** pontuador do Resgate (hero novo, seções numeradas e resumo lateral fixo) e `RoundTimer` com o mesmo desenho do timer da FLL, também no LabTest.
* **Documentação das ligas:** a página `/{competição}/docs` foi refeita para as três ligas.
* **Timers:**
  * todas as telas usam a mesma casca (`TimerShell`), com selo de estado, som e tela cheia;
  * Timer personalizado, Sala de Avaliação e Round OBR foram redesenhados;
  * os modais de saída e de fim usam a Stage UI.
* **QuickBrick:**
  * Estratégia, Mapa de calor, Sharks Simulator, Matriz de Risco, Matriz SWOT e Tabela de missões passam para o kit ferramenta (`panel-kit` refeito, sem daisyUI);
  * o Mapa de calor agora segue a proporção do tapete e mostra as zonas das missões do Sharks Simulator;
  * o Criador de Arenas ganhou layout em três áreas, paleta que já pinta, painel contextual, verificação clicável que aponta o problema no mapa e uma biblioteca local com vários arquivos.
* **Painel:**
  * A página inicial é montada por tipo de conta: competidor, mentor, organizador e entusiasta. Ela mostra cards abertos, execuções recentes, próxima competição, metas, sessão ao vivo, presença no último treino, "Precisa de você", desempenho por teste e o ShowLive do organizador.
  * Novo `PageHeader`/`PageShell` aplicado no Stagebook, Lixeira, Kanban, Pastas, LabTest, Anatix, ThinkLab, Calendário, Ligas, Equipes, Configurações e Tags e metas.
  * Na barra lateral, os grupos "/ Ferramentas" e "/ Organizar" ganharam fixados com kicker e troca de espaço em cartão.
  * **Configurações:** menu lateral agrupado (Conta, Acesso, Plataforma e Seus dados) e painel de uso com cards.
  * **Tags e metas:** guia "Tag ou meta?", formulário único com prévia, descrição nas metas, selo de prazo e filtros.
  * **Ligas:** só as ligas implementadas (FLL, FTC e OBR), com novo perfil da FTC e um banner do NECTA com notícias das suas ligas.
  * **Calendário:** visões Mês/Semana/Dia, agenda lateral e dia focável por teclado.
  * **Pastas:** busca com caminho, árvore de subpastas e modo grade/lista lembrado.
  * **Kanban:** o card e as colunas usam diálogos da Stage UI, com tons de prioridade e cor de coluna acessível.
  * **ThinkLab:** a lista ganhou busca e ordenação, e o editor passou para o kit.
  * **QuickBrick Studio:** o caderno e os modais (fotos, comparação de versões) foram refeitos.
* **Novos componentes:**
  * `NavMenu`, `NavRow`, `NavBadge`, `NavDisclosure`, `PageHeader` e `HeaderStat`;
  * `ToolMenu` e `kit-classes` (para editores que montam controles à mão);
  * biblioteca local do QuickBrick (`LocalLibrary`, `ShortcutsDialog`, `StatusBar`);
  * `useUndoable().reset`.

### Stage UI — modo leve e desempenho

* **Detecção:** o novo **modo leve** (`<html data-perf="lite">`) é decidido antes da primeira pintura por um script no `<head>` (`core/perf-script.ts`). Ele liga sozinho com até 2 GB de RAM, até 2 núcleos, até 4 GB com até 4 núcleos, economia de dados ligada ou rede 2g.
  * Nos navegadores que não informam a memória (Safari, Firefox), o `PerfProbe` mede a fluidez uma vez por sessão e liga o modo leve se a tela ficar abaixo de ~28 quadros por segundo.
* **Escolha manual:** em **Configurações → Preferências → Desempenho** dá para escolher **Automático**, **Leve** ou **Completo**. A escolha vale só para aquele navegador.
* **O que sai no modo leve:** só os efeitos que pesam:
  * texturas de papel e grão, desfoque de fundo (`backdrop-filter`), filtros SVG dos stickers e das bordas de seção e enfeites animados em laço;
  * a animação do `Reveal` (o conteúdo aparece direto);
  * o movimento do `TiltCard`, do `Magnetic` e do `Parallax`;
  * dois terços das peças do confete;
  * a reprodução do vídeo de fundo, que fica no poster sem baixar o arquivo;
  * o pré-carregamento dos links (`StageLink`). Na home, isso tirou 67 downloads feitos só durante a rolagem.

  Conteúdo, layout e cores continuam iguais.
* **Para todos os aparelhos:**
  * o halo do fundo trocou `filter: blur(90px)` por um gradiente;
  * a pausa dos enfeites fora da tela não recalcula mais a seção inteira;
  * a animação de visão geral da home e o painel de treino ao vivo param fora da tela;
  * o `BackgroundStars` virou um componente de servidor sem erro de hidratação;
  * o `package.json` deixou de ir para o navegador.
* **Medição:** com a CPU 6× mais lenta, a home passou de ~20 para ~37 quadros por segundo (~46 no modo leve). As páginas da FLL e da OBR chegam a ~60 no modo leve, com cerca de um quarto do trabalho no processador.
* **Novos utilitários:** `useLowPower()`, `isLowPower()`, `setPerfPreference()`, `getPerfPreference()` e as variantes de CSS `perf-lite:` e `perf-full:`.

### FTC — FIRST Tech Challenge

* **QuickScout** (`/ftc/scouting`) substitui o scouting da v2026.9:
  * radar mundial de eventos no mapa;
  * central da competição (`/ftc/scouting/[temporada]/event/[código]`), perfil da equipe (`/team/[número]`) e comparador (`/compare`);
  * favoritos, última equipe e cópia offline no navegador, sem login;
  * os dados vêm da **FIRST FTC Events API**, só pelo servidor, com cache compartilhado e limite de requisições. A integração com a FTCScout e as anotações manuais foram removidas;
  * os links do QuickScout continuam abrindo a estratégia com os parâmetros da partida.
* **Award Explorer** (`/ftc/awards`): catálogo dos prêmios da temporada BIOBUZZ, a partir da seção de prêmios do Competition Manual.
  * Cada prêmio traz critérios oficiais, evidências, checklist e perguntas de entrevista.
  * O que é oficial e o que é sugestão do RoboStage fica separado na tela.
  * Busca, filtro por categoria e checklist salvo por prêmio.
* **QuickDoc** (`/fll/docs/quickdoc`, também nas outras ligas): gerador de documentos para a equipe, como fichas de teste, relatórios de falha, atas e checklists de competição.
  * Os documentos podem ser preenchidos ou ficar em branco para imprimir.
  * Dá para colocar logotipo, cor da equipe e assinaturas, nos formatos A4/A5, em retrato ou paisagem.
  * Exporta em PDF com texto selecionável.
  * Mostra os modelos da liga escolhida e os universais.
* **Cycle Test** (`/ftc/cycle-test`): cronometra ciclos do robô.
  * Registra sucessos e falhas por categoria e mostra indicadores e gráficos.
  * Compara sessões sem declarar vencedor.
  * Tem um modo bancada em tela cheia, atalhos de teclado e recuperação após recarregar.
  * Exporta em CSV e JSON e gera uma versão para impressão.
* **MultiTimer** (`/ftc/timers/multi`): vários cronômetros e contagens regressivas no mesmo painel. Tem grupos que iniciam juntos, avisos com som, modo bancada e tudo salvo no navegador.
* **Pomodoro** também nos timers da FTC, e novos sons para a partida.
* **QuickBrick Studio da FTC:**
  * **Na Mão** (`/ftc/quickbrick/gamepad`): testa gamepads pelo navegador (Gamepad API), monta o mapa de controles por piloto e gera uma ficha em PNG. O diagnóstico aponta possíveis desvios.
  * **Estratégia da Aliança** (`/ftc/quickbrick/alliance-strategy`): prancheta tática da arena BIOBUZZ, com robôs, trajetórias, metas por fase, modelos (Equilibrada, Ofensiva, Setorizada e Cooperativa), reprodução com detecção de conflitos e briefing. Substitui o Strategy Builder: `/ftc/estrategia` redireciona e os planos antigos são convertidos.
  * **DebugDeck** (`/ftc/quickbrick/debug-deck`): analisa logs do robô (logcat do FTC SDK, CSV e JSON) no navegador.
    * Agrupa os eventos e aplica regras para hubs, USB, timeouts, energia, sensores e loop.
    * Mostra a telemetria em gráficos com zoom, correlacionada aos eventos.
    * Gera um relatório com revisão de privacidade antes de compartilhar.
* **Recall da FTC**, com perguntas de mecânica, programação, sensores e estratégia, e **Confia, mas confira!** com a checklist da FTC.

### OBR — Olimpíada Brasileira de Robótica

* **Modalidade Teórica**:
  * `/obr/teorica`: os níveis 0 a 5 com duração, número de questões e fases, e como estudar;
  * `/obr/teorica/provas`: acervo de provas oficiais por nível e ano;
  * `/obr/teorica/testes`: testes de conhecimento com questões autorais (não oficiais).
    * No modo **Treino**, cada resposta é corrigida na hora, com explicação.
    * O **Simulado** segue o ritmo oficial, com relógio, mapa de questões e entrega automática.
    * O resultado vem por tema, e o histórico fica no navegador.
* **Robótica Artística**:
  * **Rubrica de ensaio da entrevista** (`/obr/artistica/rubric`), uma simulação não oficial com base no Manual Nacional:
    * escolha dos 4 recursos, lista do que levar e perguntas de ensaio;
    * critérios em quatro níveis e estimativa de prontidão;
    * cronômetro de 10 minutos e impressão.
  * **Timer de palco** (`/obr/timers/artistica`):
    * chamada, montagem, contagem regressiva, apresentação, desmontagem e palco limpo;
    * faixa válida de 1:30 a 5:00 e janela de 7 minutos;
    * reinícios com −3 pontos e resumo no fim.
  * **Recall da Artística**: tema próprio, fora de "Todas do Resgate". O link direto `?tema=robotica-artistica` abre o tema já escolhido.
* **Pomodoro** (`/obr/timers/pomodoro`): ritmos Clássico, Sprint e Imersão, foco por bloco e contagem que continua certa com a aba em segundo plano.
* **.BUG — jornadas do Resgate**:
  * **Seguidor de Linha** (`/obr/resgate/seguidor-de-linha`): capítulos e laboratórios interativos sobre sensores, calibração, PWM, tração diferencial e controle Bang-Bang, P, PD e PID.
  * **Desafios da Arena** (`/obr/resgate/desafios`): laboratórios de gap, interseções, obstáculos, lombada, rampa e gangorra, resgate, checkpoints, chegada e pontuação da rodada, com base no manual do Resgate 2026, e um quiz. O progresso fica salvo no navegador.
* **QuickBrick Studio da OBR**:
  * **Design de palcos** (`/obr/quickbrick/design-de-palcos`): monta o palco da Artística em 2D e 3D, com plataformas, painéis, rampas, cenografia, iluminação, pistas (inclusive importadas do Criador de Arenas) e posições iniciais.
  * **Criador de cenas e apresentações** (`/obr/quickbrick/mapa-de-palco`, reescrito):
    * storyboard, coreografia de robôs e integrantes com keyframes, timeline com a música, roteiro e cues;
    * ensaio em 2D e 3D e detecção de colisões;
    * verificação das regras da Artística 2026.
    * As apresentações antigas são migradas automaticamente.
  * **Simulador de engrenagens** (`/obr/quickbrick/simulador-de-engrenagens`):
    * engrenagens com perfil evolvente real, montagem e simulação cinemática em 3D;
    * assistente de relação de transmissão e furo personalizável (eixo LEGO, D, hexágono e outros);
    * exportação STL para impressão 3D.
  * **ReflectLab** (`/obr/quickbrick/reflectlab`): sensores de refletância pelo navegador (Web Serial), com configuração por placa (Uno, Nano, Mega e ESP32), calibração guiada, leitura ao vivo, detecção de superfícies, gerador de firmware Arduino e modo demonstração.
* A biblioteca **Bastidores** saiu do site, e a documentação da OBR passou a apontar para a Prova Teórica.

### LabTest

* Os testes ganham um ciclo de vida:
  * concluir registra a data (`completed_at`);
  * um teste concluído só pode ser **reaberto** depois de 2 dias (`reopened_at`);
  * a lista filtra por data de criação e de conclusão.
* Novos gráficos de análise das runs da FLL (`FllRunsCharts`).
* Atalhos de teclado na exportação.
* Formulários de criação e edição na Stage UI.

### Rotas, 404 e soft 404

* **404 de verdade:**
  * páginas de uma competição abertas em outra (`/obr/quickbrick/heatmap`, `/fll/quickbrick/gamepad`) e parâmetros inválidos (`/fll/score/xyz`, `/obr/score/bioglow`) respondiam **200** com o conteúdo errado. Agora respondem **404**, por guardas de servidor em `layout.tsx` (`competitionRouteLayout` e `leagueOnlyLayout`);
  * `/constructor`, `/toString` e outros nomes herdados de `Object` quebravam a página com erro 500. A checagem agora usa `hasOwnProperty`;
  * a página da competição devolvia "Competição não encontrada" com status 200.
* **Login:** o proxy só exige login em `/dashboard` e nas APIs privadas. Antes, qualquer endereço fora de uma lista de rotas públicas ia para o `/sign-in`, inclusive os que não existem.
* **Página 404:** foi refeita, com atalhos para o início e para as três ligas. Dentro do painel, o 404 mantém a barra lateral.
* **Links quebrados corrigidos:**
  * Anatix e Iniciantes da OBR;
  * Bastidores;
  * QuickDoc do menu do site;
  * ShowLive na home do organizador.
* **Redirecionamentos permanentes:**
  * `/docs/quickdoc` → `/fll/docs/quickdoc`;
  * `/obr/anatix` → `/anatix`;
  * `/universe` → `/showlive`;
  * `/stagebook` → `/engrena`.
* **Sitemap:** deixou de listar URLs que davam 404 e redirecionamentos. O QuickDoc tem uma só URL canônica.
* **Teste de links internos:** todo `href` escrito no código precisa levar a uma página que existe.

### ShowLive, onboarding e conta

* A aba `/dashboard/showlive` saiu do painel. O ShowLive abre no próprio app pelo menu lateral, com a mesma conta, e os eventos do organizador continuam na página inicial do painel.
* O onboarding agora confere no banco se está concluído e redireciona sem loop. A página ganhou tela de carregamento.

### Infraestrutura

* Novas migrações:
  * `0014_quickscout`: cache da FTC Events API, limites de requisição e geocodificação. A versão manual fica em `drizzle/manual/quickscout.sql`;
  * `0014_test_completion_lifecycle`: colunas `completed_at` e `reopened_at` em `tests`. Os testes já concluídos recebem a data da última atualização.
* Novas variáveis de ambiente do QuickScout. A API só é chamada em produção com `FTC_API_PUBLIC_ENABLED=true`:
  * `FTC_API_USERNAME` e `FTC_API_TOKEN`;
  * `FTC_API_PUBLIC_ENABLED`;
  * as opcionais `QUICKSCOUT_*`.
* Novas dependências:
  * `@react-three/fiber` e `@react-three/drei` para o Simulador de engrenagens;
  * `maplibre-gl` para o radar do QuickScout;
  * `zod` para validar dados importados.
* `dompurify` atualizado para 3.5.1.
* Ajustes de segurança apontados pelo CodeQL (histórico da Prova Teórica guardado só com os dados necessários).
* Removido `features/thinklab/lib/utils.ts`, que importava `clsx`, que não está no `package.json`, e fazia o `next build` falhar em instalações limpas.
* Novos testes para QuickScout, Award Explorer, QuickDoc, Cycle Test, MultiTimer, DebugDeck, Prova Teórica, Robótica Artística, timers da OBR, .BUG, ReflectLab, Simulador de engrenagens, Criador de cenas, biblioteca local do QuickBrick, menu, modo leve e rotas.
* O `LICENSES.md` passa a listar as dependências diretas que faltavam e o algoritmo mulberry32 (domínio público).

> **A v2026.10 reorganiza o RoboStage por dentro, veste o site inteiro com a Stage UI e dá à FTC e à OBR as ferramentas que faltavam, mais leve em qualquer aparelho.**

---

## [2026.9.1] — Placar completo no LabTest

**Data:** 03/12/2026

Patch de correção da **v2026.9**. No LabTest da FLL, a **inspeção de equipamentos** e os **discos de precisão** passam a aparecer e a somar no placar da **Run completa**, e o histórico do **Round 2:30** passa a mostrá-los em cada lançamento. Não há novas migrações de banco.

### LabTest — FLL · Run completa

* Corrigido o placar da **Run completa**, que somava só as missões: os **discos de precisão** eram registrados mas não pontuavam, e a **inspeção de equipamentos** nem aparecia.
* O registro de execução da Run completa ganha a pergunta **Inspeção de equipamentos** (obrigatória, como no Round 2:30), e a pontuação da execução passa a somar missões, inspeção e discos.
* A execução grava o placar fechado (missões, inspeção e discos), e o servidor passa a aceitar a resposta da inspeção nos testes de Run completa criados só com as missões `M`.
* As **runs completas já gravadas** são recalculadas na leitura: os discos de precisão passam a entrar no total do histórico, dos gráficos e dos treinos. A inspeção fica em 0 nessas runs, porque não foi registrada.
* Nova função `computeFllRunBreakdown` (`utils/labtest/fll-run-score.ts`), com testes.

### LabTest — FLL · Histórico

* O cabeçalho de cada lançamento de round e de run completa passa a mostrar, abaixo da **Pontuação FLL**, os pontos da inspeção e os discos restantes (`Inspeção 20 · Discos 4/6`).
* Ao abrir um desses lançamentos, aparecem os cards **Inspeção de equipamentos (EL)**, com pontos e resposta marcada, e **Discos de precisão (PT)**, com pontos e discos restantes e usados.
* A inspeção deixa de se repetir na grade de missões do lançamento.
* As partes do placar salvas pelo round (missões, inspeção e discos) passam a ser lidas em `utils/labtest/view-data.ts` (`roundBreakdown`).

---

## [2026.9] — Três ligas, uma história

**Data:** 23/11/2026

A nona atualização de 2026 traz a terceira competição para o RoboStage e dá às equipes um lugar para guardar o que viveram. A **FIRST Tech Challenge** chega com arena, montador de estratégia, scouting com dados da FTCScout, pontuador e cronômetro da temporada **BIOBUZZ**. No espaço da equipe nascem o **Diário**, as **Metas** com critérios e o **Legado**, e tudo o que foi criado no espaço pessoal pode ser **transferido para a equipe**. O editor do Stagebook ganha paleta de comandos, abas, blocos sincronizados, blocos inteligentes e menções entre páginas. O **ShowLive entra no painel**, as configurações da conta ganham senha, e-mails, sessões e verificação em duas etapas, e a **Stage UI** passa a desenhar as páginas públicas e os modais do dashboard.

### FTC — FIRST Tech Challenge

* Adicionado o suporte à **FIRST Tech Challenge**, com página própria (`/ftc`), navegação, rotas públicas, banners e ícone da modalidade.
* Nova página da **Arena BIOBUZZ 2026/2027** (`/ftc/arena`), com os elementos de campo, o `ArenaExplorer` interativo, as fases da partida, a tabela de pontos, Ranking Points, faltas e regras-chave.
* Novo **Strategy Builder** (`/ftc/estrategia`) para planejar o TeleOp da aliança em três fases (ciclos, FLOWERS e fechamento), com funções de cada robô, presets, estimativa de pontos e briefing. Os planos ficam salvos no navegador.
* Novo **Scouting** (`/ftc/scouting`), que junta os dados oficiais da **FTCScout** às anotações dos scouts: ranking, OPR, comparação entre equipes, melhores parceiros e simulação da seleção de alianças e dos playoffs. Os registros podem ser importados e exportados em JSON (juntando scouts diferentes) e em CSV.
* As consultas à FTCScout passam pelo servidor, com cache, nas rotas `/api/data/ftcscout/event`, `/search` e `/team-events`. A atribuição à FTCScout aparece em todas as telas que usam os dados.
* Novo **pontuador da FTC**, com as regras da BIOBUZZ, objetivos e faltas por aliança, cálculo automático, registro de execuções de treino e exportação em CSV.
* Novo modo **FTC Match** nos Timers (`/ftc/timers/match`): 0:30 de autônomo, transição de 0:08 e 2:00 de TeleOp, com avisos sonoros a 1:00 e 0:20 e modos só autônomo ou só TeleOp.
* Adicionada a biblioteca de documentos da FTC (`/ftc/docs`, `ftcDocs.json`).
* Os números da temporada (tempos, pontos, RP e faltas) ficam centralizados em `utils/competitions/ftc/biobuzz.ts`.

### Diário

* Adicionado o **Diário** (`/dashboard/diario`), para registrar o que foi feito em cada dia, no espaço pessoal ou da equipe.
* Na equipe, todos os membros leem as entradas de todos, cada um edita só as suas, e técnicos e mentores podem excluir qualquer uma. Criar uma entrada aparece no feed da equipe.
* **Escrever hoje** abre a entrada do dia ou cria uma nova a partir de um template. Os templates prontos podem ser complementados por templates salvos da equipe.
* As entradas são feitas de seções de texto, checklist e itens resolvidos por tipo. O editor salva sozinho, aceita Ctrl+S e avisa ao sair com alterações pendentes. Nada é gravado enquanto a entrada está vazia.
* As entradas aceitam **tags e metas** do sistema universal de etiquetas e **vínculos** com páginas do Stagebook, testes do LabTest, cadernos do QuickBrick e quadros do ThinkLab (até 30 por entrada).
* A página inicial mostra os números do mês, um calendário, o resumo por tipo, filtros por pessoa, meta, tag, dia e tipo, e busca no texto.

### Metas

* Os marcos passaram a se chamar **Metas** e ganharam **critérios de conclusão**. Qualquer membro marca um critério, inclusive pelo Diário. Só técnicos e mentores editam os critérios e concluem ou reabrem a meta.
* A aba **Metas** da equipe foi refeita: números do topo, filtro Em andamento / Concluídas / Todas e um card por meta com prazo, progresso (critérios e cards concluídos do Kanban), itens vinculados e o bloco **No diário**, com mini-gráfico das últimas 8 semanas e atalho para registrar no diário.
* Concluir um critério e concluir uma meta passam a aparecer no feed de atividade.

### Legado da equipe

* Nova aba **Legado**, com a história da equipe por **temporada** e por **competição** (regional, estadual, nacional, internacional ou amistoso), com liga, local, datas e cor.
* Temporadas prontas para FLL (BIOGLOW, UNEARTHED, SUBMERGED e MASTERPIECE), OBR (2023 a 2026) e FTC (BIOBUZZ).
* Cada capítulo guarda resumo, resultado, robô, modalidade, prêmios, momentos marcantes, aprendizados, participantes e **seções de documentação**: texto, links e mídia, placar, ficha técnica, projeto, avaliação dos juízes, linha do tempo, pessoas e apoio. Há modelos de seção por liga.
* Os capítulos guardam referências vivas a páginas, pastas, testes, cadernos, quadros, entradas do Diário, Kanbans, sessões de treino e metas.
* **Sincronizar** sugere os itens do período: testes da temporada ou com rodadas nas datas, sessões de treino, metas concluídas e entradas do diário. Na OBR, entram só os testes OBR do ano.
* Cada capítulo mostra os números do período: rodadas do LabTest, melhor pontuação, entradas do diário, treinos e metas concluídas.

### Transferência para a equipe

* Novo botão **Transferir para equipe** no LabTest, no QuickBrick, no Stagebook, no ThinkLab e em Pastas, visível no espaço pessoal para quem participa de alguma equipe. Na aba Legado, a mesma ação aparece como **Trazer do pessoal**.
* A transferência muda o dono do item, sem fazer cópia: histórico, execuções, fotos e diagramas continuam iguais. Dá para levar até 50 itens por vez.
* Pastas levam junto as subpastas, as páginas e os testes e quadros guardados nelas. Páginas levam as subpáginas.
* As tags viram as tags da equipe com o mesmo nome, os blocos sincronizados usados nas páginas ganham uma cópia na equipe e os vínculos que só fazem sentido no pessoal são removidos. Nomes repetidos recebem " (2)".

### Stagebook — Editor

* Nova **paleta de comandos** (Ctrl/⌘+K) para inserir blocos, ir para um título e buscar no texto de todas as páginas, com o trecho encontrado em destaque.
* Novos blocos: **destaques** (Info, Alerta e Fazer), **seções e títulos recolhíveis**, **equações** em LaTeX (inline e em bloco), **emojis** (`:` + termo ou grade com busca), **sumário**, **linha do tempo**, **abas** e títulos H4 a H6.
* **Colunas** de 2 a 4, ajustáveis, e marcadores personalizados por lista.
* **Blocos sincronizados**: um bloco transformado em sincronizado pode ser usado em várias páginas, e editar em uma muda todas. A barra do bloco mostra onde ele é usado e permite desvincular.
* **Blocos inteligentes**: Ficha do robô (ligada a um caderno do QuickBrick), Checklist de competição, Estratégia de programação (sensores, parâmetros, código e taxa de acerto) e **Decisões**, com o bloco **Histórico de decisões** listando as decisões do espaço.
* **Menções e backlinks**: `@` ou `[[` menciona outra página, e o rodapé lista as páginas que apontam para ela, inclusive as que citam o título sem link.
* **Propriedades da página** (status, prazo, responsável, prioridade e outras).
* Exportação em PDF, HTML e Markdown, com todas as abas e os novos blocos.
* Incorporações do **ThinkLab e do LabTest** com largura, posição e altura ajustáveis. O ThinkLab pode mostrar ou esconder nome e descrição. O gráfico do LabTest permite escolher o tipo, mostrar a média e os valores, filtrar execuções e esconder partes do painel.

### ShowLive

* O **ShowLive entra no painel** (`/dashboard/showlive`): lista os seus eventos com status e atalhos para o hub e o telão, e cria eventos novos com os modelos de desafio e os seus templates.
* A integração usa a mesma conta do RoboStage: o painel chama a API do ShowLive pelo servidor, com a sessão do Clerk.
* Nova opção **ShowLive** em Configurações → Integrações, que mostra ou esconde a ferramenta no menu do painel. Desligar não apaga eventos.
* A página pública do **ShowLive** foi refeita, e a página `/universe` foi removida. O botão **Acessar evento** no menu do site leva direto à entrada de eventos do ShowLive.

### Equipes

* O modal **Nova equipe** foi refeito, com escola ou organização e temporada opcionais e um resumo de como a equipe se organiza.
* Novos verbos no feed de atividade: entradas do diário, critérios e metas concluídos, capítulos do legado, itens guardados no legado e recursos transferidos.

### Calendário

* Os eventos aceitam um **ícone personalizado**, mostrado na grade, nas dicas e nos detalhes. Sem ícone, continua o ponto colorido.
* O modal de eventos foi refeito: não salva sem título ou com o fim antes do início, e mostra mensagens de erro mais claras.
* As cores dos tipos de evento ficaram centralizadas.

### LabTest

* A lista de testes passou a vir ordenada pela **execução mais recente**, e os cards mostram a última pontuação e o número de execuções.
* Novos filtros por nome, modalidade, status (incluindo os ainda não executados) e temporada, e ordenação por execução recente, criação ou mais executados. A busca usa debounce, e os filtros ficam na URL, para compartilhar e voltar pelo navegador.
* Melhorias nos gráficos e nas opções de exibição dos resultados.

### Kanban e QuickBrick

* O modal do card foi refeito, com prioridade em chips coloridos, metas, prazo e confirmação antes de excluir.
* Os formulários de caderno do QuickBrick passaram a usar o novo `FormDialog`.

### Conta e segurança

* Nova seção **E-mail**: adicionar endereços, verificar por código, escolher o principal e remover.
* Nova seção **Senha**: trocar, criar (para quem entra com Google ou outro provedor) ou redefinir com um código no e-mail, com indicador de força e opção de sair dos outros dispositivos.
* **Sessões ativas** com dispositivo, local e IP, e a opção de encerrar as que você não reconhece.
* **Verificação em duas etapas** com app autenticador.
* As ações sensíveis pedem a confirmação de identidade num diálogo próprio do RoboStage, e os erros do Clerk aparecem traduzidos.
* O **tipo de conta** pode ser trocado livremente nas primeiras 48 horas. Depois disso, a troca é pedida à equipe do RoboStage. O servidor valida a regra.
* O avatar no menu leva às configurações da conta, e o rodapé do menu ganhou **Sair da conta**.

### Site e Stage UI

* Adicionada a **Stage UI** (`components/stage`), a biblioteca de componentes do RoboStage, com tipografia, cards, capas, mídia, modais, avisos, animações e o kit para telas de trabalho.
* Nova página inicial, com hero, abas por perfil, cards das competições e ícones próprios para FLL, FTC e OBR.
* Páginas públicas do **LabTest**, do **Stagebook** e do **ShowLive** refeitas, e nova página **Equipe** (`/equipe`).
* As páginas da FLL e da OBR foram reorganizadas, e os componentes de notícias ganharam categorias e imagens alternativas.
* O modal comum do dashboard, as tags, as metas e os avisos (toasts) passaram a usar a Stage UI, sem mudar as chamadas existentes.
* As dicas do menu lateral recolhido não são mais cortadas.

### Desempenho

* As animações respeitam a preferência de movimento reduzido e pausam quando saem da tela.
* O `framer-motion` passou a carregar sob demanda (`LazyMotion`).
* Novo `AmbientVideo`: o vídeo de fundo só baixa perto da tela e pausa fora dela.
* Os banners da página inicial passaram para WebP, e as imagens do Supabase Storage passam pela otimização do `next/image`.

### Infraestrutura

* Novas migrações: `0009_calendar_event_icon`, `0009_showlive_pref`, `0009_synced_blocks`, `0010_journal`, `0011_journal_labels_goals`, `0012_team_legacy` e `0013_team_legacy_obr_docs`, com as versões manuais em `drizzle/manual/`.
* Novas dependências: `katex` e `emojibase-data`.
* Novas rotas: `/api/data/ftcDocs` e `/api/data/ftcscout/*`, adicionadas às rotas públicas do `proxy.ts`.
* Adicionados o `transfer-core`, o `legacy-core`, o `journal-queries`, o `page-links` e o cliente do ShowLive (`utils/showlive/`).
* O adaptador de etiquetas ganhou o método opcional `canWrite`, usado pelo Diário para que só o autor altere as tags e a meta.
* Novos testes para a FTC BIOBUZZ, o Diário, tags e metas do Diário, o Legado e a transferência, os blocos e as ações do editor, as opções de incorporação, os filtros do LabTest, a trava do tipo de conta e o ShowLive no painel.
* Ajustes de segurança na codificação de conteúdo apontados pelo CodeQL.

> **A v2026.9 coloca a FTC ao lado da FLL e da OBR e dá às equipes um jeito de lembrar: o que foi feito no dia, as metas que fecharam e as temporadas que ficam no legado.**

---

## Atualizações na autenticação - 2026-11-20

### Adicionado
- Redirecionamento de usuários autenticados que acessam `/sign-in` ou `/sign-up`: vão para `/dashboard`, ou para `/onboarding` se o onboarding estiver pendente.
- Bloqueio de acesso a `/onboarding` para usuários que já concluíram o onboarding (redireciona para `/dashboard`).
- Resposta `403` em JSON (`"Onboarding pendente"`) para requisições de API e não-GET de usuários com onboarding pendente.
- Variáveis de ambiente de redirecionamento do Clerk:
  - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
  - `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
  - `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard`
  - `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard` (ou `/onboarding`)

### Alterado
- Middleware refatorado: helpers `matchesPattern`, `isAuthPage` e `redirectTo`, e constantes `AFTER_AUTH_PATH`, `ONBOARDING_PATH` e `SIGN_IN_PATH`.
- Matcher do middleware trocado pelo padrão recomendado pelo Clerk: agora ignora só arquivos estáticos por extensão, e não qualquer caminho com ponto.
- Páginas de autenticação movidas para rotas catch-all: `app/sign-in/[[...sign-in]]` e `app/sign-up/[[...sign-up]]`.
- `<SignIn />` e `<SignUp />` com `fallbackRedirectUrl="/dashboard"` e links cruzados (`signUpUrl` / `signInUrl`); props redundantes `path` e `routing` removidas.
- Formulários de autenticação envolvidos em `relative z-10`, para que o `BackgroundStars` não bloqueie os cliques.
- Caminhos de componentes no painel do Clerk apontando para as páginas do domínio do app.

### Corrigido
- Novos usuários não pulam mais o onboarding: a flag `onboardingComplete: false` passa a ser gravada no webhook `user.created`.
- Loop de redirect para `/onboarding` após concluí-lo, resolvido com `user.reload()` antes de redirecionar.

### Configuração necessária
- Clerk → Sessions → Customize session token: `{ "publicMetadata": "{{user.public_metadata}}" }`

## [2026.8.1] — Correções nas Equipes

**Data:** 11/11/2026

Patch de correção da **v2026.8**. Corrige a entrada de novos membros nas equipes, que podiam ficar com o cargo errado ou nem aparecer depois de aceitar o convite. Corrige também os atalhos do dashboard da equipe, que abriam as ferramentas fora da equipe e falhavam ao criar Kanbans. Não há novas migrações de banco.

### Atalhos do dashboard da equipe

* Corrigida a criação de **Kanbans** pela página da equipe, que sempre falhava. A action usava uma transação, e o driver `neon-http` não tem suporte a transações.
* Os atalhos da equipe passam a **ativar a equipe antes de abrir a ferramenta**: StageBook, Agenda, cards atribuídos a você, LabTests e sessões Anatix do feed e das sessões de treino, além do botão **Abrir** das abas. Antes, com o espaço pessoal ativo, o que se criava ficava fora da equipe ou o recurso aparecia como "não encontrado".
* Nova seção **Criar na equipe** na aba Geral, com atalhos para criar um **Kanban**, um **ThinkLab** ou um **LabTest**. Cada atalho abre a aba correspondente com o formulário de criação aberto (`?novo=1`).
* O link **kanban** de "Atribuído a você" passa a levar à aba Kanban da própria equipe.
* O aviso de que o espaço ativo é outro foi atualizado: abrir uma ferramenta por ali já torna a equipe o espaço ativo.

### Membros e convites

* O cargo escolhido pelo técnico no convite passa a valer sobre o papel da Organização no Clerk. Antes, **todo mentor convidado entrava como técnico**.
* Mudanças de papel vindas do Clerk deixam de sobrescrever o cargo na equipe. Um competidor não vira mais colaborador, nem um mentor vira técnico, por causa do `org:admin` ou `org:member`.
* Quem aceita um convite passa a **aparecer na equipe mesmo que o webhook do Clerk não tenha chegado**. As memberships são sincronizadas ao abrir **Suas equipes** ou a página da equipe.
* Erros do Clerk ao convidar, cancelar convite, trocar cargo ou remover membro passam a mostrar o motivo real, como limite de membros da Organização, convite duplicado ou excesso de tentativas. Antes aparecia uma mensagem genérica.
* A lista de **convites pendentes** passa a mostrar todos os convites em aberto. Antes, os mais antigos sumiam, porque só eram consultados os 10 convites mais recentes de qualquer status.
* Convites enviados por mentores deixam de ser recusados quando o papel do mentor no Clerk diverge do cargo no RoboStage.
* Remover ou trocar o cargo de um membro que só existe no banco do RoboStage, sem membership no Clerk, não falha mais.

### Infraestrutura

* Nova rota `/dashboard/team/[id]/abrir?to=…`. Ela confirma que a pessoa é membro, ativa a equipe e só redireciona para caminhos internos do `/dashboard`.
* O mapeamento de cargos do Clerk foi centralizado em `utils/stagebook/clerk-roles.ts`, usado pelo webhook e pela sincronização.
* Adicionado o `syncClerkMembershipsFor` (`utils/stagebook/team-membership-sync.ts`).
* Novos testes para a criação de recursos pela página da equipe (incluindo o cenário sem transações), os links dos atalhos e o mapeamento de cargos.

---

## [2026.8] — Treino em Equipe

**Data:** 08/11/2026

A oitava atualização de 2026 leva o RoboStage para dentro do treino. As equipes ganham **sessões de treino** que reúnem presença, execuções do LabTest e sessões do Anatix num só lugar, uma **escala de funções** por rodada para as competições e um **feed de atividade**. O **Anatix chega à FLL** com robôs LEGO rodando Pybricks, o LabTest ganha um **painel personalizável** com análise missão a missão, as páginas do Stagebook passam a ter **histórico de versões e lixeira**, e o QuickBrick Studio recebe **missões no Sharks Simulator** e **23 novos ladrilhos** no Criador de Arenas.

### Treinos, escala e atividade da equipe

* Adicionadas as **sessões de treino**, dos tipos Treino, Simulado e Competição, com os estados Planejada, Em andamento e Encerrada. Cada equipe tem no máximo uma sessão em andamento por vez.
* Com uma sessão em andamento, as **execuções do LabTest e as sessões do Anatix da equipe entram nela automaticamente**. Um aviso nas telas de execução mostra para qual sessão os dados estão indo, com atalho para encerrá-la.
* Nova página da sessão (`/dashboard/team/[id]/treinos/[sessionId]`), com presença por check-in, execuções agrupadas por teste e por operador, sessões Anatix vinculadas e notas do treino.
* Execuções feitas fora do horário podem ser **vinculadas ou desvinculadas** manualmente da sessão.
* Ao encerrar, a sessão calcula um **resumo**: duração, presentes, execuções, melhor resultado e média de cada teste comparada à sessão anterior, desempenho por operador e por função.
* Sessões em andamento paradas há mais de **6 horas** encerram sozinhas, no horário da última atividade, para não capturar os dados do dia seguinte.
* Nova aba **Treinos** na página da equipe, com as sessões em andamento, planejadas e encerradas.
* Eventos de treino ou competição da equipe no **Calendário** ganharam os botões **Planejar / abrir** e **Iniciar sessão**, que criam a sessão a partir do evento.
* Adicionada a **escala de funções**: uma grade função × rodada (ou sessão inteira) que fica em rascunho até ser publicada. Ao publicar, os escalados recebem uma notificação.
* Em sessões de competição, só técnicos e mentores montam e publicam a escala. Em treinos, qualquer membro pode montar.
* Adicionado o catálogo **Funções da competição** nas configurações da equipe, com cor, descrição, limite de pessoas por rodada e arquivamento sem perder o histórico.
* Na aba Membros, cada pessoa mostra quantas vezes assumiu cada função.
* Na tela de execução de testes da equipe, é possível escolher o **operador** do lançamento, já sugerido pela escala da rodada atual.
* Adicionado o **feed de atividade** da equipe: testes criados e executados, novos recordes, quadros, marcos, entrada e troca de cargo de membros, sessões e escalas. Execuções em sequência do mesmo teste viram uma linha só.
* A aba **Geral** da equipe foi reformulada, com sessão em andamento, treino rápido, o que está atribuído a você, agenda da semana, contagem regressiva para o próximo marco e atividade recente.
* Nova página **Suas equipes**, com acesso ao espaço pessoal e a cada equipe. O novo cabeçalho da equipe substitui a antiga barra lateral.

### Anatix

* O **Anatix chega à FLL**: robôs LEGO com **Pybricks** (SPIKE Prime, SPIKE Essential, Robot Inventor e hubs Powered Up) passam a enviar telemetria em tempo real para o LabTest, com a biblioteca em Python `anatix.py` e o mesmo protocolo v1 da versão Arduino.
* Os laboratórios Anatix ganharam a escolha do robô: **Arduino e outras placas** (cabo USB, Web Serial) ou **LEGO com Pybricks**, conectado por **Bluetooth** (Web Bluetooth) ou **cabo USB** (WebUSB).
* Com o hub conectado, o laboratório inicia e para o programa salvo no hub, e cada execução do programa vira uma sessão gravada.
* Programas de missões sem loop funcionam com `anx.keep_alive()` em paralelo, via `multitask()`.
* Adicionados os exemplos `basico.py`, `missoes_fll.py` e `seguidor_de_linha.py` (seguidor de linha com PID e desvio de obstáculo).
* Adicionada a página **Anatix para FLL** (`/fll/anatix`), com exemplos, referência e downloads da biblioteca e dos exemplos (`/anatix/pybricks/`).
* A página **Anatix** (`/anatix`) passou a apresentar as **duas versões** (Arduino em C e Pybricks em Python), com o uso de cada uma, comparação lado a lado, exemplos e referência das chamadas nas duas linguagens.
* O Anatix aparece nas ferramentas da FLL (menu e página inicial) e passou de "Em breve" para **Completo** no perfil da FLL Challenge.
* O link "Criar laboratório" (`/dashboard/labtest/anatix?novo=pybricks`) abre o formulário já com LEGO/Pybricks selecionado.
* Os laboratórios ganharam um **painel de blocos personalizável**: linhas e áreas no tempo, indicadores com mini-gráfico, comparação de estatísticas, distribuição, correlação, relação X × Y, perfil dos sensores, fatia de tempo em cada estado (`ANX_STATE`), histórico de estados e eventos (`ANX_EVENT`).
* O painel tem janela de tempo comum a todos os blocos, modelos prontos e **exportação e importação do layout** em `.json`.

### LabTest

* A página do teste ganhou o **Meu painel**, com blocos de gráficos e tabelas montados do seu jeito ou a partir de modos prontos: Visão geral, Evolução e tendência, Consistência, Comparar parâmetros, Metas e sucesso, Últimas 5 execuções, Missões FLL e Consistência das missões.
* Novos blocos: evolução por execução (linha, área, barras, empilhado, degraus, dispersão ou radar), tendência com média móvel, indicador, barras de estatísticas, distribuição, relação X × Y, taxa de sucesso, metas, tabela de execuções com exportação em CSV, estatísticas e correlação. Cada bloco pode ocupar 1/4, 1/2, 3/4 ou a largura inteira.
* Adicionada a barra de filtros, por intervalo de execuções, por datas e por busca de número ou observação.
* **Análise da FLL missão a missão**: ranking das missões, tabela de desempenho (tentativas, % que pontuou, % no máximo, aproveitamento, pontos perdidos e tempo médio da 1ª marcação) e mapa de calor missões × execuções.
* As execuções de testes de equipe passaram a registrar **quem operou** o robô.

### Stagebook

* **Histórico de versões** nas páginas: as 5 versões mais recentes ficam guardadas, com "Salvar versão agora" e restauração. Antes de restaurar, o conteúdo atual vai para o histórico.
* **Lixeira**: páginas excluídas podem ser restauradas por 7 dias, com busca, exclusão definitiva e opção de esvaziar a lixeira. Páginas na lixeira deixam de aparecer no Calendário e nos vínculos.
* **Fonte por página**: Padrão, Sans, Serifa, Mono e Manuscrita.
* Novos embeds do QuickBrick Studio: **foto de uma versão do robô** e **diagramas** do caderno, com tamanho pequeno, médio ou largura inteira.
* O salvamento automático passou a lembrar o conteúdo já salvo e a tratar erros de forma mais clara.
* **Fixados** na barra lateral: até 3 testes, quadros do ThinkLab, cadernos do QuickBrick ou páginas por espaço.
* Novo seletor para trocar entre o **espaço pessoal** e as equipes direto da barra lateral.
* O Dashboard passou a cumprimentar cada pessoa de acordo com o seu perfil.

### Kanban

* Os cards ganharam a marcação de **tarefa concluída**, com menu "Concluídas" em cada coluna.
* Nova regra de coluna **Concluir tarefas automaticamente**: cards que entram nela são concluídos e só reabrem ao sair da coluna.
* Novo modal **Editar board**, com nome, descrição e ícone.
* Adicionado o carregamento com esqueleto ao abrir um board.

### Calendário

* A semana passou a começar no **domingo**.
* Corrigido o deslocamento de dias na grade do mês causado pelo fuso horário.

### QuickBrick Studio

* O **Sharks Simulator** ganhou **missões no tapete**: cada missão tem uma zona e um ponto de ativação, e é concluída quando o centro do robô passa perto dele.
* O simulador mostra quando o robô encosta numa missão, o progresso das missões concluídas e o tempo de cada conclusão.
* As missões podem ser criadas, editadas ponto a ponto, removidas, exibidas ou ocultadas no tapete, exportadas e importadas em `.json` e restauradas para o padrão da temporada. As alterações ficam salvas no navegador.
* O **Criador de Arenas** ganhou **23 novos ladrilhos**, organizados em grupos: retas especiais (tracejada, pico, ondulada, ziguezague, ziguezague largo, degraus, escada, serpentina, seta, volta pela borda e fim em T), curvas de 90° (canto, diagonal, chanfro, degrau, gancho e canto na borda), laços e círculos, e ladrilhos com duas linhas independentes.
* Gap e lombada podem ser colocados em qualquer ladrilho com linha. A linha tracejada já vem com gap.
* As marcações verdes passaram a aparecer só nas junções de cada formato, incluindo os quadrantes superiores do cruzamento.
* A análise da arena reconhece as duas junções dos círculos, trata o "Fim em T" como beco sem saída e avisa quando ele está sem as duas marcações verdes.
* A importação de arenas descarta marcações e perigos inválidos para o ladrilho.

### Site e apoio ao projeto

* O repositório passou a exibir o botão **Sponsor** do GitHub, com GitHub Sponsors e Patreon.
* A página **Apoie o RoboStage** foi simplificada, com foco em contribuir com código e divulgar o projeto.
* O rodapé ganhou a coluna **Ecossistema** (Plataforma, ShowLive, Documentação e NECTA).
* As páginas Sobre e Apoie passaram a ler a versão direto do `package.json`.
* O card do Anatix na página inicial passou a apontar para `/anatix` e a citar FLL e OBR.

### Desempenho

* Os plugins do editor que servem só à interação (menus, barras flutuantes, galeria de modelos) passaram a carregar depois do texto, e as páginas abrem mais rápido.

### Infraestrutura

* Novas migrações: `0006_document_history_trash`, `0007_training_sessions_activity` e `0008_user_pins`.
* Novos scripts SQL manuais: `anatix_transport.sql` (coluna `transport` das sessões Anatix) e `board_cards_completion.sql` (conclusão de cards do Kanban).
* Novas permissões de equipe: `session.run`, `session.delete.any` e `roster.manage`.
* Adicionado o `notifyUsers` (`utils/stagebook/notify-internal.ts`), que permite notificar outros membros de dentro de actions já validadas.
* Novos testes para o Anatix com Pybricks, o painel do Anatix, a análise da FLL, o painel do LabTest, histórico e lixeira de páginas, fontes e embeds, fixados, treinos e escala, a página de equipes e os novos ladrilhos do Criador de Arenas.
* Removida a pasta `docs/` com a documentação antiga do projeto.

> **A v2026.8 faz o RoboStage acompanhar o treino de verdade: quem estava, quem pilotou, o que rodou e o que melhorou desde a última vez.**

## [2026.7] — Evolua e Conecte

**Data:** 01/11/2026

A sétima atualização de 2026 é sobre fundação. O RoboStage ganha uma suíte de testes automatizados, as notícias dão lugar ao **NECTA**, um sistema reformulado em que as equipes também podem contribuir, o Dashboard fica muito mais confortável no celular e o round da FLL no LabTest passa a seguir as regras de tempo da mesa. Por baixo, as ações do Stagebook ganham tratamento de erro padronizado, as páginas públicas ficam mais leves e o site passa a ser indexado de forma correta pelos buscadores.

### LabTest

* O round da FLL agora segue as **regras de tempo da mesa**: as missões só podem ser pontuadas com o cronômetro rodando, ficam travadas com ele pausado e, após os 2:30, só as missões que ainda não tinham marcação podem ser preenchidas.
* Registrado o **segundo da primeira marcação** de cada missão (`firstMarks`), indicando se ela aconteceu depois do fim do tempo.
* Zerar o cronômetro agora também limpa a pontuação do round, com confirmação antes de apagar marcações.
* Adicionado o `ObrEntryDetails`: cada rodada da **OBR Resgate** no histórico mostra o placar por parte, perigos superados × tentativas, falhas, desistências, checkpoints e os tempos da sala de resgate.
* Adicionada a análise das rodadas OBR (`ObrRoundAnalysis`) na página do teste.
* Os números de execução passaram a ser **únicos por teste**: duas abas salvando ao mesmo tempo não geram mais execuções com o mesmo número.
* As mensagens de validação ao criar e executar testes ficaram mais claras e consistentes.

### NECTA — Notícias, Eventos, Comunidade, Tutoriais e Atualizações

* O sistema de notícias foi reformulado e passou a se chamar **NECTA**, reunindo notícias, eventos, comunidade, tutoriais e atualizações da plataforma.
* As **equipes agora podem contribuir** com conteúdo, e não apenas a equipe do RoboStage.
* As publicações passaram a ser escritas no editor do NECTA e lidas do Supabase, substituindo os arquivos `.mdx` em `content/news`.
* Rascunhos nunca chegam ao site: só publicações aprovadas e publicadas são exibidas.
* Adicionada a rota `/api/revalidate/news`, chamada pelo editor ao salvar ou excluir uma publicação para atualizar o site na hora.
* Adicionado o campo `updatedAt`, usado no sitemap para informar a última edição de cada publicação.

### Dashboard

* **Layout reformulado para celular**: barra lateral e barra de navegação responsivas, com menu suspenso para as opções no mobile.
* O menu lateral fecha automaticamente ao navegar no celular e mostra com mais clareza a página ativa.
* Melhorada a acessibilidade dos elementos de navegação.
* A exclusão de quadros do ThinkLab passou a pedir confirmação no navegador, com o novo `ConfirmSubmitButton`.
* No ThinkLab da equipe, membros excluem apenas os quadros que criaram; técnicos e mentores podem excluir qualquer quadro.
* As notificações (toasts) ganharam animação em CSS e são anunciadas por leitores de tela.

### FLL

* Adicionada a página **Guia de Missões** (`/fll/docs/missions-guide`), com as missões da temporada explicadas uma a uma.
* O Pontuador da Future Edition passou a receber os dados direto do servidor, já no HTML da página.
* Corrigido o erro de hidratação do **Mapa de Empatia** ao carregar dados salvos no navegador.

### Site

* Página de **Changelog** reformulada, mais legível e responsiva, com nova hierarquia visual.
* Novas imagens de destaque na página inicial, incluindo artes da OBR.
* Novas imagens do ArenaBuilder e do StageMap no QuickBrick Studio.

### Desempenho

* O `framer-motion` deixou de ser carregado em todas as páginas: as animações das notificações passaram para CSS.
* As páginas públicas do **Anatix** e do **LabTest** passaram a ser renderizadas no servidor, com apenas as partes interativas no cliente.
* O catálogo de missões passou a ser servido por temporada (`/api/data/missions/[season]`), em rotas estáticas.
* Os cards do LabTest deixaram de importar o `missions.json` inteiro: as imagens das missões vêm de um módulo gerado (`mission-images.ts`).
* As consultas de usuário, equipe e ligas passaram a ser memorizadas por requisição, evitando repetições no mesmo render.
* O `LiveRefresh` passou a atualizar a cada 30 segundos, sem empilhar atualizações e com atualização imediata ao voltar para a aba.
* O logo da organização na página da equipe passou a ser cacheado por 10 minutos, reduzindo chamadas ao Clerk.

### SEO

* Criada uma lista única de rotas públicas (`utils/competitions/routes.ts`), usada pelo sitemap e pelo controle de acesso — competições novas ficam públicas automaticamente e o sitemap não lista mais URLs inexistentes.
* Definido um domínio canônico único (`utils/competitions/site.ts`) para metadados, sitemap e robots.
* O `robots.txt` passou a bloquear a área logada e as APIs internas, liberando os dados públicos que as páginas usam.
* Deploys de preview deixaram de ser indexados pelos buscadores.

### Correções

* Requisições sem sessão para APIs ou Server Actions agora recebem `401` em JSON, em vez de um redirecionamento que terminava em `405 Method Not Allowed`.
* Corrigida a exclusão de quadros do ThinkLab, que falhava por chamar `confirm()` no servidor.
* Corrigido o espaçamento da estante do caderno no QuickBrick Studio.

### Infraestrutura

* Adicionada a suíte de testes com **Vitest** e **PGlite**, cobrindo rotas públicas, unificação de escopo, ações do Calendário e de Documentos, execuções do LabTest e imagens das missões.
* As ações do Stagebook (Documentos, Kanban, Calendário, ThinkLab, LabTest, QuickBrick, Ligas, etiquetas e marcos) passaram a usar `runAction`, com tratamento de erro padronizado.
* Adicionados `unwrapAction`, `isOwnedByScope`, `requireTeamAccess` e `getUserLeagues` para centralizar resultado de ações, posse de recursos, acesso à equipe e ligas do usuário.
* Adicionada a migração `0005_test_execution_number_unique`, que renumera duplicados existentes e cria a constraint de unicidade.
* Adicionados os scripts `test`, `data:mission-images`, `perf:first-load` e `perf:lighthouse`.
* Removidos o formulário antigo do LabTest (`LabTestForm`, `ResultForm`, `useLabTests`) e a rota `/api/labtest`.
* Removida a dependência `gray-matter`.

> **A v2026.7 não muda a cara do RoboStage — muda o chão onde ele pisa: testes, regras de tempo de verdade no round e um Dashboard que cabe no bolso.**

## [2026.6] — OBR Resgate no laboratório

**Data:** 28/10/2026

A sexta atualização de 2026 aprofunda o suporte à OBR. A modalidade Resgate chega ao LabTest com pontuação, registro de falhas e presets próprios, os testes passam a ser editáveis sem perder o histórico, o QuickBrick Studio ganha a base do StageMap para apresentações de arena e as páginas de documentação e notícias ficam mais fáceis de explorar.

### OBR Resgate

* Adicionado o suporte à modalidade **OBR Resgate**, com lógica de pontuação, registro de falhas e log de resgates.
* Adicionados presets OBR para sensores de cor, seguidor de linha e detecção de vítimas.
* Adicionado o modo `obr` ao `CalibraMode`, integrando presets e tipos OBR aos fluxos de configuração e execução.
* Atualizados os níveis de acesso da OBR e da OBR Resgate no catálogo de recursos por liga.

### LabTest

* Adicionada a página de **edição de testes**, que permite alterar nome, descrição, pasta, etiquetas e marco sem mexer na configuração do teste nem invalidar execuções anteriores.
* A página de execução passou a carregar dinamicamente o fluxo de cada competição, com `ObrRoundExecution` para a OBR e `FllRoundExecution` para a FLL.
* Os resultados das rodadas OBR passaram a ser normalizados e exibidos no histórico de execuções e na visualização do teste, junto aos demais tipos.
* Adicionados **campos calculados**, com fórmulas, campos obrigatórios e valores mínimo e máximo.
* Adicionado o mapa `KNOWN_FIELDS`, que padroniza rótulos, unidades e tipos dos campos, com atenção especial aos parâmetros de PID e giroscópio.
* Adicionadas novas imagens para as configurações de calibração e de runs.
* Melhorados os estados de carregamento e erro na execução de testes.

### QuickBrick Studio

* Criado o módulo **StageMap**, base para montar apresentações de arena com atores, cenas, frames e marcações.
* Adicionados utilitários para criar frames, cenas e atores, com um documento de exemplo.
* Adicionados os tipos `Actor`, `Scene`, `Frame` e `Marking`.
* Adicionadas constantes para as regras da OBR e as propriedades dos atores.

### Documentação e notícias

* Adicionado o componente `DocsSearch` para filtrar os documentos exibidos.
* Adicionado o `NewsUI`, com categorias e metadados das notícias.
* Adicionado o `ArticleClient`, com barra de progresso de leitura e compartilhamento das matérias.
* Adicionados utilitários para buscar, filtrar e formatar notícias.
* Adicionados novos documentos à biblioteca da OBR.
* Atualizados os links de documentos nos guias da FLL.
* Reorganizada a navegação das seções de recursos e ferramentas.

### Correções

* Corrigidas as URLs dos documentos da OBR em `obrDocs.json`.

### Infraestrutura

* As rotas de documentação da FLL e da OBR passaram a usar um utilitário comum de leitura, em vez de ler os arquivos diretamente.
* Adicionados testes para a funcionalidade OBR e para os métodos de cálculo.

> **A v2026.6 leva a OBR Resgate para dentro do laboratório: da calibração dos sensores à pontuação de cada rodada, a equipe testa, registra e analisa tudo no mesmo lugar.**

## [2026.5] — Um ecossistema para cada competição

**Data:** 26/10/2026

A quinta atualização de 2026 consolida o RoboStage como uma plataforma para mais de uma competição. A OBR ganha ferramentas próprias, o Anatix passa a enviar dados do robô em tempo real para o LabTest, o QuickBrick Studio se torna o caderno do robô dentro do Dashboard e o Stagebook recebe etiquetas e marcos universais, ligas, perfis de uso e uma nova gestão de equipes.

### OBR — Olimpíada Brasileira de Robótica

* Adicionado o suporte à OBR no **Confia, mas confira!**, com checklists próprios da competição.
* Adicionado cronômetro ao Pontuador OBR e aprimorada a lógica de pontuação.
* Adicionado o modo **Round OBR** aos Timers.
* Adicionado o modo OBR ao **Recall**, com perguntas e categorias específicas.
* Criada a página **Bastidores**, com uma biblioteca de materiais de estudo e preparação para a OBR.
* Adicionado o componente `LibraryExplorer` para busca e filtragem dos materiais.
* Reformulada a página inicial das competições com as seções de ferramentas, etapas e chamadas para ação (`CompetitionSections`).
* Adicionado o `LivePreview`, uma prévia em tempo real do treino com cronômetro, pontuação e registro das missões.

### Anatix

* Adicionada a conexão USB com robôs através da Web Serial API (`useAnatixSerial`).
* Implementada a decodificação do protocolo do Anatix e o acúmulo dos dados recebidos.
* Adicionados os **Labs Anatix** ao LabTest, com criação, gerenciamento e histórico das sessões.
* Adicionados gráficos de valores ao vivo, marcações na linha do tempo, estados do robô e medição do tempo de execução de trechos do código.
* Adicionados mapas e tabelas para análise dos dados coletados.
* A página pública do Anatix passou para `/anatix`, independente da competição.

### LabTest

* Adicionado suporte à **FLL Future Edition**, com partidas cronometradas, registro de eventos, pontuação por submissão e efeitos sonoros.
* Adicionada a análise das partidas da Future Edition, com evolução da pontuação, desempenho por missão e ritmo da partida.
* Adicionados predefinições do kit **LEGO Education CS & AI**.
* Adicionada a seção **CalibraBot** para calibração de motores, giroscópio e PID.
* Reorganizada a criação de testes em seções (Runs, CalibraBot, personalizados, Kit IA e detalhes do teste).
* Adicionados novos gráficos e o componente `CustomTooltip` para visualização dos dados.
* Aprimorados os cálculos estatísticos com novas métricas.
* Removida a página antiga de Analytics, substituída pelas análises dentro de cada teste.

### QuickBrick Studio

* Integrado o QuickBrick Studio ao Dashboard, com uma área própria de cadernos do robô.
* Adicionados cadernos com versões do robô, vinculados à liga da equipe.
* Adicionado o visualizador 3D de projetos do **BrickLink Studio 2.0** (`.io`), construído com three.js e a biblioteca LDraw.
* Adicionados diagramas de estratégia e missões dentro dos cadernos, com editor dedicado.
* Adicionado envio de arquivos para armazenamento no Cloudflare R2.
* Adicionada a ferramenta **Matriz de Risco**.
* Adicionado suporte a etiquetas nos cadernos do QuickBrick.
* O mapa de calor passou a aceitar um estado inicial, permitindo salvar e retomar o trabalho.

### Stagebook

#### Etiquetas e marcos universais

* Criado um sistema único de **etiquetas (tags)** e **marcos (milestones)** compartilhado entre Kanban, Calendário, ThinkLab, LabTest e QuickBrick.
* Adicionada a página **Etiquetas** no Dashboard, com o `LabelsManager` para criar, editar e excluir etiquetas e marcos.
* Adicionados seletores, chips e controle de cores para etiquetas e marcos.
* Calendário e Kanban passaram a exibir e filtrar etiquetas e marcos.

#### Documentos e pastas

* Adicionadas capas para documentos, com cores, gradientes e imagens (geométrico, montanhas e oceano).
* Adicionados ícones de página com emojis ou ícones vetoriais, fundos e formatos personalizáveis.
* Adicionados **embeds** no editor: cartões do Kanban, eventos do calendário, gráficos do LabTest e quadros do ThinkLab, inseridos pelo menu `/`.
* A página inicial do Stagebook passou a mostrar os documentos recentes.
* Melhorada a árvore de documentos, com dicas de contexto e arrastar e soltar mais confiável.
* Adicionadas cores de pastas para uma identidade visual consistente.
* Melhorado o explorador de pastas.

#### Equipes, permissões e ligas

* Adicionados **perfis de uso**: Competidor, Mentor técnico, Entusiasta e Organizador.
* As regras de criação de equipes passaram a depender do perfil do usuário.
* Adicionada uma matriz de permissões por cargo, com mensagens claras quando uma ação não é permitida.
* Reformulada a área de equipes, com navegação lateral, recursos da equipe, avatares e selos de cargo.
* Adicionada a página **Ligas**, que mostra as competições disponíveis e os recursos liberados em cada uma.
* Adicionado o catálogo de recursos por liga, que define o que cada competição libera dentro do Stagebook.
* Removidas as configurações de organização e o formulário antigo de criação de equipes.

#### Dashboard e configurações

* Adicionadas páginas iniciais do Dashboard adaptadas a cada perfil (competidor, mentor e explorador).
* Reorganizada a página de Configurações em seções: perfil, perfil de uso, preferências, segurança e dados.
* Adicionado o painel de uso, mostrando o consumo de dados pessoais e das equipes.
* Adicionada a limpeza de dados pessoais por categoria.
* Adicionada a preferência de recebimento de convites para equipes.

### ThinkLab

* Adicionados emojis, ícones e imagens como elementos do quadro.
* Adicionadas bibliotecas de emojis por categoria e de ícones Lucide.
* Adicionado cache de imagens para melhorar o desempenho da renderização.
* Adicionados cartões de missões com imagem e texto.
* A exportação em SVG passou a incluir os elementos de mídia.
* Adicionados novos componentes de painel para o editor.

### Roboticar

* Criada a página **Roboticar**, com iniciativas de equipes do Brasil e do mundo.
* Adicionados os números da robótica educacional brasileira, incluindo OBR, FIRST, RoboCup e outras competições.
* Adicionado o gráfico de inscrições da OBR, com visualização em gráfico e tabela.
* Adicionado o explorador de iniciativas com filtros por região e categoria.

### FLL

* Adicionados guias para equipes iniciantes da FLL Challenge e da FLL Explore.
* Adicionado o `GuideChecklist` para acompanhar os primeiros passos da equipe.

### Mapa de Empatia

* Melhorada a responsividade e a usabilidade dos componentes em telas menores.

### Páginas institucionais

* Reformulada a página **Apoie o RoboStage**, com formas de contribuir com e sem código, divulgação e espaço para o futuro apoio financeiro.
* Adicionada a lista de pessoas que contribuíram com o projeto.
* Adicionada a página de **Changelog**, que lê as releases do GitHub e usa o `CHANGELOG.md` como alternativa.
* Reformulada a página do **ShowLive**, com o histórico da ferramenta e os planos para a próxima versão.

### Interface e experiência

* Reorganizada a navegação principal, com selos para itens novos e atualizados.
* Melhorado o `MenuCard`, com número, etiqueta e ação.
* Adicionado fundo animado à página inicial.
* Removida a seção de ferramentas do Footer.
* Melhorada a tela de resultados do Recall, com taxa de acerto e mensagens de acordo com o desempenho.
* Corrigida a formatação de datas no calendário.
* Melhorias de acessibilidade e responsividade em diferentes páginas.

### Correções

* Corrigidos os links da seção de notícias, que agora codificam corretamente os identificadores das matérias.
* Corrigidas as referências de etiquetas nos filtros e na exibição.
* Ajustada a altura dos componentes do caderno do QuickBrick.

### Banco de dados e infraestrutura

* Consolidadas as migrações do Drizzle em uma nova sequência.
* Adicionadas tabelas para marcos, preferências do usuário, Labs Anatix e cadernos do QuickBrick.
* Adicionada a associação dos cadernos do QuickBrick às ligas, com os cadernos existentes vinculados à FLL Challenge.
* Adicionados scripts SQL manuais para a configuração dos novos recursos.
* A senha dos arquivos ZIP do Studio passou a ser lida de uma variável de ambiente.
* Adicionadas as dependências `three`, `@zip.js/zip.js` e `aws4fetch`.
* Atualizados Next.js para 16.4 e React para 19.3.

> **A v2026.5 leva o RoboStage além de uma única competição: OBR, FLL e Anatix passam a conviver no mesmo espaço, com dados em tempo real, cadernos do robô e uma organização de equipes pensada para cada perfil.**

---

## [2026.4] — Novas ferramentas, novas possibilidades

**Data:** 19/10/2026

A quarta atualização de 2026 amplia o ecossistema do RoboStage com novas ferramentas para competições de robótica, criação de arenas, análise de dados e organização de equipes. A versão também aprimora o Stagebook, expande os recursos de colaboração e fortalece a confiabilidade, a documentação e a experiência de uso da plataforma.

### OBR — Olimpíada Brasileira de Robótica

* Adicionado suporte à OBR na estrutura de competições do RoboStage.
* Criada uma página dedicada à apresentação das ferramentas e dos recursos da OBR.
* Adicionado um sistema de pontuação específico para a competição.
* Implementado o cálculo automático da pontuação, incluindo multiplicadores e detalhamento dos resultados.
* Criado o componente `Counter` para facilitar a entrada e o ajuste de valores.
* Atualizada a navegação para incluir a OBR.
* Adicionadas configurações específicas de metadados, ícones e apresentação visual.
* Adicionada uma rota pública para acesso à página da competição.
* Incluídos testes para validar os cálculos de pontuação.

### ArenaBuilder

* Adicionada uma nova ferramenta para criação e gerenciamento de arenas de robótica.
* Implementada a configuração e o posicionamento de elementos no ambiente.
* Adicionada detecção de colisões entre elementos.
* Implementadas funções para análise e validação de projetos.
* Adicionado suporte à configuração de áreas de resgate.
* Implementado o gerenciamento de vítimas, peças e perigos.
* Adicionadas funções para definir formatos de peças e suas interações com os elementos da arena.
* Implementada a exportação de arenas para PNG a partir de SVG.
* Melhorada a experiência de criação e edição em dispositivos móveis.
* Adicionadas interfaces específicas para facilitar a utilização da ferramenta em telas menores.

### Anatix

* Adicionada uma nova página dedicada ao Anatix.
* Integrada a ferramenta à navegação do RoboStage.
* Atualizados os links de acesso e a configuração das páginas de competição.
* Atualizados os elementos visuais e a configuração da apresentação da ferramenta.

### Stagebook

* Expandida a estrutura de organização de documentos e pastas.
* Adicionada uma página dedicada à navegação e ao gerenciamento de pastas.
* Implementadas ações para criação, renomeação e exclusão de pastas.
* Melhorada a integração entre pastas, documentos e painéis de gerenciamento.
* Adicionado suporte à criação de ThinkLabs vinculados a pastas.
* Implementadas verificações de permissões para criação e gerenciamento de ThinkLabs.
* Refatoradas as verificações de propriedade e acesso aos recursos.
* Aprimorado o editor de documentos com suporte à criação, edição e exclusão de tabelas.
* Adicionadas opções de alinhamento e manipulação de tabelas ao editor.
* Implementados recursos de seleção de blocos e arrastar e soltar.
* Adicionadas ferramentas contextuais para edição dos blocos selecionados.
* Refatorados os plugins de seleção e a barra de ferramentas para melhorar a legibilidade e a manutenção do código.

### Calendário

* Aprimorado o calendário com filtros por equipe.
* Adicionado suporte à seleção de múltiplas equipes.
* Implementada a validação de associação do usuário às equipes selecionadas.
* Adicionada uma visualização dos eventos do dia atual.
* Melhorada a apresentação e a organização dos eventos.
* Atualizados os links de acesso ao calendário no Dashboard e na navegação.

### ThinkLab

* Adicionado o ThinkLab, um espaço para organizar ideias, diagramas e evidências.
* Implementada a criação e o gerenciamento de ThinkLabs.
* Adicionado suporte à edição e exclusão de espaços.
* Implementados modais e validações para as operações de gerenciamento.
* Adicionados modelos de diagramas para diferentes atividades, incluindo Ishikawa, matriz 5W2H, mapa de empatia, fluxo de autenticação e arquitetura de microsserviços.
* Criadas funções utilitárias para organização e composição de classes CSS.
* Integrado o ThinkLab ao painel das equipes e à navegação do Stagebook.
* Adicionado suporte à organização dos ThinkLabs em pastas.
* Aprimoradas as verificações de permissões e escopos de acesso.

### Mapa de Empatia

* Adicionada uma ferramenta para criação e gerenciamento de mapas de empatia.
* Implementado o gerenciamento de mapas, incluindo criação, seleção, duplicação e exclusão.
* Adicionado gerenciamento de personas.
* Implementada a edição de informações e o envio de fotos das personas.
* Criado o componente `PersonaBar` para apresentação e busca rápida de personas.
* Adicionadas notas adesivas com edição de conteúdo, alteração de cores e votação.
* Implementada a geração de análises heurísticas.
* Adicionada exportação dos mapas para Markdown e CSV.
* Integrada a ferramenta à navegação do RoboStage.
* Criados tipos específicos para melhorar a segurança e a organização dos dados.

### LabTest

* Melhorada a apresentação dos cartões de testes.
* Aprimorado o tratamento e a exibição das imagens utilizadas nos testes.
* Atualizada a organização visual dos componentes.
* Simplificados os elementos da barra de ferramentas para uma interface mais limpa.

### FLL e carregamento de dados

* Melhorado o tratamento de erros no carregamento de `missions.json`.
* Aprimorada a identificação de respostas inválidas durante a leitura dos dados das missões.
* Melhorado o tratamento de falhas relacionadas à instabilidade das fontes de dados da FLL.
* Adicionadas informações sobre a instabilidade dos sistemas da FLL à área de notícias.

### Interface e experiência

* Atualizada a apresentação visual da página inicial.
* Adicionada uma nova imagem à seção principal.
* Melhorada a apresentação da página de exportação.
* Aprimorados os layouts e a responsividade de páginas e componentes.
* Atualizados ícones, links e elementos de navegação para as novas ferramentas.
* Melhorada a apresentação dos componentes de pontuação.
* Refinados os layouts da página inicial da OBR.
* Atualizados os textos e a organização das páginas de calendário, pastas e LabTest.
* Removida a página de projetos, simplificando a navegação da plataforma.
* Removido o `SmoothScroll` para simplificar o comportamento de rolagem.
* Melhorada a consistência visual entre as diferentes ferramentas.

### APIs, validação e confiabilidade

* Aprimorada a validação dos tipos de relacionamento entre entidades.
* Melhorado o tratamento de erros nas APIs.
* Simplificada a leitura de arquivos JSON.
* Aprimoradas as verificações de propriedade e permissões no ThinkLab.
* Melhorada a confiabilidade das operações de criação, edição e exclusão.
* Corrigidos problemas identificados durante o desenvolvimento das novas ferramentas.

### Documentação

* Ampliada a documentação técnica das páginas da plataforma.
* Adicionada documentação para utilitários e APIs.
* Reorganizados os documentos técnicos para facilitar a consulta e a manutenção.
* Melhorada a estrutura de documentação das ferramentas e dos recursos do RoboStage.

### Arquitetura e manutenção

* Refatorados componentes e plugins para melhorar a legibilidade do código.
* Melhorada a organização das funções utilitárias.
* Atualizadas dependências relacionadas ao editor de documentos.
* Expandida a estrutura de dados para suportar regras de colunas e marcos nos quadros.
* Aprimorada a organização das permissões e dos escopos de acesso.
* Melhorada a manutenção dos componentes e das funcionalidades existentes.

> **A v2026.4 expande o RoboStage com novas ferramentas para competições, criação de arenas, análise e organização de ideias, conectando o desenvolvimento de projetos robóticos a um ambiente cada vez mais completo para equipes e técnicos.**

---

## [2026.3] — Um novo espaço para suas ideias

**Data:** 02/10/2026

A terceira atualização de 2026 amplia o RoboStage para além das ferramentas de competição, introduzindo o **Stagebook**, novos recursos de colaboração, calendário, Kanban e uma nova geração do LabTest.

### Stagebook

* Adicionado o Stagebook, um novo espaço para organizar ideias, estratégias, testes e aprendizados.
* Criada uma nova página dedicada ao Stagebook.
* Adicionados links de acesso ao Stagebook no Navbar e Footer.
* Implementada estrutura de documentos e páginas para organização do conteúdo.
* Adicionado sistema de pastas e hierarquia de documentos.
* Adicionado sistema de tags para organização de documentos e cartões.
* Adicionada estrutura de permissões e escopos.
* Adicionado suporte a organizações e equipes.
* Implementado gerenciamento de membros e funções das equipes.
* Adicionadas configurações da organização.
* Adicionado painel dedicado para equipes.
* Implementado gerenciamento de convites e membros.
* Adicionada atualização em tempo real das atividades das equipes.
* Adicionadas notificações e central de notificações.

### Calendário

* Criada uma nova ferramenta de calendário no Dashboard.
* Adicionado suporte à criação de eventos.
* Adicionado suporte à edição e exclusão de eventos.
* Adicionada navegação entre meses.
* Adicionados diferentes tipos de eventos.
* Implementada vinculação de documentos aos eventos.
* Adicionada possibilidade de desvincular documentos dos eventos.
* Criadas ações de servidor para gerenciamento dos eventos.
* Adicionado suporte a eventos sem data final.
* Melhorado o tratamento de eventos que ocupam múltiplos dias.

### Kanban

* Adicionada uma nova área de gerenciamento de tarefas em formato Kanban.
* Criada estrutura de quadros e colunas.
* Adicionados cartões para organização das atividades.
* Adicionado suporte a tags e responsáveis nos cartões.
* Adicionado sistema de documentos vinculados aos cartões.
* Adicionado histórico de eventos dos cartões.
* Melhoradas as interações e a apresentação dos quadros.
* Adicionados novos controles e ícones para ações dos quadros.
* Melhorada a acessibilidade das ações do Kanban.

### LabTest

* Expandida a criação de testes.
* Adicionados novos modelos e metadados para os testes.
* Melhorada a organização do catálogo de testes.
* Ampliado o suporte aos diferentes modos de teste.
* Melhorada a execução de testes.
* Adicionado suporte a análises dos resultados.
* Adicionados novos componentes para visualização e gerenciamento dos testes.
* Melhorada a apresentação dos últimos testes realizados.
* Adicionados novos controles de filtragem e visualização.
* Melhorada a descrição dos campos dos testes.
* Aprimorado o suporte aos testes da FLL Challenge.
* Melhorado o tratamento dos resultados e execuções.

### Sharks Simulator

* Adicionada experiência mobile ao Sharks Simulator.
* Criado controle de trajetória por toque em dispositivos móveis.
* Adicionado painel mobile para configuração do robô.
* Adicionado painel mobile para gerenciamento de waypoints.
* Adicionada possibilidade de remover waypoints.
* Adicionado controle de velocidade dos waypoints.
* Melhorada a experiência de navegação e interação no simulador.
* Criadas funções para conversão de interações por toque em comandos de trajetória.

### Estratégia e Matriz SWOT

* Adicionado suporte aprimorado para utilização da Matriz SWOT em dispositivos móveis.
* Criado componente específico para experiência mobile.
* Melhorada a responsividade das ferramentas de estratégia.
* Melhorada a interação com elementos da estratégia.

### FLL e Future Edition

* Atualizada a documentação da FLL Future Edition.
* Adicionada nova página de rubricagem da Future Edition.
* Criada navegação específica para a rubricagem da Future Edition.
* Melhorada a integração da Future Edition com a estrutura de competições.
* Atualizados os dados e caminhos das missões da Future Edition.
* Melhorada a documentação das ferramentas e recursos da FLL.
* Adicionadas novas documentações relacionadas às ferramentas da plataforma.

### Autenticação e organizações

* Melhorada a integração com o Clerk.
* Atualizado o gerenciamento de autenticação.
* Adicionado suporte a funções personalizadas nas equipes.
* Melhorada a sincronização entre usuários e organizações.
* Refinado o gerenciamento de escopos e permissões.
* Melhorada a navegação entre diferentes contextos de trabalho.

### Dashboard

* Reformulada a organização do Dashboard.
* Adicionados novos links e áreas de navegação.
* Melhorada a apresentação dos conteúdos.
* Atualizada a navegação para suportar os novos recursos de colaboração.
* Melhorada a experiência de gerenciamento de equipes.

### Interface e experiência

* Melhorias gerais de responsividade.
* Melhorias na experiência mobile.
* Atualizações no Navbar e Footer.
* Melhorias em animações e transições.
* Melhorias na navegação entre páginas.
* Melhorias de acessibilidade em diferentes componentes.
* Melhorias nos estados de carregamento e feedback.
* Integração de notificações Toast para ações do usuário.
* Melhorias gerais de consistência visual.

### Sitemap e páginas públicas

* Substituído o sitemap estático por uma implementação dinâmica.
* Melhorada a geração automática do sitemap.
* Atualizada a indexação das páginas.
* Melhorada a estrutura das páginas públicas.
* Atualizadas páginas relacionadas às novas ferramentas.

### Documentação

* Adicionadas novas documentações para as ferramentas da plataforma.
* Atualizados documentos existentes.
* Ampliada a documentação relacionada à FLL.
* Adicionados conteúdos sobre o Stagebook.
* Atualizada a documentação de recursos e ferramentas.

### Arquitetura e código

* Refatorada a estrutura interna do projeto.
* Melhorada a organização de utilitários.
* Criadas funções compartilhadas para validação.
* Criadas funções compartilhadas para gerenciamento de escopos.
* Criadas funções para gerenciamento de posições em listas.
* Melhorada a organização das permissões.
* Melhorada a tipagem e organização do código TypeScript.
* Atualizadas dependências do projeto.
* Atualizada a integração com Lenis para rolagem suave.

### Correções e estabilidade

* Corrigidos diversos problemas de interface.
* Corrigidos problemas de responsividade.
* Melhorado o tratamento de erros.
* Corrigidos problemas em componentes de navegação.
* Melhorada a estabilidade das novas ferramentas.
* Corrigidos problemas identificados durante o desenvolvimento das novas funcionalidades.

> **2026.3 amplia o RoboStage para um espaço de organização, colaboração e evolução das equipes, conectando planejamento, documentação, testes e acompanhamento em um único ambiente.**

---

## [2026.2] — Fronteiras Reabertas

**Data:** 09/09/2026

A segunda atualização de 2026 marca uma nova fase do RoboStage, com novas ferramentas, o retorno do sistema de usuários, melhorias na experiência da plataforma e uma infraestrutura preparada para os próximos passos do projeto.

### Partiu Mesa!

* Adicionada uma nova ferramenta dedicada ao FLL Challenge.
* Permite realizar testes rápidos de lançamentos na arena.
* Adicionado registro dos resultados dos testes.
* Adicionado acompanhamento do desempenho.
* Adicionada possibilidade de exportar os dados obtidos.

### Confia, mas confira!

* Adicionada uma nova ferramenta de checklist personalizável.
* Permite criar itens próprios de verificação.
* Adicionada organização dos itens do checklist.
* Criada uma experiência voltada à preparação para partidas, treinos e competições.

### Guia de Missões — BIOGLOW Founders Edition

* Adicionada uma nova seção de documentação dedicada ao Guia de Missões da BIOGLOW Founders Edition.
* Disponibilizadas informações sobre os objetivos das missões.
* Adicionadas informações sobre mecanismos e funcionamento.
* Disponibilizadas informações relacionadas à pontuação.

### Sistema de Usuários

* Retornado o sistema completo de usuários.
* Adicionado novo sistema de autenticação utilizando Clerk.
* Adicionado login utilizando contas do GitHub.
* Adicionada verificação de e-mail durante a autenticação.
* Melhorado o gerenciamento de sessões.
* Criada estrutura para gerenciamento de organizações.
* Preparada a infraestrutura para futuros recursos colaborativos.

### Recall

* Flash Q&A foi transformado em Recall.
* Reformuladas as perguntas.
* Reorganizado o conteúdo.
* Ampliado o foco em revisão e recuperação de conhecimento.
* Adicionada nova categoria BIOGLOW.
* Adicionados conteúdos relacionados ao impacto do projeto.
* Adicionados conteúdos relacionados ao processo de pesquisa.
* Adicionados conteúdos relacionados à biodiversidade.
* Adicionados conteúdos para revisão dos conhecimentos adquiridos durante a temporada.

### Interface e experiência

* Melhor organização da navegação.
* Refinamento do Footer.
* Atualização da Central de Ajuda.
* Melhorias na interface da FLL Future Edition.
* Adicionada ferramenta de rubrica de avaliação.
* Correções ortográficas.
* Atualização dos conteúdos relacionados à BIOGLOW.

### QuickBrick Studio

#### Estratégias

* Adicionada ferramenta de borracha ao modo de estratégias.
* Melhorada a experiência de edição e correção dos desenhos.

#### Mapa de Calor

* Aprimorado o brush do mapa de calor.
* Tornados os traços contínuos.
* Melhorada a experiência de desenho.

#### Tabela de Missões

* Corrigidas informações relacionadas às missões exibidas na tabela.

### FLL Future Edition

* Adicionado som ao cronômetro do pontuador.
* Corrigida a responsividade em dispositivos móveis.
* Melhorada a experiência geral de utilização.

### Recursos para equipes iniciantes

* Atualizados os links da área para equipes iniciantes.
* Adicionadas novas seções.
* Reorganizados os conteúdos.
* Melhorada a estrutura para descoberta de recursos.

### Segurança

* Corrigidas vulnerabilidades relacionadas aos links das notícias.
* Reforçada a validação de rotas.
* Melhorada a navegação interna.
* Adicionada verificação de e-mail durante a autenticação.
* Melhorado o controle de acesso aos recursos da plataforma.

### Infraestrutura

* Atualizadas as dependências do projeto.
* Melhorada a indexação do sistema.
* Melhorada a estabilidade e compatibilidade.
* Otimizados processos internos de manutenção.
* Otimizada a infraestrutura de autenticação.
* Atualizados componentes relacionados ao novo sistema de usuários.
* Adicionado o `LICENCES.md`, reunindo uma visão geral das licenças utilizadas pelo projeto.

### Documentação

* Criado um novo espaço dedicado à documentação da plataforma.
* Ampliada a documentação dos recursos.
* Melhorada a explicação do funcionamento interno da plataforma.
* Criada uma estrutura para facilitar a manutenção e futuras contribuições.

> **A v2026.2 — Fronteiras Reabertas — representa a reconstrução da base do RoboStage para uma nova fase, abrindo caminho para experiências mais personalizadas e colaborativas.**

---

## [2026.1] — BIOGLOW™

**Data:** 04/08/2026

A primeira atualização do novo ciclo anual do RoboStage prepara a plataforma para a temporada **FIRST® LEGO® League Challenge BIOGLOW™ 2026/2027**, trazendo novas ferramentas, conteúdos e melhorias de experiência.

### Temporada BIOGLOW™

* Adicionado o pontuador da temporada BIOGLOW™.
* Atualizadas as ferramentas do QuickBrick Studio para o novo tapete da temporada.
* Disponibilizados documentos oficiais da temporada dentro da plataforma.
* Adicionado um novo espaço dedicado à FLL Future Edition.
* Criada uma área de conteúdos voltada para equipes iniciantes.

### QuickBrick Studio

* Novo visual para o Sharks Simulator.
* Novo layout para a ferramenta Matriz SWOT.
* Melhorias na construção de zonas e robôs da ferramenta Estratégia.
* Configurações do pincel aprimoradas na ferramenta Mapa de Calor.
* Padronização visual entre as ferramentas do QuickBrick Studio.

### Interface e experiência

* Melhor contraste e legibilidade no tema escuro.
* Novo layout e novas rotas para os temporizadores.
* Personalização da contagem regressiva do temporizador Round do Robô.
* Melhorias gerais de responsividade.
* Diversos ajustes de interface e usabilidade.

### Correções

* Corrigida a exibição das dicas no Flash Q&A.
* Corrigida a posição de inicialização do robô no Sharks Simulator.
* Atualizadas as perguntas frequentes.
* Atualizado o conteúdo do Help Desk para refletir as ferramentas atualmente disponíveis.

### Performance e segurança

* Corrigidas vulnerabilidades identificadas em dependências do projeto.
* Removidos scripts desnecessários das ferramentas do QuickBrick Studio.
* Reduzido o carregamento desnecessário da aplicação.

### Plataforma

* Melhorias de SEO e indexação das páginas relacionadas à FIRST® LEGO® League.
* Implementação de breadcrumbs dinâmicos e flexíveis.
* Ampliação da acessibilidade com novos atributos ARIA.
* Otimizações internas para melhorar estabilidade, organização e manutenção do código.

> **BIOGLOW™ marca o início do novo ciclo do RoboStage para a temporada 2026/2027.**

---

## [5.1.0] — Releases automatizadas

**Data:** 06/07/2026

A versão 5.1.0 introduziu melhorias no processo de desenvolvimento e publicação do RoboStage.

### Releases

* Adicionado workflow do GitHub Actions para automatização das releases.
* Tornado o processo de versionamento mais consistente.
* Melhorado o fluxo de desenvolvimento contínuo.
* Facilitada a distribuição de novas versões da plataforma.

### Interface

* Atualizados diversos componentes da interface.
* Refinados layouts e estruturas de páginas.
* Melhorada a consistência visual entre diferentes partes da plataforma.
* Realizados ajustes de usabilidade e apresentação.

---

## [5.0.5] — Reimagination

**Data:** 04/07/2026

A versão 5.0 representou uma grande reformulação da plataforma, abrangendo arquitetura, experiência do usuário e organização interna dos serviços.

### Plataforma

* Interface completamente redesenhada.
* Dashboard reimaginado.
* Nova navegação.
* Melhorias de UX em toda a plataforma.
* Novas páginas de erro e manutenção.

### Área do usuário

* Reformulação completa da experiência do usuário.
* Adicionadas novas funcionalidades à conta.
* Melhor organização das informações.
* Melhorias na autenticação e gerenciamento de sessão.

### ShowLive

* Nova experiência para gerenciamento de eventos.
* Expansão das funcionalidades para organizadores.
* Interface modernizada.

### Ferramentas

* Atualizações no QuickBrick.
* Adicionado o Sharks Simulator.
* Melhorias em ferramentas existentes.

### Arquitetura

* Refatoração da autenticação.
* Reorganização da estrutura interna da aplicação.
* Remoção de código legado.
* Remoção de serviços e repositórios não utilizados.
* Melhor organização dos clientes e integrações.
* Preparação da arquitetura para futuras funcionalidades.

### Plataforma institucional

* Criada uma nova central de documentos legais.
* Implementado um modelo de versionamento para documentos.
* Melhorias na landing page.
* Atualizações de SEO.
* Melhorias na estrutura de navegação.

### Correções

* Correções gerais de bugs.
* Ajustes visuais.
* Melhorias de desempenho.
* Correções relacionadas a datas, layouts e estabilidade.

---

## [3.3.4] — Melhorias e estabilidade

**Data:** 06/12/2025

### Melhorias

* Correções relacionadas à segurança do projeto.
* Melhorias na ferramenta Estratégias.
* Melhorias no SHARKS UNEARTHED Simulator.
* Melhorias no InnoLab.
* Melhorias no hub de gerenciamento de eventos do ShowLive.
* Consolidação das atualizações da série 3.0.x e 3.1.x.

---

## [3.0.0] — Documentação & Testes

**Data:** 13/09/2025

A versão 3.0 expandiu significativamente as ferramentas de treinamento, documentação e análise do RoboStage.

### LabTest

* Criação e gerenciamento de testes de missão.
* Integração com Supabase.
* Estatísticas detalhadas.
* Gráficos e tabelas de resultados.
* Diferentes modos de visualização.
* Edição e exclusão de testes existentes.

### QuickBrick Studio

* Criado o ambiente para planejamento de estratégias de mesa.
* Suporte a múltiplas temporadas e missões.
* Adicionado o QuickBrickCanvas.
* Organização visual de estratégias.
* Camadas e ferramentas de desenho.

### Matriz SWOT

* Criada ferramenta para documentação de estratégia de mesa.
* Adicionado o SWOTCanvas.
* Exportação para PNG.
* Exportação para PDF.

### Dashboard

* Novo layout de navegação.
* Novo Navbar.
* DashboardLayout responsivo.
* Roteamento baseado em hash para seções internas.
* Página de Settings para gerenciamento de conta e parâmetros.

### Interface

* Refinamento geral da UI/UX.
* Melhorias em cores.
* Suporte aprimorado aos temas claro e escuro.
* Melhorias de responsividade.
* Novos componentes de feedback visual.
* Toasts e estados de carregamento.

### Código

* Refatoração para melhorar legibilidade.
* Melhorias na tipagem TypeScript.
* Organização interna aprimorada.

### Correções

* Correções de pontuação no ShowLive e FLL Score.
* Ajustes no criador de estratégias do QuickBrick.
* Correções de tipagem nas propriedades das missões.
* Melhor tratamento de erros no AuthForm.
* Ajustes no comportamento do ModalLabTest.

---

## [2.2.0] — Estabilidade

**Data:** 30/08/2025

Última atualização da linha 2.x antes da evolução para a versão 3.0.

### Adicionado

* Melhorias gerais na plataforma.
* Preparação da arquitetura para a próxima versão principal.

### Correções

* Correções de pequenos problemas de exibição.
* Ajustes de estilos.
* Refinamentos de layout.
* Correções de inconsistências no fluxo interno.
* Melhorias de responsividade.
* Ajustes de compatibilidade com navegadores.
* Correções de problemas menores de carregamento.

### Manutenção

* Atualização geral das dependências.
* Manutenção do código.

---

## [2.0] — Usuários e Eventos

**Data:** 16/08/2025

### Plataforma

* Reformulação das estruturas relacionadas a usuários.
* Reformulação das estruturas relacionadas a eventos.
* Melhor organização dos dados.
* Melhorias na manutenção do código.

### Performance

* Redução de mais de 450 linhas de código.
* Otimização da estrutura interna.
* Redução do consumo de recursos.

### Funcionalidades

* Novos recursos para gerenciamento de usuários.
* Novos recursos para gerenciamento de eventos.
* Experiência mais robusta para usuários e organizadores.

---

## [1.3-beta] — FLL Score & QuickBrick Studio

**Data:** 13/07/2025

Esta versão marcou a introdução de ferramentas importantes para treinamento e estratégia de equipes FLL.

### FLL Score

* Criado sistema configurável de pontuação.
* Seleção de missões.
* Cálculo automático da pontuação.
* Suporte às regras da temporada.

### QuickBrick Studio

* Criada ferramenta para planejamento de estratégias.
* Desenho diretamente sobre o tapete oficial da competição.
* Ferramentas de marcação para criação de estratégias visuais.

### Eventos

* Refatoração do gerenciamento de eventos.
* Melhor organização dos dados por sala e equipe.

### Interface

* Redesenho da interface.
* Melhorias de navegação.
* Experiência mais fluida.

### Correções

* Remoção de conteúdos e scripts obsoletos.
* Correção de estados inconsistentes durante edição de dados e pontuações.

---

## [1.2-beta] — Interface & Personalização

**Data:** 20/06/2025

### Equipes

* Adicionado novo tipo de conteúdo para equipes.
* Suporte completo na interface administrativa.

### Configurações de eventos

* Criada página de configurações do evento.
* Personalização de temas.
* Seleção de cores.
* Preview visual.
* Configurações operacionais.
* Configurações de exibição.

### Interface

* Formulários de tema com preview dinâmico.
* Nova navegação lateral.
* Adicionada opção de configurações.
* Removidos controles obsoletos.
* Reorganização visual da interface.

### Experiência

* Redirecionamento automático quando uma sala não é encontrada.
* Melhorias no GlobalError.
* Feedbacks mais claros para o usuário.
* Atualizações visuais no `globals.css`.
* Maior utilização de variáveis do Tailwind CSS.

### Backend

* Nova rota de API para atualização de prêmios vinculados às salas.
* Melhor tratamento de erros nos endpoints.
* Logs aprimorados para debugging.
* Integração refinada com Supabase.

---

## [1.1-beta] — Correções e refatoração

**Data:** 01/06/2025

### Middleware

* Correção do armazenamento de cookies para visitantes.
* Correção do armazenamento de cookies para voluntários.
* Padronização da verificação de sessão.

### Hero

* Correção da exibição nas rotas `/create-room` e `/enter`.
* Correção do ícone central.
* Melhor comportamento em telas menores.
* Ajuste de largura fluida.

### Arquivos estáticos

* Correções no carregamento de arquivos da pasta `public`.
* Normalização dos caminhos para ambientes locais e de produção.

### Painel administrativo

* Corrigida a remoção de equipes.
* Corrigida a exibição do nome da equipe.
* Melhorada a persistência das atualizações.
* Adicionados alertas visuais para pontuações.
* Corrigido o campo `urlPath`.

### Visitantes

* Atualização automática ao detectar mudanças no backend.
* Reduzida a necessidade de atualização manual da página.

### Login

* Corrigido o campo de login para aceitar `Ctrl + V`.

### Voluntários

* Melhorado o controle de confirmação e desistência.
* Ajustados os formulários de seleção de salas e categorias.
* Melhorada a sincronização com o backend.

### Refatoração

* Reorganização dos arquivos.
* Remoção de componentes não utilizados.
* Padronização de nomes, props e diretórios.
* Melhor controle de estado.

---

## Histórico

O RoboStage evoluiu de uma plataforma inicialmente voltada ao gerenciamento de eventos e pontuação para um ecossistema de ferramentas para equipes, técnicos, mentores, organizadores e árbitros da robótica.

Atualmente, a plataforma reúne ferramentas como:

* **Stagebook** — documentos, pastas, equipes, etiquetas e marcos.
* **QuickBrick Studio** — planejamento estratégico, cadernos do robô e documentação técnica.
* **LabTest** — testes, calibração e análise de desempenho.
* **Anatix** — dados do robô em tempo real via USB.
* **ThinkLab** — brainstorming, pesquisa e diagramas.
* **Kanban** e **Calendário** — organização de tarefas e do tempo da equipe.
* **ArenaBuilder** — criação de arenas de robótica.
* **ShowLive** — gerenciamento de torneios e eventos.
* **Timers** — cronômetros para diferentes atividades.
* **Recall** — revisão por perguntas e flashcards (antigo Flash Q&A).

A plataforma atende à **FIRST® LEGO® League** e à **Olimpíada Brasileira de Robótica (OBR)**, com estrutura preparada para outras competições.

---

## Versionamento

A partir da versão **2026.1**, o RoboStage passa a utilizar o formato:

```text
YYYY.N
```

* `YYYY` — ano da atualização.
* `N` — ordem da atualização dentro do ano.
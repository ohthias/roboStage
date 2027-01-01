# Política de Cookies

**Última atualização: 30 de dezembro de 2026**

Esta Política explica quais cookies e outras formas de armazenamento no navegador o **RoboStage** usa, para que servem e como você pode controlá-los.

Ela complementa os **[Termos de Uso](/legal/terms)** e a **[Política de Privacidade](/legal/privacy)**.

## 1. Resumo

* O RoboStage **não usa cookies de publicidade** nem cookies que acompanham você em outros sites.
* Os cookies que usamos servem para **manter você conectado** e **lembrar escolhas que você fez**.
* As estatísticas de visita e de desempenho do site são medidas **sem cookies**.
* Muitas ferramentas guardam o seu trabalho **só no seu navegador**. Esses dados não chegam ao RoboStage, a menos que você escolha salvar ou importar algo na sua conta.

Como todos os cookies atuais são necessários para o site funcionar ou guardam uma escolha sua, não exibimos um aviso de consentimento. Se um dia passarmos a usar cookies que não sejam necessários, vamos pedir sua permissão antes.

## 2. O que são cookies e armazenamento local

**Cookies** são pequenos arquivos de texto que um site grava no seu navegador e lê nas visitas seguintes.

O **armazenamento local** (`localStorage`), o **armazenamento de sessão** (`sessionStorage`) e o **IndexedDB** são recursos do navegador que fazem papel parecido. Eles guardam dados no seu aparelho, mas não são enviados automaticamente ao servidor a cada página aberta.

## 3. Cookies que usamos

### 3.1. Essenciais: login e segurança

A autenticação do RoboStage é feita pelo **Clerk**, nosso provedor de login. Quando você entra na sua conta, o Clerk grava cookies para manter a sessão ativa e protegê-la.

| Cookie | Quem grava | Para que serve | Duração |
|---|---|---|---|
| `__session` | Clerk | Comprova que você está conectado. | Curta (renovado automaticamente enquanto você usa o site) |
| `__client_uat` | Clerk | Indica se há uma sessão ativa no navegador. | Até você sair ou a sessão expirar |
| `__refresh_*`, `__clerk_handshake`, `__clerk_handshake_nonce` | Clerk | Renovam e validam a sessão com segurança. | Curta |
| `__client` | Clerk, no domínio de autenticação | Identifica o navegador junto ao serviço de login. | Definida pelo Clerk |

Os nomes e as durações exatas são definidos pelo Clerk e podem mudar com atualizações do serviço. Mais detalhes estão na política de cookies do próprio Clerk.

Sem esses cookies não é possível entrar na conta nem usar as áreas que exigem login.

O site é entregue pela **Cloudflare**, que o protege contra ataques. Se ela pedir uma verificação de segurança, grava o cookie `cf_clearance`, que comprova que você passou por ela e evita repeti-la. A duração é definida pela Cloudflare. Quem não recebe a verificação não recebe esse cookie.

### 3.2. Funcionais: escolhas que você fez

| Cookie | Para que serve | Duração |
|---|---|---|
| `stagebook_team_id` | Lembra qual espaço está ativo no painel: o seu pessoal ou o de uma equipe da qual você é membro. Não é lido por scripts da página (`HttpOnly`). | 1 ano, ou até você trocar de espaço |
| `rs_prova_` seguido de um código | Criado quando alguém começa uma prova sem login. Serve para continuar a prova e ver o resultado neste aparelho. Não guarda nome nem respostas. | 30 dias |
| `confere-ai-state` e variações por competição (como `confere-ai-state-obr` e `confere-ai-state-ftc`) | Guarda o progresso do checklist do **Confere Aí** sem precisar de login. Quando a lista fica grande demais para um cookie, o conteúdo passa para o armazenamento local e o cookie guarda só uma marca leve. | 1 ano |

## 4. Armazenamento no navegador

Além dos cookies, o RoboStage usa o armazenamento do navegador para que as ferramentas funcionem sem login e para lembrar preferências de interface.

### 4.1. Preferências de interface

* **Tema claro ou escuro** (`theme`, no armazenamento de sessão).
* **Modo leve**, que reduz animações em aparelhos mais lentos (`stage:perf` e `stage:perf:probe`).
* **Acessibilidade**: suas escolhas de movimento, contraste e atalhos de teclado (`stage:motion`, `stage:contrast` e `stage:shortcuts`).
* **Abertura do site**, para não repetir a animação inicial na mesma aba (`stage:preloaded`).
* **Liga escolhida na página inicial** (`home:league`).
* Posição e estado de painéis em ferramentas como o QuickBrick Studio.

As preferências da sua conta, como menu lateral, convites para equipes, notificações e e-mails de novidades, ficam salvas na conta e não no navegador.

### 4.2. Trabalho feito nas ferramentas

Muitas ferramentas guardam o que você cria **apenas neste navegador e neste aparelho**. Entre elas:

* ferramentas do **QuickBrick Studio** (por exemplo: construtor de arena, estratégia da aliança, mapa de calor, matriz de risco, simuladores, ReflectLab, Stage Map);
* timers, Partiu Mesa e Cycle Test;
* respostas de uma prova em andamento, só até chegarem ao servidor;
* quizzes e históricos de estudo, como a OBR Teórica (com login, o histórico da Teórica fica na sua conta);
* programas do Simulador do Resgate, com a arena e o robô escolhidos (`obr-simulador:v1`);
* os jogos em andamento e as estatísticas do **Torque** (`torque:v1`). As tentativas são enviadas ao servidor só para conferir as letras, sem identificar você, e não são guardadas. A palavra criada para uma turma fica só no link, cifrada;
* mapa de empatia, QuickDoc, rubricas e modelos do diário.

O simulador de engrenagens e algumas ferramentas do QuickBrick usam o **IndexedDB** para guardar projetos maiores.

### 4.3. LabTest

No **LabTest**, os testes, versões, execuções e conclusões ficam salvos na sua conta. Algumas partes, porém, ficam só no navegador:

* painéis salvos, destaques marcados com estrela e modelos de painel;
* projetos locais que o LabTest pode ler para você importar, como planos da Estratégia da Aliança, sessões do Cycle Test e arenas da OBR.

Esses projetos locais só saem do aparelho quando você escolhe importá-los para um teste.

### 4.4. Atenção

Dados guardados só no navegador **não têm cópia no RoboStage**. Eles se perdem se você limpar os dados do site, usar uma janela anônima ou trocar de navegador ou aparelho. Quando a ferramenta oferecer exportação, faça uma cópia do que for importante.

## 5. Estatísticas sem cookies

Usamos o **Vercel Web Analytics** e o **Vercel Speed Insights** para saber quais páginas são visitadas e se o site está rápido. Essas ferramentas **não gravam cookies** e não identificam você entre sites. Elas recebem dados como página visitada, site de origem, país, tipo de aparelho e navegador, e tempos de carregamento.

Para limitar o uso abusivo de algumas consultas públicas, como as do QuickScout, calculamos um código a partir do endereço IP (um *hash*). O endereço IP em si não é guardado.

## 6. Conteúdo de terceiros

* **Vídeos do YouTube e do Vimeo** só são carregados quando você clica para assistir. Usamos o modo de privacidade reforçada do YouTube (`youtube-nocookie.com`) e pedimos ao Vimeo que não rastreie a visita (`dnt=1`). A imagem de capa de vídeos do YouTube vem dos servidores do YouTube, que recebem o seu endereço IP ao exibi-la.
* **Links para outros sites**, como os de organizações de competições e redes sociais, levam a páginas com as próprias políticas de cookies.

## 7. Permissões do navegador

Algumas ferramentas pedem acesso a recursos do seu aparelho, sempre com a sua autorização no navegador:

* o **Anatix** pode se conectar ao robô por cabo (Web Serial) ou Bluetooth (Web Bluetooth) para receber telemetria;
* ferramentas de controle podem ler controles de jogo (Gamepad).

Essas permissões não são cookies. Você pode revogá-las a qualquer momento nas configurações do navegador.

## 8. Como controlar cookies e dados do navegador

Você pode ver, bloquear ou apagar cookies e dados de sites nas configurações do seu navegador. Os principais navegadores explicam como fazer isso nas suas páginas de ajuda.

Ao fazer isso:

* bloquear os cookies essenciais impede o login;
* apagar os cookies funcionais faz o site esquecer o espaço ativo e o progresso do Confere Aí;
* apagar os dados do site remove o trabalho guardado só no navegador.

## 9. Alterações nesta Política

Esta Política pode mudar quando o RoboStage ganhar novos recursos ou trocar de fornecedor. A data no início da página indica a versão em vigor.

Se passarmos a usar cookies que não sejam necessários, como de publicidade ou de medição que identifique você, vamos pedir sua permissão antes de gravá-los.

## 10. Contato

Dúvidas sobre esta Política podem ser enviadas pelos canais oficiais do RoboStage.

* **Site:** https://www.robostage.com.br
* **E-mail:** [robostage.dev@gmail.com](mailto:robostage.dev@gmail.com)

[ Voltar ](/legal)

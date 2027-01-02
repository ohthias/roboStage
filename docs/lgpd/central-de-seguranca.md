# Central de Segurança: guia da revisão

Fila em `/dashboard/moderacao/seguranca`. Código em `features/trust/`.

## Quem entra

`ADMIN_USER_IDS` ou `TRUST_REVIEWER_IDS` (ids do Clerk separados por vírgula), ou `publicMetadata.role` = `admin` ou `trust_reviewer`. Moderador do Faz Parte (`eet_moderator`) não vê esta fila. **Tenha duas pessoas:** ninguém decide um caso em que está envolvido.

## Para ligar

1. `npm run db:migrate` (arquivo `0030_central_de_seguranca.sql`), antes do deploy.
2. `TRUST_REVIEWER_IDS` na Vercel. Os avisos de caso novo só chegam a quem está nas duas variáveis, não a quem tem só o papel no Clerk.
3. Opcional: `TRUST_INBOX_EMAIL`, que recebe um e-mail em caso urgente (só o protocolo).
4. `RESEND_API_KEY` e `EMAIL_FROM`. **Sem elas, conta de menor de 12 anos não consegue pedir a autorização e o painel dela não abre**, inclusive o de quem já usava.
5. No Clerk, Webhooks: marque `session.created`, para as entradas aparecerem no histórico.

## Filas

| Fila | O que fazer |
|---|---|
| Denúncias | Urgentes primeiro. Ligue a conta pelo e-mail exato, aplique a medida se couber e encerre com uma resposta |
| Segurança | Falhas relatadas e contas invadidas |
| Integridade | Leia a explicação antes de decidir. Sem resposta, espere 7 dias |
| Acessos recusados | Tentativas seguidas sem permissão. Quase sempre é alguém sem o cargo certo |
| Dados pessoais | Prazo legal de 15 dias. O sistema só acompanha: corrigir e apagar é à mão |
| Contestações | De preferência, outra pessoa decide |
| Medidas, Responsáveis, Registro | Consulta |

## Tolerância zero

Conteúdo sexual com menor ou aliciamento: não copie nem baixe a imagem. Guarde o endereço, tire do ar, suspenda, comunique (Disque 100, Polícia Federal) e só então responda. O aviso à pessoa não diz que houve denúncia.

## O que o sistema garante

- Nenhum alerta restringe conta sozinho. A partir de um alerta, restrição exige a explicação ou 7 dias, mais o problema confirmado. Risco imediato dispensa isso e fica no registro.
- Medida sobre a própria equipe do RoboStage não sai por aqui.
- A auditoria é gravada antes da ação. O banco recusa mudar ou apagar antes de 5 anos.
- "Baixar meus dados" traz o que a pessoa enviou, nunca que há um caso sobre ela.

## Ajustar o Stage Integrity

Limites em `features/trust/lib/integrity-rules.ts`. A fila mostra quantos alertas de cada regra terminaram sem problema: regra que quase sempre termina assim deve ficar mais folgada.

## Relação com o robostage-admin

O admin tem a própria tabela de pedidos (`privacy_requests`) e suspende pelo Clerk. Esta fila é independente: usa `safety_cases` e `account_measures`. Falta decidir se o admin passa a ler estas tabelas. Os números de seção que ele cita são os dos Termos de setembro.

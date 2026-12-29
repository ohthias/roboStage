# LGPD no RoboStage

Documentos internos. Rascunho técnico: revise com um advogado antes de tratar como definitivo.

- [registro-tratamento.md](registro-tratamento.md): que dados existem, para quê e por quanto tempo (art. 37).
- [plano-incidente.md](plano-incidente.md): o que fazer se vazar algo (art. 48).
- [chaves.md](chaves.md): onde fica cada chave e como trocar.
- [riscos-por-produto.md](riscos-por-produto.md): riscos e proteções de cada produto (ECA Digital).
- [central-de-seguranca.md](central-de-seguranca.md): como revisar denúncias, alertas e medidas.
- [impacto-faz-parte.md](impacto-faz-parte.md): riscos do Faz Parte e do uso por menores (art. 38).

## Corrigir a faixa de idade de alguém

Não existe tela para isso, de propósito. Depois de confirmar o pedido (de menor: com o responsável), rode no Neon, tudo de uma vez:

```sql
BEGIN;
SET LOCAL robostage.corrigir_idade = 'sim';
UPDATE users SET age_band = '18_plus' WHERE id = 'user_…';
COMMIT;
```

Valores: `under_12`, `12_17`, `18_plus`. Sem a segunda linha, o banco recusa (`drizzle/0020_banco_protegido.sql`). Anote data e motivo.

## Falta decidir

- [ ] Quem é o controlador (nome e CPF ou CNPJ). Entra na seção 1 da Política de Privacidade.
- [ ] Quem é o encarregado (art. 41). Entra na seção 17.
- [ ] Contratos de tratamento de dados com Clerk, Vercel, Neon, Cloudflare, Supabase e Resend, com o mecanismo de transferência internacional.
- [ ] Como confirmar que quem autoriza a conta de um menor de 12 anos é mesmo o responsável. Hoje basta o link enviado ao e-mail que a criança informa.

## Regras para código novo

1. Toda função exportada em arquivo `"use server"` confere login e espaço (`tests/isolamento.test.ts`).
2. Toda coluna com id de pessoa entra em `features/stagebook/lib/person-columns.ts` (`tests/account-erasure.test.ts`).
3. Serviço novo acessado pelo navegador entra em `lib/security/headers.ts`.
4. Mudou texto legal de forma relevante? Atualize `features/account/lib/legal-version.ts`.
5. Lista de ids vinda do navegador passa por `requireUuidList`; lista de tipos, por `uniqueKinds`. Nada de `sql.raw` ou `unsafe`.
6. Ação que custa caro (e-mail, arquivo, criação em massa) ganha um limite em `lib/security/limits.ts` com `limitAction`. As outras já entram no limite geral do `proxy.ts`.
7. Mudou prazo de guarda? `features/account/lib/retention.server.ts` e a seção 10 da Política andam juntos.
8. Ação que apaga, exporta, publica ou muda acesso chama `recordAccountEvent`. Texto que sai da plataforma passa por `useDataGuard`.
9. Ação que a pessoa precisa conseguir fazer com a conta suspensa usa `requireSignedInUser`; todas as outras, `requireAuthenticatedUser`.

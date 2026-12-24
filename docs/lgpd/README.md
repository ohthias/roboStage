# LGPD no RoboStage

Documentos internos. Rascunho técnico: revise com um advogado antes de tratar como definitivo.

- [registro-tratamento.md](registro-tratamento.md): que dados existem, para quê e por quanto tempo (art. 37).
- [plano-incidente.md](plano-incidente.md): o que fazer se vazar algo (art. 48).
- [chaves.md](chaves.md): onde fica cada chave e como trocar.
- [impacto-faz-parte.md](impacto-faz-parte.md): riscos do Faz Parte e do uso por menores (art. 38).

## Corrigir a faixa de idade de alguém

Não existe tela para isso, de propósito. Depois de confirmar o pedido (de menor: com o responsável), rode no Neon:
`UPDATE users SET age_band = '18_plus' WHERE id = 'user_…';` (valores: `under_12`, `12_17`, `18_plus`). Anote data e motivo.

## Falta decidir

- [ ] Quem é o controlador (nome e CPF ou CNPJ). Entra na seção 1 da Política de Privacidade.
- [ ] Quem é o encarregado (art. 41). Entra na seção 17.
- [ ] Contratos de tratamento de dados com Clerk, Vercel, Neon, Cloudflare, Supabase e Resend, com o mecanismo de transferência internacional.
- [ ] Como confirmar a autorização do responsável em contas de menores de 12 anos.

## Regras para código novo

1. Toda função exportada em arquivo `"use server"` confere login e espaço (`tests/security.test.ts`).
2. Toda coluna com id de pessoa entra em `features/stagebook/lib/person-columns.ts` (`tests/account-erasure.test.ts`).
3. Serviço novo acessado pelo navegador entra em `lib/security/headers.ts`.
4. Mudou texto legal de forma relevante? Atualize `features/account/lib/legal-version.ts`.
5. Mudou prazo de guarda? `features/account/lib/retention.server.ts` e a seção 10 da Política andam juntos.

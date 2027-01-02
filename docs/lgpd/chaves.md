# Chaves e acessos

Regra: chave só existe nas variáveis da Vercel, marcada como **Sensitive**, com valor diferente em produção e em prévia. O navegador nunca recebe nenhuma.

| Variável | Para quê | Se vazar |
|---|---|---|
| `DATABASE_URL` | Banco (Neon) | Troque a senha da role no Neon |
| `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` | Login e avisos do Clerk | Gere outra no painel do Clerk. Links de arquivo abertos param de funcionar |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Arquivos | Crie outro token no Cloudflare e apague o antigo |
| `RESEND_API_KEY` | E-mail ao responsável | Apague no Resend e crie outra só de envio |
| `NEWS_REVALIDATE_SECRET`, `CRON_SECRET` | Chamadas internas | Troque dos dois lados |
| `STUDIO_ZIP_PASSWORD` | Abrir arquivos .io do Studio | Sem risco para contas |
| `FILE_LINK_SECRET`, `QUICKSCOUT_RATE_SALT` | Opcionais. Sem elas, derivam de `CLERK_SECRET_KEY` | Troque |

## O que o navegador vê

- `NEXT_PUBLIC_*`: público por definição. Nunca ponha segredo aí.
- Chave pública do Clerk (`pk_…`): feita para ser pública.
- Ao **enviar** um arquivo, a URL do R2 com o id da chave. É o identificador, não a chave secreta: serve só para aquele arquivo e vence em 5 minutos.
- Ao **ler** um arquivo, só `/api/arquivos/<código cifrado>`, que funciona na sessão de quem pediu.

## Permissão mínima

- [ ] R2: token só do bucket do RoboStage, "Object Read & Write". Bucket sem acesso público.
- [ ] Neon: o site usa a role `robostage_app`, que não é dona das tabelas (`drizzle/manual/papel_minimo.sql`; teste antes num branch). Migrações usam a dona.
- [ ] Trocar as chaves a cada 6 meses e quando alguém sair do projeto.
- [ ] Verificação em duas etapas no GitHub, Vercel, Clerk, Neon, Cloudflare, Supabase e Resend.

## Travas automáticas

- `drizzle/0020_banco_protegido.sql`: o banco recusa mudar a faixa de idade e mexer no registro "Desconhecido".
- `lib/security/limits.ts`: limite geral por minuto (300 gravações por conta, 60 por endereço sem login, 900 leituras e 6000 buscas que o próprio site faz para os links) e limites próprios para o que custa caro.
- `drizzle/0030_central_de_seguranca.sql`: auditoria só de inclusão; evidência e explicação do Stage Integrity não mudam.
- `tests/attacks.test.ts`: tentativas de injeção, listas repetidas e abuso.
- `npm run build` termina com `scripts/check-client-secrets.mjs`: se um segredo aparecer no que vai para o navegador, o deploy falha.
- `tests/security.test.ts`: variável secreta só pode ser lida em arquivo de servidor.

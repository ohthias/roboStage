# QuickScout — central de inteligência competitiva da FTC

`/ftc/scouting` · **Encontre. Analise. Conecte.** Público, gratuito, sem login e sem registro manual de scouting.

## Rotas

| Página | O quê |
|---|---|
| `/ftc/scouting` | Radar: pesquisa universal, mapa-múndi (MapLibre, sob demanda), lista, filtros, card/bottom sheet do evento |
| `/ftc/scouting/[season]/event/[code]?tab=` | Central da competição: visão geral, minha equipe, partidas (`&match=Q12`), ranking, equipes, análises, alianças, playoffs, premiações |
| `/ftc/scouting/[season]/team/[n]` | Perfil da equipe na temporada (histórico por evento, evolução de OPR) |
| `/ftc/scouting/[season]/compare?teams=1,2,3&event=CODE` | Comparador de 2–4 equipes (no evento ou na temporada) |

Endpoints internos (todos com limite por visitante, validação Zod e erros sanitizados):
`GET /api/quickscout/events?season=`, `GET /api/quickscout/events/[season]/[code]`,
`GET /api/quickscout/analytics/[season]/[code]`, `GET /api/quickscout/teams/[season]/[n]`,
`GET /api/quickscout/search?season=&q=`, `POST /api/quickscout/refresh`, `GET /api/quickscout/status`.

## Fluxo de dados

```
FIRST FTC Events API v2.0 → lib/server/first-client.ts (server-only, allowlist, host fixo)
→ lib/schemas.ts (Zod tolerante) → lib/normalize.ts → lib/server/cache.ts (memória + quickscout_cache)
→ lib/calculations/* (motor analítico) → app/api/quickscout/* → componentes
```

Nenhum componente cliente fala com a FIRST. A chave vive só em `lib/server/config.ts`.

## Configuração

`.env.example` lista tudo. Modos (`lib/server/config.ts`):

- **live**: `FTC_API_PUBLIC_ENABLED=true` + `FTC_API_USERNAME`/`FTC_API_TOKEN`.
- **fixtures**: fora de produção (dev/preview) ou `?demo=1`. Dados simulados, sem rede, com faixa "Dados simulados".
- **disabled**: produção sem a flag. Nenhuma chamada à FIRST; a página oferece a demonstração.

**Só ligue `FTC_API_PUBLIC_ENABLED` depois que a FIRST confirmar o uso público.** Não use um token pessoal de desenvolvimento na ferramenta pública.

Banco: rode `drizzle/manual/quickscout.sql` (ou `0014_quickscout.sql`) no Neon — tabelas `quickscout_cache`, `quickscout_rate_limits`, `quickscout_geocodes`.

## Onde mexer

- Temporada nova: `lib/adapters/` (copie `biobuzz.ts`, registre em `ADAPTERS`) e `SEASONS` em `lib/constants.ts`.
- **Pendente:** conferir os nomes dos campos do `/scores` da BIOBUZZ (2026) no OpenAPI oficial quando publicados (`adapters/biobuzz.ts`).
- Intervalos de cache: `TTL` em `lib/server/sync.ts` (propostos, não limites oficiais).
- Limites: variáveis `QUICKSCOUT_*` (ver `.env.example`).
- Geocodificação: desligada; `QUICKSCOUT_GEOCODER=nominatim` geocodifica cidades sem coordenadas oficiais (cache permanente). Sem coordenada, o evento fica só na lista.
- Integração TeleOp: `lib/teleop-link.ts` (a Estratégia lê `?from=quickscout&match=&alliance=&teams=&opponents=&oppProj=`).

## Testes

`tests/quickscout-analytics.test.ts` (OPR/DPR/CCWM, projeções, simulador), `tests/quickscout-data.test.ts`
(fusos, estados, normalização, validação, pesquisa, TeleOp, pipeline simulado), `tests/quickscout-security.test.ts`
(allowlist/SSRF, Authorization só no servidor, 304, 401/403, Retry-After, tamanho, orçamento global, cache
compartilhado, cooldown de atualização, rate limit no banco, respostas sem credenciais, modo desativado,
separação servidor/cliente e varredura de `.next/static`).

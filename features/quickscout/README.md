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
FTCScout (api.ftcscout.org: REST v1 + 1 consulta GraphQL fixa)
→ lib/server/ftcscout-client.ts (server-only, allowlist, host fixo)
→ lib/schemas.ts (Zod tolerante) → lib/normalize.ts → lib/server/cache.ts (memória + quickscout_cache)
→ lib/calculations/* (motor analítico) → app/api/quickscout/* → componentes
```

**Por que o FTCScout:** ele espelha a FTC Events API da FIRST e reúne todos os eventos da FTC do
mundo numa API aberta, sem chave. Nenhum componente cliente fala com o FTCScout; tudo passa pelo servidor.

Chamadas por evento (todas com cache, ETag e TTL adaptativo):

| Recurso | Rota do FTCScout |
|---|---|
| Lista da temporada | `GET /rest/v1/events/search/:season` |
| Evento | `GET /rest/v1/events/:season/:code` |
| Partidas + placares | `GET /rest/v1/events/:season/:code/matches` |
| Participações (ranking: rank, RP, TB, V-D-E) | `GET /rest/v1/events/:season/:code/teams` |
| Elenco com nomes e cidades | `POST /graphql` (`ROSTER_QUERY`, texto fixo) |
| Premiações | `GET /rest/v1/events/:season/:code/awards` |
| Equipe / eventos / premiações | `GET /rest/v1/teams/:n`, `/teams/:n/events/:season`, `/teams/:n/awards?season=` |
| Pesquisa por nome | `GET /rest/v1/teams/search?searchText=&limit=10` |

O que muda em relação à FIRST:

- **Coordenadas:** o FTCScout não tem. A cidade é procurada numa base offline
  (`features/quickscout/data/cities.tsv.gz`, ~135 mil cidades com 1.000+ habitantes, GeoNames CC-BY 4.0
  via all-the-cities, MIT), em `lib/server/gazetteer.ts`: instantâneo (~80 ms para carregar, uma vez por
  instância), sem rede. Sem a cidade, usa o estado ou o país. Só esses casos vagos vão para o Nominatim
  (OSM) em segundo plano, com cache em `quickscout_geocodes`. Toda posição é marcada como aproximada.
  Para regenerar a base: `node scripts/generate-quickscout-cities.mjs <cities.pbf> features/quickscout/data/cities.tsv.gz`.
- **Alianças:** o FTCScout não publica a seleção; elas são reconstruídas pelos papéis
  (Captain/FirstPick/SecondPick) nas partidas de playoff, numeradas pelo ranking do capitão.
- **Classificação para a próxima fase (advancement):** não existe no FTCScout; a seção não aparece.
- Os links "ver evento" apontam para o FTCScout; a página oficial da FIRST continua no card do evento.

## Configuração

Sem credenciais. Modos (`lib/server/config.ts`):

- **live** (padrão): consulta o FTCScout.
- **fixtures**: `?demo=1` ou `QUICKSCOUT_FIXTURES=true`. Dados simulados no formato do FTCScout, sem rede, com faixa "Dados simulados".
- **disabled**: `QUICKSCOUT_ENABLED=false`. Nenhuma chamada externa; a página oferece a demonstração.

O FTCScout pede para não abusar da API: o orçamento global (`QUICKSCOUT_UPSTREAM_PER_MINUTE`, padrão 60/min
somando todas as instâncias), o cache compartilhado e o lease entre instâncias continuam valendo.

Banco: rode `drizzle/manual/quickscout.sql` (ou `0014_quickscout.sql`) no Neon — tabelas `quickscout_cache`,
`quickscout_rate_limits`, `quickscout_geocodes`. As chaves de cache do FTCScout têm o prefixo `fs:`
(entradas antigas da FIRST são ignoradas e expiram sozinhas).

## Onde mexer

- Temporada nova: `lib/adapters/` (copie `biobuzz.ts`, registre em `ADAPTERS`) e `SEASONS` em `lib/constants.ts`.
  Os nomes dos campos de placar seguem os descritores do FTCScout (`packages/common/src/logic/descriptors/seasons/`).
- Intervalos de cache: `TTL` em `lib/server/sync.ts` (propostos, não limites oficiais).
- Limites: variáveis `QUICKSCOUT_*` (`QUICKSCOUT_UPSTREAM_PER_MINUTE`, `QUICKSCOUT_VISITOR_PER_MINUTE`,
  `QUICKSCOUT_TIMEOUT_MS`, `QUICKSCOUT_MAX_RESPONSE_BYTES`…).
- Localização: base offline sempre ativa; o refinamento pelo Nominatim é opcional
  (`QUICKSCOUT_GEOCODER=none` desliga, `QUICKSCOUT_GEOCODE_BATCH`, padrão 8, cidades por requisição).
- Integração TeleOp: `lib/teleop-link.ts` (a Estratégia lê `?from=quickscout&match=&alliance=&teams=&opponents=&oppProj=`).

## Testes

`tests/quickscout-ftcscout.test.ts`: allowlist e host fixo, consulta GraphQL fixa, sem Authorization, ETag/304,
404/400/429, modos, normalização (evento, partidas, ranking, alianças, elenco, premiações), pipeline real com
`fetch` simulado (incluindo cache) e pipeline simulado completo.

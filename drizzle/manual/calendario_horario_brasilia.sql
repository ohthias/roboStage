-- OPCIONAL. Corrige o horário dos eventos criados antes de `feat/calendario`.
--
-- O formulário mandava "19:00" sem fuso e o servidor, em UTC, guardava 19:00 UTC:
-- o evento aparecia às 16:00. O código novo guarda certo, mas não mexe no que já
-- existe. Só rode se o servidor de produção estava em UTC (padrão da Vercel).
--
-- 1. Troque a data pela hora do deploy (com fuso) nos dois comandos.
-- 2. Rode o SELECT e confira com alguém da equipe alguns horários que conhece.
--    Se alguém já tinha compensado à mão, a coluna "vai_ficar" estará errada.
-- 3. Rode o UPDATE UMA vez só. Rodar de novo soma mais 3 horas.
--
-- Ficam de fora: dia inteiro (é só data) e eventos do NECTA (já vinham certos).

select title,
       start_at at time zone 'America/Sao_Paulo' as aparece_hoje,
       (start_at + interval '3 hours') at time zone 'America/Sao_Paulo' as vai_ficar
from calendar_events
where all_day = false and necta_slug is null and updated_at < '2027-01-01T00:00:00-03:00'
order by start_at desc
limit 100;

-- update calendar_events
-- set start_at = start_at + interval '3 hours', end_at = end_at + interval '3 hours'
-- where all_day = false and necta_slug is null and updated_at < '2027-01-01T00:00:00-03:00';

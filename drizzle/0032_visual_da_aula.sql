-- Como a aula aparece no telão: tema, letra, capa e desenho de cada slide.
-- Rodar ANTES do deploy (`npm run db:migrate`). Pode rodar mais de uma vez.
-- Só acrescenta: aula sem escolha usa o visual claro.

ALTER TABLE "teaching_docs" ADD COLUMN IF NOT EXISTS "look" jsonb;

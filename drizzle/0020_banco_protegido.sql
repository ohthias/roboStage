-- Travas no banco (LGPD, parte 3). Pode rodar antes ou depois do deploy, e mais de uma vez.
-- São a segunda porteira: valem mesmo que uma tela ou ação nova esqueça a regra.

-- 1. A faixa de idade é respondida uma vez. Mudar depois só pelo caminho de
--    docs/lgpd/README.md, com a permissão ligada na mesma transação.
--    Os nomes são os que já estão em produção: outros apps podem usar
--    `robostage.corrigir_idade`.
CREATE OR REPLACE FUNCTION "robostage_trava_idade"() RETURNS trigger LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'pg_temp' AS $$
BEGIN
	IF current_setting('robostage.corrigir_idade', true) IS DISTINCT FROM 'sim' THEN
		RAISE EXCEPTION 'a faixa de idade não pode ser mudada' USING ERRCODE = 'check_violation';
	END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS "users_trava_idade" ON "users";
CREATE TRIGGER "users_trava_idade" BEFORE UPDATE ON "users"
	FOR EACH ROW WHEN (OLD."age_band" IS NOT NULL AND NEW."age_band" IS DISTINCT FROM OLD."age_band")
	EXECUTE FUNCTION "robostage_trava_idade"();

-- 2. Só valores conhecidos. NOT VALID: não recusa a migração por causa de linha antiga.
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_age_band_check";
ALTER TABLE "users" ADD CONSTRAINT "users_age_band_check"
	CHECK ("age_band" IS NULL OR "age_band" IN ('under_12', '12_17', '18_plus')) NOT VALID;

-- 3. "Desconhecido" assina o conteúdo de quem excluiu a conta. Sem ele, a
--    próxima exclusão falharia; com nome ou e-mail, atribuiria autoria a alguém.
CREATE OR REPLACE FUNCTION "robostage_protege_desconhecido"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD."id" = 'deleted_user' THEN
		IF TG_OP = 'DELETE' THEN
			RAISE EXCEPTION 'O registro "Desconhecido" não pode ser apagado.' USING ERRCODE = 'check_violation';
		ELSIF NEW."id" <> OLD."id" OR NEW."email" IS DISTINCT FROM OLD."email" OR NEW."name" IS DISTINCT FROM OLD."name" THEN
			RAISE EXCEPTION 'O registro "Desconhecido" não pode ser alterado.' USING ERRCODE = 'check_violation';
		END IF;
	END IF;
	RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS "users_protege_desconhecido" ON "users";
CREATE TRIGGER "users_protege_desconhecido" BEFORE UPDATE OR DELETE ON "users"
	FOR EACH ROW EXECUTE FUNCTION "robostage_protege_desconhecido"();

-- Papel mínimo para o site (LGPD, art. 46). OPCIONAL e com calma: teste antes num
-- branch do Neon. O site passa a ler e gravar dados sem poder criar, mudar ou
-- apagar tabelas, então uma falha no código não derruba a estrutura.
--
-- 1. Rode este arquivo com o usuário DONO das tabelas (o de hoje).
-- 2. Crie a senha à parte, sem salvar em arquivo:
--      ALTER ROLE robostage_app LOGIN PASSWORD '…';
-- 3. Troque só o DATABASE_URL da Vercel. Migrações continuam com o dono.
-- 4. Confira: login, criar página, prova, excluir conta de teste.
-- Para voltar atrás: devolva o DATABASE_URL antigo.
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'robostage_app') THEN
		CREATE ROLE robostage_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
	END IF;
END $$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO robostage_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO robostage_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO robostage_app;

-- Tabela criada depois por este mesmo dono já nasce com o acesso.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO robostage_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO robostage_app;

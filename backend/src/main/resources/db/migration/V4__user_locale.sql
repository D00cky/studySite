-- Idioma preferido da interface e do conteúdo. Lido do banco em /api/auth/me (não fica no
-- AppUser da sessão), para que uma troca em outro navegador valha em todas as sessões.
ALTER TABLE app_user
    ADD COLUMN locale text NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR', 'en'));

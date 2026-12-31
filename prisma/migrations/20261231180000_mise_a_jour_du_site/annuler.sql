-- Annule 20261231180000_mise_a_jour_du_site. Aucune annonce n'est concernée :
-- la table ne contient que deux dates. Revenir d'abord à l'ancienne version de
-- l'admin, sinon son bouton « Mettre le site à jour » disparaît simplement.
BEGIN;
DROP TABLE "SitePublication";
DO $$ BEGIN
  IF to_regclass('"_prisma_migrations"') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261231180000_mise_a_jour_du_site';
  END IF;
END $$;
COMMIT;

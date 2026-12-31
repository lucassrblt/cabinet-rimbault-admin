-- Annule 20261231180000_mise_a_jour_du_site. Revenir d'abord à l'ancienne version
-- de l'admin. Elle n'accepte que trois places à l'accueil : les biens placés en 4
-- et 5 perdent leur place, sinon elle refuserait de les enregistrer. Rien d'autre
-- ne change dans les annonces.
BEGIN;
UPDATE "Property" SET "homeOrder" = NULL WHERE "homeOrder" > 3;
DROP TABLE "SitePublication";
DO $$ BEGIN
  IF to_regclass('"_prisma_migrations"') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261231180000_mise_a_jour_du_site';
  END IF;
END $$;
COMMIT;

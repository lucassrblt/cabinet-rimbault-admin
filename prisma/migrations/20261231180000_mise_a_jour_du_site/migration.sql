-- Suivi de la mise à jour du site : une table à part, rien d'autre n'est touché.
-- L'ancien code et l'API ne la lisent pas : ils fonctionnent avant comme après.
-- Annulation : annuler.sql, dans ce dossier.

-- CreateTable
CREATE TABLE "SitePublication" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "changedAt" TIMESTAMP(3),
    "requestedAt" TIMESTAMP(3),

    CONSTRAINT "SitePublication_pkey" PRIMARY KEY ("id")
);

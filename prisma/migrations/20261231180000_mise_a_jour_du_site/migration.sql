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

-- L'interface publique de Supabase ne doit ni lire ni écrire cette table. L'admin
-- s'y connecte avec le compte qui la crée : cette protection ne l'arrête pas.
ALTER TABLE "SitePublication" ENABLE ROW LEVEL SECURITY;

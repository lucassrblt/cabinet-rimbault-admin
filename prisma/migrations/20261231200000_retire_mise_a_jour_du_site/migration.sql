-- Le site lit les annonces en direct : le suivi de ses mises à jour ne sert plus.
-- Que 20261231180000_mise_a_jour_du_site ait été appliquée ou non, cette commande
-- convient : sans la table, elle ne fait rien. Aucune annonce n'est touchée.
-- À lancer une fois la nouvelle version de l'admin en ligne.
DROP TABLE IF EXISTS "SitePublication";

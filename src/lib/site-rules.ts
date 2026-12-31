/**
 * Ce que le site montre, et pourquoi un bien n'y est pas. Copie des règles de
 * la vitrine (`scripts/annonces.mjs` et `scripts/traduire.mjs`) : les deux
 * doivent changer ensemble. Sans accès à la base : utilisable à l'écran.
 */

/** L'accueil montre trois biens en grand, puis deux en petit. */
export const HOME_LARGE_PLACES = 3;
export const HOME_PLACES = 5;

/** « Vendus par notre agence » : trois ventes, sinon la section est masquée. */
export const SALES_PLACES = 3;

const ONLINE_STATUSES = ["DISPONIBLE", "SOUS_OFFRE", "SOUS_COMPROMIS"];

type SiteDate = string | Date | null | undefined;

/** Les seules données d'un bien dont dépend sa présence sur le site. */
export interface SiteProperty {
  status: string;
  isPublished: boolean;
  transactionType: string;
  homeOrder?: number | null;
  publishedAt?: SiteDate;
  createdAt?: SiteDate;
  soldAt?: SiteDate;
  finance?: {
    price?: number | null;
    charges?: number | null;
    depot?: number | null;
    chargesType?: string | null;
  } | null;
  characteristics?: { surface?: number | null } | null;
  images?: { url: string }[] | null;
}

const time = (date: SiteDate) => (date ? new Date(date).getTime() : 0);

/** Bien dont la vente ou la location est terminée, ou retiré. */
export const isClosed = (status: unknown) =>
  status === "VENDU" || status === "LOUE" || status === "ARCHIVE";

/** Vrai si modifier ce bien peut changer une page du site. */
export function isOnSite(property?: {
  status: string;
  isPublished: boolean;
} | null): boolean {
  return Boolean(
    property?.isPublished &&
      (property.status === "VENDU" || ONLINE_STATUSES.includes(property.status)),
  );
}

/** Ce qui empêche un bien à vendre ou à louer d'être en ligne. Vide : il l'est. */
export function whyNotOnline(property: SiteProperty): string[] {
  const { finance, characteristics, images, transactionType } = property;
  const reasons: string[] = [];

  if (!ONLINE_STATUSES.includes(property.status)) {
    return ["son statut le retire du site"];
  }
  if (!property.isPublished) reasons.push("l'annonce n'est pas publiée");
  if (!["VENTE", "LOCATION"].includes(transactionType)) {
    reasons.push("le site ne montre que les ventes et les locations");
  }
  if (!finance?.price) reasons.push("le prix manque");
  if (!characteristics?.surface) reasons.push("la surface manque");
  if (!images?.some(({ url }) => url.startsWith("https://"))) {
    reasons.push("il n'y a aucune photo");
  }
  if (transactionType === "LOCATION") {
    if (finance?.charges == null) reasons.push("les charges manquent");
    if (finance?.depot == null) reasons.push("le dépôt de garantie manque");
    if (finance?.chargesType === "FORFAIT") {
      reasons.push("le site ne sait pas encore montrer des charges au forfait");
    }
  }
  return reasons;
}

/** Biens en ligne, dans l'ordre du site : places choisies, puis plus récents. */
export function onlineProperties<T extends SiteProperty>(properties: T[]): T[] {
  return properties
    .filter((property) => whyNotOnline(property).length === 0)
    .sort(
      (a, b) =>
        (a.homeOrder || 99) - (b.homeOrder || 99) ||
        time(b.publishedAt ?? b.createdAt) - time(a.publishedAt ?? a.createdAt),
    );
}

/** Ce qui manque à une vente pour pouvoir être montrée. */
export function missingForSale(property: SiteProperty): string[] {
  const reasons: string[] = [];
  if (!property.soldAt) reasons.push("la date de signature manque");
  if (!property.characteristics?.surface) reasons.push("la surface manque");
  return reasons;
}

/** Ventes que l'accueil montre : les trois plus récentes parmi les publiées. */
export function salesOnHome<T extends SiteProperty>(properties: T[]): T[] {
  return properties
    .filter(
      (property) =>
        property.status === "VENDU" &&
        property.isPublished &&
        missingForSale(property).length === 0,
    )
    .sort(
      (a, b) =>
        time(b.soldAt) - time(a.soldAt) || time(b.createdAt) - time(a.createdAt),
    )
    .slice(0, SALES_PLACES);
}

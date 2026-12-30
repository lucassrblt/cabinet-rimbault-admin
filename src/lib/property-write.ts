import type { Prisma, RoomType, Orientation } from "@prisma/client";

/**
 * Écriture d'un bien : partie commune à la création (POST) et à la
 * modification (PUT).
 *
 * Règle : seule une clé présente dans le corps est écrite. Une clé absente ne
 * touche pas à la base, une clé envoyée vide l'efface.
 */

type Body = Record<string, unknown>;

export const MAX_FEATURED = 3;
export const MAX_HIGHLIGHTS = 3;

/** Erreur de saisie : le message est montré tel quel à l'agent (réponse 400). */
export class PropertyInputError extends Error {}

const TEXT_FIELDS = [
  "siteName",
  "sitePresentation",
  "locationHint",
  "surroundings",
  "optionLabel",
  "recentWorks",
] as const;

const DATE_FIELDS = ["availableFrom", "publishedAt", "soldAt"] as const;

function toText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) {
    throw new PropertyInputError("Une date est invalide.");
  }
  return date;
}

/** Dates envoyées par le formulaire. Absentes, elles gardent leur valeur en base. */
export function propertyDates(body: Body) {
  const data: Partial<Record<(typeof DATE_FIELDS)[number], Date | null>> = {};
  for (const field of DATE_FIELDS) {
    if (body[field] !== undefined) data[field] = toDate(body[field]);
  }
  return data;
}

/** Textes et réglages du site vitrine portés par `Property`. */
export function propertySiteFields(body: Body) {
  const data: {
    -readonly [K in (typeof TEXT_FIELDS)[number]]?: string | null;
  } & {
    highlights?: string[];
    optionPrice?: number | null;
    homeOrder?: number | null;
  } = {};

  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined) data[field] = toText(body[field]);
  }

  if (body.highlights !== undefined) {
    const highlights = (Array.isArray(body.highlights) ? body.highlights : [])
      .map(toText)
      .filter((text): text is string => text !== null);
    if (highlights.length > MAX_HIGHLIGHTS) {
      throw new PropertyInputError(
        `${MAX_HIGHLIGHTS} points forts au plus.`,
      );
    }
    data.highlights = highlights;
  }

  if (body.optionPrice !== undefined) {
    const price = Number(body.optionPrice);
    data.optionPrice = body.optionPrice && price > 0 ? price : null;
  }

  if (body.homeOrder !== undefined) {
    const order = body.homeOrder ? Number(body.homeOrder) : null;
    if (order !== null && ![1, 2, 3].includes(order)) {
      throw new PropertyInputError("L'ordre à l'accueil est 1, 2 ou 3.");
    }
    data.homeOrder = order;
  }

  return data;
}

/** Pièces envoyées par le formulaire, dans l'ordre d'affichage. */
export function propertyRooms(value: unknown) {
  if (!Array.isArray(value)) return null;
  return value.map((room: Body, order) => {
    const name = toText(room.name);
    if (!name || !room.type) {
      throw new PropertyInputError("Chaque pièce doit avoir un type et un nom.");
    }
    return {
      name,
      type: room.type as RoomType,
      surface: room.surface ? Number(room.surface) : null,
      floor: (room.floor as number | null) ?? null,
      orientation: (room.orientation as Orientation | null) ?? null,
      description: toText(room.description),
      order,
    };
  });
}

/**
 * Trois biens mis en avant au plus, et un seul bien par place à l'accueil.
 * Un bien déjà dans ce cas reste modifiable : seul un nouveau choix est refusé.
 */
export async function checkHomeLimits(
  tx: Prisma.TransactionClient,
  next: { id?: string; isFeatured?: boolean; homeOrder?: number | null },
  current?: { isFeatured: boolean; homeOrder: number | null },
) {
  const others = next.id ? { id: { not: next.id } } : {};

  if (next.isFeatured && !current?.isFeatured) {
    const featured = await tx.property.findMany({
      where: { ...others, isFeatured: true },
      select: { reference: true },
    });
    if (featured.length >= MAX_FEATURED) {
      throw new PropertyInputError(
        `${MAX_FEATURED} biens sont déjà mis en avant (${featured
          .map((p) => p.reference)
          .join(", ")}). Retirez-en un d'abord.`,
      );
    }
  }

  if (next.homeOrder && next.homeOrder !== current?.homeOrder) {
    const taken = await tx.property.findMany({
      where: { ...others, homeOrder: next.homeOrder },
      select: { reference: true },
    });
    if (taken.length > 0) {
      throw new PropertyInputError(
        `La place ${next.homeOrder} de l'accueil est déjà prise par le bien ${taken[0].reference}.`,
      );
    }
  }
}

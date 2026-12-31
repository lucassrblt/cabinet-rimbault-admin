import type { RoomType, Orientation } from "@prisma/client";

/**
 * Écriture d'un bien : partie commune à la création (POST) et à la
 * modification (PUT).
 *
 * Règle : seule une clé présente dans le corps est écrite. Une clé absente ne
 * touche pas à la base, une clé envoyée vide l'efface.
 */

type Body = Record<string, unknown>;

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

/**
 * Textes et réglages du site vitrine portés par `Property`. La place à
 * l'accueil n'en fait pas partie : elle se choisit pour tous les biens à la
 * fois (voir home-page.ts), et enregistrer une annonce n'y touche pas.
 */
export function propertySiteFields(body: Body) {
  const data: {
    -readonly [K in (typeof TEXT_FIELDS)[number]]?: string | null;
  } & {
    highlights?: string[];
    optionPrice?: number | null;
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

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { IMAGE_ORDER } from "@/lib/image-order";
import { PropertyInputError } from "@/lib/property-write";
import {
  HOME_PLACES,
  SALES_PLACES,
  missingForSale,
  onlineProperties,
  salesOnHome,
  whyNotOnline,
} from "@/lib/site-rules";

const select = {
  id: true,
  reference: true,
  title: true,
  siteName: true,
  propertyType: true,
  transactionType: true,
  status: true,
  isPublished: true,
  homeOrder: true,
  publishedAt: true,
  createdAt: true,
  soldAt: true,
  finance: {
    select: { price: true, charges: true, depot: true, chargesType: true },
  },
  characteristics: { select: { surface: true, rooms: true, roomsLabel: true } },
  location: { select: { neighborhood: true } },
  images: { select: { url: true }, orderBy: IMAGE_ORDER, take: 5 },
} satisfies Prisma.PropertySelect;

/** Les biens en ligne dans l'ordre du site, et toutes les ventes. */
export async function readHomePage() {
  const properties = await prisma.property.findMany({
    where: { OR: [{ isPublished: true }, { status: "VENDU" }] },
    select,
    orderBy: { createdAt: "desc" },
  });
  const shown = salesOnHome(properties).map(({ id }) => id);
  const sales = properties
    .filter(({ status }) => status === "VENDU")
    .sort((a, b) => (b.soldAt?.getTime() ?? 0) - (a.soldAt?.getTime() ?? 0))
    .map((sale) => ({
      ...sale,
      shown: shown.includes(sale.id),
      missing: missingForSale(sale),
    }));

  return { online: onlineProperties(properties), sales };
}

export type HomePage = Awaited<ReturnType<typeof readHomePage>>;

function checkIds(value: unknown, max: number, message: string): string[] {
  const valid =
    Array.isArray(value) &&
    value.length <= max &&
    value.every((id) => typeof id === "string") &&
    new Set(value).size === value.length;
  if (!valid) throw new PropertyInputError(message);
  return value;
}

/** Les biens de l'accueil, dans l'ordre. La liste remplace toutes les places. */
export async function saveHomePlaces(value: unknown) {
  const ids = checkIds(value, HOME_PLACES, `${HOME_PLACES} biens au plus.`);

  await prisma.$transaction(async (tx) => {
    const chosen = await tx.property.findMany({
      where: { id: { in: ids } },
      select,
    });
    if (chosen.length !== ids.length) {
      throw new PropertyInputError("Un de ces biens n'existe plus.");
    }
    for (const property of chosen) {
      const [reason] = whyNotOnline(property);
      if (reason) {
        throw new PropertyInputError(
          `Le bien ${property.reference} n'est pas en ligne : ${reason}.`,
        );
      }
    }

    await tx.property.updateMany({
      where: { homeOrder: { not: null }, id: { notIn: ids } },
      data: { homeOrder: null },
    });
    for (const [index, id] of ids.entries()) {
      await tx.property.update({ where: { id }, data: { homeOrder: index + 1 } });
    }
  });
}

/**
 * Montrer ou retirer une vente, sans toucher aux autres. Le site prend les plus
 * récentes parmi les ventes publiées : en retirer une fait remonter la suivante.
 */
export async function saveSale(id: unknown, shown: unknown) {
  if (typeof id !== "string" || typeof shown !== "boolean") {
    throw new PropertyInputError("Choix de vente invalide.");
  }

  await prisma.$transaction(async (tx) => {
    const sales = await tx.property.findMany({
      where: { status: "VENDU" },
      select,
    });
    const sale = sales.find((property) => property.id === id);
    if (!sale) throw new PropertyInputError("Ce bien n'est plus vendu.");

    if (shown) {
      const [reason] = missingForSale(sale);
      if (reason) {
        throw new PropertyInputError(
          `Le bien ${sale.reference} ne peut pas être montré : ${reason}.`,
        );
      }
      const others = sales.filter((property) => property.id !== id);
      if (salesOnHome(others).length >= SALES_PLACES) {
        throw new PropertyInputError(
          `${SALES_PLACES} ventes sont déjà montrées. Retirez-en une d'abord.`,
        );
      }
    }
    await tx.property.update({ where: { id }, data: { isPublished: shown } });
  });
}

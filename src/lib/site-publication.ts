import { prisma } from "@/lib/prisma";
import { isOnSite } from "@/lib/site-rules";

/**
 * Mise à jour du site. Le site lit les annonces à sa fabrication, lancée par
 * l'hébergeur quand on appelle `SITE_BUILD_HOOK_URL` (adresse secrète : elle ne
 * sort jamais du serveur). Il publie ensuite la date des données qu'il montre
 * dans `mise-a-jour.json` : c'est ce qui dit qu'une mise à jour a abouti.
 */

const ID = "default";

/** Au-delà, une fabrication demandée est considérée comme échouée. */
export const BUILD_TIMEOUT_MS = 10 * 60 * 1000;

export type SiteState =
  | "building" // demandée, pas encore en ligne
  | "late" // demandée, jamais arrivée
  | "pending" // des modifications ne sont pas sur le site
  | "upToDate"
  | "unknown"; // aucune date connue

export interface SiteStatus {
  state: SiteState;
  /** Faux tant que l'adresse de fabrication n'est pas réglée. */
  configured: boolean;
  /** Date des données montrées par le site, si on a pu la lire. */
  builtAt: string | null;
  requestedAt: string | null;
}

/** Erreur à montrer telle quelle à l'agent. */
export class SitePublicationError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function siteState(
  dates: {
    changedAt: Date | null;
    requestedAt: Date | null;
    builtAt: Date | null;
  },
  now = new Date(),
): SiteState {
  const { changedAt, requestedAt, builtAt } = dates;

  if (requestedAt && (!builtAt || builtAt < requestedAt)) {
    if (now.getTime() - requestedAt.getTime() < BUILD_TIMEOUT_MS) {
      return "building";
    }
    if (builtAt) return "late";
  }

  // Sans la date du site, rien ne prouve que la dernière demande a abouti.
  const since = builtAt ?? requestedAt;
  if (changedAt && (!since || changedAt > since)) return "pending";
  return builtAt ? "upToDate" : "unknown";
}

/** Date des données du site en ligne ; `null` si elle est illisible. */
export async function readBuiltAt(): Promise<Date | null> {
  const site = process.env.SITE_URL || "https://cabinet-rimbault.fr";
  try {
    const response = await fetch(`${site}/mise-a-jour.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const date = new Date((await response.json()).donnees);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

async function readAll() {
  const [row, builtAt] = await Promise.all([
    prisma.sitePublication.findUnique({ where: { id: ID } }),
    readBuiltAt(),
  ]);
  return {
    changedAt: row?.changedAt ?? null,
    requestedAt: row?.requestedAt ?? null,
    builtAt,
  };
}

const toStatus = (dates: Awaited<ReturnType<typeof readAll>>): SiteStatus => ({
  state: siteState(dates),
  configured: Boolean(process.env.SITE_BUILD_HOOK_URL),
  builtAt: dates.builtAt?.toISOString() ?? null,
  requestedAt: dates.requestedAt?.toISOString() ?? null,
});

export async function getSiteStatus(): Promise<SiteStatus> {
  return toStatus(await readAll());
}

/**
 * Lance une fabrication du site. Toutes les modifications faites avant partent
 * ensemble ; une seconde demande est refusée tant que la première est en cours.
 */
export async function requestSiteUpdate(): Promise<SiteStatus> {
  const hook = process.env.SITE_BUILD_HOOK_URL;
  if (!hook) {
    throw new SitePublicationError(
      "La mise à jour du site n'est pas encore réglée.",
      503,
    );
  }

  const dates = await readAll();
  const inProgress = new SitePublicationError(
    "Une mise à jour du site est déjà en cours.",
    409,
  );
  if (siteState(dates) === "building") throw inProgress;

  // Réservation : de deux clics simultanés, un seul trouve la date inchangée.
  const requestedAt = new Date();
  await prisma.sitePublication.createMany({
    data: [{ id: ID }],
    skipDuplicates: true,
  });
  const { count } = await prisma.sitePublication.updateMany({
    where: { id: ID, requestedAt: dates.requestedAt },
    data: { requestedAt },
  });
  if (count === 0) throw inProgress;

  let refused = true;
  try {
    const response = await fetch(hook, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
    });
    refused = !response.ok;
    if (refused) console.error(`Fabrication du site refusée (${response.status})`);
  } catch (error) {
    // Pas de réponse à temps : la demande est peut-être partie. On la garde,
    // sinon un second essai lancerait une seconde fabrication.
    refused = (error as Error)?.name !== "TimeoutError";
    // L'erreur n'est pas écrite : elle pourrait contenir l'adresse secrète.
    console.error("Fabrication du site : l'hébergeur ne répond pas");
  }

  if (refused) {
    await prisma.sitePublication.updateMany({
      where: { id: ID, requestedAt },
      data: { requestedAt: dates.requestedAt },
    });
    throw new SitePublicationError(
      "L'hébergeur du site n'a pas accepté la demande. Le site en ligne n'a pas changé. Réessayez dans quelques minutes.",
      502,
    );
  }

  return toStatus({ ...dates, requestedAt });
}

/**
 * Note qu'une page du site est à refaire. À appeler après l'écriture, avec
 * l'état du bien avant et après : un bien hors ligne ne compte pas. Un échec
 * ici ne doit jamais faire échouer l'enregistrement de l'annonce.
 */
export async function markSiteChanged(
  ...properties: ({ status: string; isPublished: boolean } | null | undefined)[]
): Promise<void> {
  if (!properties.some(isOnSite)) return;
  const changedAt = new Date();
  try {
    await prisma.sitePublication.upsert({
      where: { id: ID },
      create: { id: ID, changedAt },
      update: { changedAt },
    });
  } catch (error) {
    console.error("Suivi de la mise à jour du site :", error);
  }
}

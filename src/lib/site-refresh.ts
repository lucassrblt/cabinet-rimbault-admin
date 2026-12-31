import { after } from "next/server";
import { isOnSite } from "@/lib/site-rules";

/** Ce dont le site a besoin pour retrouver l'adresse de la page d'un bien. */
export interface SitePage {
  reference: string;
  propertyType: string;
  characteristics?: {
    rooms: number | null;
    roomsLabel: string | null;
  } | null;
}

type State = { status: string; isPublished: boolean } | null | undefined;

const page = ({ reference, propertyType, characteristics }: SitePage) => ({
  reference,
  propertyType,
  characteristics: {
    rooms: characteristics?.rooms ?? null,
    roomsLabel: characteristics?.roomsLabel ?? null,
  },
});

async function callSite(pages: SitePage[]) {
  const token = process.env.SITE_REFRESH_TOKEN;
  if (!token) {
    console.error("SITE_REFRESH_TOKEN absente : le site suivra à son rythme");
    return;
  }
  const site = process.env.SITE_URL || "https://cabinet-rimbault.fr";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(`${site}/api/actualiser`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ biens: pages.map(page) }),
        cache: "no-store",
        redirect: "error", // une redirection perdrait le jeton
        signal: AbortSignal.timeout(25000),
      });
      // Une autre page du site peut répondre 200 : seule cette réponse compte.
      const done = await response.json().catch(() => null);
      if (response.ok && done?.ok === true) return;
      console.error(`Site non prévenu (${response.status})`);
      if (response.status === 401) return; // jeton différent : réessayer n'y change rien
    } catch (error) {
      console.error("Site non prévenu :", (error as Error).name);
    }
  }
}

/**
 * Prévient le site qu'une annonce a changé : il relit l'API et refait ses pages
 * tout de suite. À appeler après l'écriture. L'appel part une fois la réponse
 * envoyée : il ne ralentit pas l'enregistrement et ne peut pas le faire échouer.
 * Si le site n'est pas prévenu, il se relit seul quand on le visite.
 *
 * `states` : le bien avant et après ; hors ligne des deux côtés, rien ne part.
 * `before` : le bien tel qu'il était. S'il est retiré ou si son adresse change,
 * le site ferme son ancienne page.
 */
export function refreshSite(states: State[], before?: SitePage): void {
  if (!states.some(isOnSite)) return;
  after(() => callSite(before ? [before] : []));
}

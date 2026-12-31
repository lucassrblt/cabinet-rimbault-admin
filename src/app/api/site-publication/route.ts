import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import {
  SitePublicationError,
  getSiteStatus,
  requestSiteUpdate,
  type SiteStatus,
} from "@/lib/site-publication";

export const dynamic = "force-dynamic";

async function respond(read: () => Promise<SiteStatus>) {
  const authResult = await requireAuth();
  if (!authResult.authenticated) return authResult.response;

  try {
    return NextResponse.json(await read());
  } catch (error) {
    if (error instanceof SitePublicationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Mise à jour du site :", error);
    return NextResponse.json(
      { error: "L'état du site est illisible pour le moment." },
      { status: 500 },
    );
  }
}

// GET /api/site-publication - Le site montre-t-il les dernières modifications ?
export const GET = () => respond(getSiteStatus);

// POST /api/site-publication - Lancer une mise à jour du site
export const POST = () => respond(requestSiteUpdate);

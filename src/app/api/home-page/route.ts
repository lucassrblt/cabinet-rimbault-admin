import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { readHomePage, saveHomePlaces, saveSales } from "@/lib/home-page";
import { PropertyInputError } from "@/lib/property-write";
import { markSiteChanged } from "@/lib/site-publication";

export const dynamic = "force-dynamic";

// GET /api/home-page - Biens et ventes de la page d'accueil du site
export async function GET() {
  const authResult = await requireAuth();
  if (!authResult.authenticated) return authResult.response;

  try {
    return NextResponse.json(await readHomePage());
  } catch (error) {
    console.error("Error reading home page:", error);
    return NextResponse.json(
      { error: "Erreur lors de la lecture de la page d'accueil" },
      { status: 500 },
    );
  }
}

// PUT /api/home-page - Choisir les biens (`propertyIds`) ou les ventes
// (`saleIds`), dans l'ordre. Une liste vide laisse le site choisir les biens.
export async function PUT(request: Request) {
  const authResult = await requireAuth();
  if (!authResult.authenticated) return authResult.response;

  try {
    const { propertyIds, saleIds } = await request.json();
    if (propertyIds === undefined && saleIds === undefined) {
      throw new PropertyInputError("Aucun choix reçu.");
    }
    if (propertyIds !== undefined) await saveHomePlaces(propertyIds);
    if (saleIds !== undefined) await saveSales(saleIds);
    await markSiteChanged({ status: "DISPONIBLE", isPublished: true });

    return NextResponse.json(await readHomePage());
  } catch (error) {
    if (error instanceof PropertyInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Error saving home page:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la page d'accueil" },
      { status: 500 },
    );
  }
}

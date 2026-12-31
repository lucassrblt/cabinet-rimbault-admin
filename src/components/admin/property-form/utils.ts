import { ROOM_TYPE_OPTIONS } from "./constants";
import type { PropertyApiData, PropertyFormData } from "./types";

// Un champ de saisie de date attend AAAA-MM-JJ, l'API renvoie de l'ISO.
const toDateInput = (value?: string | null) =>
  value ? String(value).slice(0, 10) : "";
const toIsoDate = (value?: string | null) =>
  value ? new Date(value).toISOString() : null;

// Fonction pour transformer les données de l'API vers le formulaire
export function apiDataToFormData(
  data: PropertyApiData,
): Partial<PropertyFormData> {
  // Extraire les URLs des documents
  const docUrls = data.documents
    ? getDocumentUrlsFromArray(data.documents)
    : { dpeImageUrl: null, gesImageUrl: null };

  return {
    title: data.title,
    description: data.description,
    reference: data.reference,
    propertyType: data.propertyType as PropertyFormData["propertyType"],
    transactionType:
      data.transactionType as PropertyFormData["transactionType"],
    status: data.status as PropertyFormData["status"],
    isPublished: data.isPublished,
    isExclusive: data.isExclusive,
    availableFrom: toDateInput(data.availableFrom),
    soldAt: toDateInput(data.soldAt),

    // Site internet
    siteName: data.siteName,
    shortDescription: data.shortDescription,
    sitePresentation: data.sitePresentation,
    locationHint: data.locationHint,
    surroundings: data.surroundings,
    highlight1: data.highlights?.[0],
    highlight2: data.highlights?.[1],
    highlight3: data.highlights?.[2],
    optionLabel: data.optionLabel,
    optionPrice: data.optionPrice,
    recentWorks: data.recentWorks,
    roomDetails: (data.rooms_details ?? []).map((room) => ({
      type: room.type,
      name: room.name,
      surface: room.surface,
      description: room.description,
      floor: room.floor,
      orientation: room.orientation,
    })),

    // Finance
    // Le formulaire demande le loyer charges comprises et l'enregistre ainsi :
    // un ancien loyer hors charges est converti, sinon il baisserait sur le site.
    price:
      (data.finance?.price ?? 0) +
      (data.transactionType === "LOCATION" && !data.finance?.chargesIncluses
        ? (data.finance?.charges ?? 0)
        : 0),
    charges: data.finance?.charges,
    chargesIncluses: data.finance?.chargesIncluses ?? false,
    honoraires: data.finance?.honoraires,
    honorairesType: data.finance?.honorairesType,
    honorairesPct: data.finance?.honorairesPct,
    taxeFonciere: data.finance?.taxeFonciere,
    chargesType: data.finance?.chargesType as PropertyFormData["chargesType"],
    depot: data.finance?.depot,
    tenantFees: data.finance?.tenantFees,
    inventoryFees: data.finance?.inventoryFees,
    occupancyStatus: data.finance?.occupancyStatus,
    currentRent: data.finance?.currentRent,
    leaseEndDate: toDateInput(data.finance?.leaseEndDate),

    // Location
    address: data.location?.address ?? "",
    city: data.location?.city ?? "",
    postalCode: data.location?.postalCode ?? "",
    neighborhood: data.location?.neighborhood,

    // Caractéristiques
    surface: data.characteristics?.surface ?? 0,
    surfaceTerrain: data.characteristics?.surfaceTerrain,
    rooms: data.characteristics?.rooms ?? 1,
    bedrooms: data.characteristics?.bedrooms ?? 0,
    bathrooms: data.characteristics?.bathrooms ?? 1,
    showerRooms: data.characteristics?.showerRooms,
    toilets: data.characteristics?.toilets,
    floor: data.characteristics?.floor,
    floorIsRezDeChaussee: data.characteristics?.floorIsRezDeChaussee ?? false,
    totalFloors: data.characteristics?.totalFloors,
    yearBuilt: data.characteristics?.yearBuilt,
    renovatedYear: data.characteristics?.renovatedYear,
    roomsLabel: data.characteristics?.roomsLabel,
    surfaceCarrez: data.characteristics?.surfaceCarrez,
    surfaceJardin: data.characteristics?.surfaceJardin,
    surfaceSejour: data.characteristics?.surfaceSejour,
    surfaceCuisine: data.characteristics?.surfaceCuisine,
    levelsCount: data.characteristics?.levelsCount,
    toiletsSeparate: data.characteristics?.toiletsSeparate ?? false,
    kitchenType: data.characteristics?.kitchenType,
    orientation: data.characteristics?.orientation,
    viewType: data.characteristics?.viewType,

    // Équipements
    hasBalcony: data.amenities?.hasBalcony ?? false,
    hasTerrace: data.amenities?.hasTerrace ?? false,
    hasGarden: data.amenities?.hasGarden ?? false,
    hasParking: data.amenities?.hasParking ?? false,
    parkingSpaces: data.amenities?.parkingSpaces,
    hasGarage: data.amenities?.hasGarage ?? false,
    hasCellar: data.amenities?.hasCellar ?? false,
    hasElevator: data.amenities?.hasElevator ?? false,
    hasLoggia: data.amenities?.hasLoggia ?? false,
    hasRoofTerrace: data.amenities?.hasRoofTerrace ?? false,
    hasBox: data.amenities?.hasBox ?? false,
    hasPool: data.amenities?.hasPool ?? false,
    parkingType: data.amenities?.parkingType,
    cellarLocation: data.amenities?.cellarLocation,
    hasBikeStorage: data.amenities?.hasBikeStorage ?? false,
    hasDressing: data.amenities?.hasDressing ?? false,
    hasGuardian: data.amenities?.hasGuardian ?? false,
    isFurnished: data.amenities?.isFurnished ?? false,
    floorPlanUrl: data.amenities?.floorPlanUrl,

    // Énergie
    energyClass: data.energy?.energyClass as PropertyFormData["energyClass"],
    energyValue: data.energy?.energyValue ?? null,
    finalEnergyValue: data.energy?.finalEnergyValue ?? null,
    gesClass: data.energy?.gesClass as PropertyFormData["gesClass"],
    gesValue: data.energy?.gesValue ?? null,
    annualEnergyCostMin: data.energy?.annualEnergyCostMin ?? undefined,
    annualEnergyCostMax: data.energy?.annualEnergyCostMax ?? undefined,
    dateReferenceEnergie: toDateInput(data.energy?.dateReferenceEnergie),
    dpeDate: toDateInput(data.energy?.dpeDate),
    hotWaterType: data.energy?.hotWaterType,
    heatingType: data.energy?.heatingType as PropertyFormData["heatingType"],
    heatingEnergy: data.energy
      ?.heatingEnergy as PropertyFormData["heatingEnergy"],
    dpeImageUrl: docUrls.dpeImageUrl,
    gesImageUrl: docUrls.gesImageUrl,

    // Copropriété
    isInCopro: data.copro?.isInCopro ?? false,
    coprLots: data.copro?.coprLots,
    coprCharges: data.copro?.coprCharges,
    coprProcedure: data.copro?.coprProcedure ?? false,
    coprProcedureDetails: data.copro?.coprProcedureDetails,
  };
}

// Helper function to extract document URLs from array
function getDocumentUrlsFromArray(documents: { type: string; url: string }[]): {
  dpeImageUrl: string | null;
  gesImageUrl: string | null;
} {
  const docMap = new Map(documents.map((d) => [d.type, d.url]));
  return {
    dpeImageUrl: docMap.get("DPE_IMAGE") ?? null,
    gesImageUrl: docMap.get("GES_IMAGE") ?? null,
  };
}

// Fonction pour transformer les données du formulaire vers l'API
export function formDataToApiData(data: PropertyFormData) {
  return {
    title: data.title,
    description: data.description,
    reference: data.reference,
    propertyType: data.propertyType,
    transactionType: data.transactionType,
    status: data.status,
    isPublished: data.isPublished,
    isExclusive: data.isExclusive,
    availableFrom: toIsoDate(data.availableFrom),
    soldAt: toIsoDate(data.soldAt),

    siteName: data.siteName || null,
    shortDescription: data.shortDescription || null,
    sitePresentation: data.sitePresentation || null,
    locationHint: data.locationHint || null,
    surroundings: data.surroundings || null,
    highlights: [data.highlight1, data.highlight2, data.highlight3].filter(
      (text): text is string => Boolean(text?.trim()),
    ),
    optionLabel: data.optionLabel || null,
    optionPrice: data.optionPrice || null,
    recentWorks: data.recentWorks || null,
    rooms_details: (data.roomDetails ?? []).map((room) => ({
      ...room,
      // Sans nom saisi, la pièce prend celui de son type.
      name:
        room.name?.trim() ||
        ROOM_TYPE_OPTIONS.find((option) => option.value === room.type)?.label,
      surface: room.surface || null,
      description: room.description || null,
    })),

    // `?? null` : un zéro saisi reste un zéro (étage 0, sans charges).
    finance: {
      price: data.price,
      charges: data.charges ?? null,
      // Le formulaire demande le loyer d'une location charges comprises.
      chargesIncluses:
        data.transactionType === "LOCATION" ? true : data.chargesIncluses,
      honoraires: data.honoraires ?? null,
      honorairesType: data.honorairesType || null,
      honorairesPct: data.honorairesPct ?? null,
      taxeFonciere: data.taxeFonciere ?? null,
      chargesType: data.chargesType || null,
      depot: data.depot ?? null,
      // Un montant nul reste un montant saisi : le locataire ne paie rien.
      tenantFees: data.tenantFees ?? null,
      inventoryFees: data.inventoryFees ?? null,
      occupancyStatus: data.occupancyStatus || null,
      currentRent: data.currentRent || null,
      leaseEndDate: toIsoDate(data.leaseEndDate),
    },

    location: {
      address: data.address,
      city: data.city,
      postalCode: data.postalCode,
      neighborhood: data.neighborhood || null,
    },

    characteristics: {
      surface: data.surface,
      surfaceTerrain: data.surfaceTerrain || null,
      rooms: data.rooms,
      bedrooms: data.bedrooms,
      bathrooms: data.bathrooms,
      showerRooms: data.showerRooms ?? null,
      toilets: data.toilets ?? null,
      floor: data.floor ?? null,
      floorIsRezDeChaussee: data.floorIsRezDeChaussee ?? false,
      totalFloors: data.totalFloors ?? null,
      yearBuilt: data.yearBuilt || null,
      renovatedYear: data.renovatedYear || null,
      roomsLabel: data.roomsLabel || null,
      surfaceCarrez: data.surfaceCarrez || null,
      surfaceJardin: data.surfaceJardin || null,
      surfaceSejour: data.surfaceSejour || null,
      surfaceCuisine: data.surfaceCuisine || null,
      levelsCount: data.levelsCount ?? null,
      toiletsSeparate: data.toiletsSeparate,
      kitchenType: data.kitchenType || null,
      orientation: data.orientation || null,
      viewType: data.viewType || null,
    },

    amenities: {
      hasBalcony: data.hasBalcony,
      hasTerrace: data.hasTerrace,
      hasGarden: data.hasGarden,
      hasParking: data.hasParking,
      parkingSpaces: data.parkingSpaces || null,
      hasGarage: data.hasGarage,
      hasCellar: data.hasCellar,
      hasElevator: data.hasElevator,
      hasLoggia: data.hasLoggia,
      hasRoofTerrace: data.hasRoofTerrace,
      hasBox: data.hasBox,
      hasPool: data.hasPool,
      parkingType: data.parkingType || null,
      cellarLocation: data.cellarLocation || null,
      hasBikeStorage: data.hasBikeStorage,
      hasDressing: data.hasDressing,
      hasGuardian: data.hasGuardian,
      isFurnished: data.isFurnished,
      floorPlanUrl: data.floorPlanUrl || null,
    },

    energy: {
      energyClass: data.energyClass || null,
      energyValue: data.energyValue || null,
      finalEnergyValue: data.finalEnergyValue || null,
      gesClass: data.gesClass || null,
      gesValue: data.gesValue || null,
      // `?? null` et non `|| null` : un montant nul reste un montant saisi.
      annualEnergyCostMin: data.annualEnergyCostMin ?? null,
      annualEnergyCostMax: data.annualEnergyCostMax ?? null,
      dateReferenceEnergie: toIsoDate(data.dateReferenceEnergie),
      dpeDate: toIsoDate(data.dpeDate),
      hotWaterType: data.hotWaterType || null,
      heatingType: data.heatingType || null,
      heatingEnergy: data.heatingEnergy || null,
      // Note: dpeImageUrl et gesImageUrl sont maintenant gérés via PropertyDocument
    },

    copro: {
      isInCopro: data.isInCopro,
      coprLots: data.coprLots || null,
      coprCharges: data.coprCharges ?? null,
      coprProcedure: data.coprProcedure,
      coprProcedureDetails: data.coprProcedureDetails || null,
    },
  };
}

// Fonction pour arrondir les honoraires à un chiffre "propre"
export function roundToNiceNumber(value: number): number {
  if (value >= 10000) {
    return Math.round(value / 1000) * 1000; // Arrondir au millier le plus proche
  } else if (value >= 1000) {
    return Math.round(value / 100) * 100; // Arrondir à la centaine la plus proche
  } else if (value >= 100) {
    return Math.round(value / 10) * 10; // Arrondir à la dizaine la plus proche
  }
  return Math.round(value);
}

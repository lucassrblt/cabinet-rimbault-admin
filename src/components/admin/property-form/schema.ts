import { z } from "zod";
import { isClosed } from "@/lib/site-rules";
import { ASNIERES_POSTAL_CODE, ROOM_TYPE_OPTIONS } from "./constants";

// Champs facultatifs : vides, ils valent null
const optionalText = z.string().optional().nullable();
const optionalAmount = z.coerce
  .number()
  .min(0, "Le montant doit être positif")
  .optional()
  .nullable();
const optionalSurface = z.coerce
  .number()
  .min(0, "La surface doit être positive")
  .optional()
  .nullable();
const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La date est invalide")
  .or(z.literal(""))
  .optional()
  .nullable();

const roomTypes = ROOM_TYPE_OPTIONS.map((option) => option.value) as [
  string,
  ...string[],
];

// Schéma de validation
export const propertyFormSchema = z.object({
  // Informations de base
  title: z.string().min(5, "Le titre doit contenir au moins 5 caractères"),
  description: z
    .string()
    .min(20, "La description doit contenir au moins 20 caractères"),
  reference: z.string().min(2, "La référence est requise"),
  propertyType: z.enum(
    [
      "APPARTEMENT",
      "MAISON",
      "VILLA",
      "TERRAIN",
      "LOCAL_COMMERCIAL",
      "BUREAUX",
      "IMMEUBLE",
      "PARKING",
      "CAVE",
      "LOFT",
      "ATELIER",
      "FERME",
      "CHATEAU",
      "PROPRIETE",
      "AUTRE",
    ],
    {
      required_error: "Le type de bien est obligatoire",
      invalid_type_error: "Le type de bien est invalide",
    },
  ),
  transactionType: z.enum(
    ["VENTE", "LOCATION", "VIAGER", "LOCATION_SAISONNIERE"],
    {
      required_error: "Le type de transaction est obligatoire",
      invalid_type_error: "Le type de transaction est invalide",
    },
  ),
  status: z.enum(
    [
      "DISPONIBLE",
      "SOUS_COMPROMIS",
      "SOUS_OFFRE",
      "VENDU",
      "LOUE",
      "ARCHIVE",
      "BROUILLON",
    ],
    {
      required_error: "Le statut est obligatoire",
      invalid_type_error: "Le statut est invalide",
    },
  ),

  // Finance
  price: z.coerce.number().positive("Le prix doit être positif"),
  charges: z.coerce.number().optional().nullable(),
  chargesIncluses: z.boolean().default(false),
  honoraires: z.coerce.number().optional().nullable(),
  honorairesType: z.string().optional().nullable(),
  honorairesPct: z.coerce
    .number()
    .min(0, "Le pourcentage d'honoraires doit être positif ou nul")
    .max(100, "Le pourcentage d'honoraires ne peut pas dépasser 100%")
    .optional()
    .nullable(),
  taxeFonciere: z.coerce.number().optional().nullable(),

  // Location
  address: z.string().min(5, "L'adresse est requise"),
  city: z.string().min(2, "La ville est requise"),
  postalCode: z.string().length(5, "Le code postal doit contenir 5 chiffres"),
  neighborhood: z.string().optional().nullable(),

  // Caractéristiques
  surface: z.coerce.number().positive("La surface doit être positive"),
  surfaceTerrain: z.coerce.number().optional().nullable(),
  rooms: z.coerce
    .number()
    .int()
    .positive("Le nombre de pièces doit être positif"),
  bedrooms: z.coerce
    .number()
    .int()
    .min(0, "Le nombre de chambres doit être positif ou nul"),
  bathrooms: z.coerce
    .number()
    .int()
    .min(0, "Le nombre de salles de bain doit être positif ou nul"),
  showerRooms: z.coerce
    .number()
    .int()
    .min(0, "Le nombre de salles d'eau doit être positif ou nul")
    .optional()
    .nullable(),
  toilets: z.coerce
    .number()
    .int()
    .min(0, "Le nombre de WC doit être positif ou nul")
    .optional()
    .nullable(),
  floor: z.coerce.number().int().optional().nullable(),
  floorIsRezDeChaussee: z.boolean().default(false),
  totalFloors: z.coerce.number().int().optional().nullable(),

  // Équipements
  hasBalcony: z.boolean().default(false),
  hasTerrace: z.boolean().default(false),
  hasGarden: z.boolean().default(false),
  hasParking: z.boolean().default(false),
  parkingSpaces: z.coerce.number().int().optional().nullable(),
  hasGarage: z.boolean().default(false),
  hasCellar: z.boolean().default(false),
  hasElevator: z.boolean().default(false),
  hasLoggia: z.boolean().default(false),
  hasRoofTerrace: z.boolean().default(false),
  hasBox: z.boolean().default(false),
  hasPool: z.boolean().default(false),

  // Construction
  yearBuilt: z.coerce.number().int().optional().nullable(),
  renovatedYear: z.coerce.number().int().optional().nullable(),

  // Énergie
  // Obligatoire pour un logement : voir `conditionalIssues`, qui dispense les
  // locaux commerciaux et les classes « vierges ».
  energyClass: z
    .enum(["A", "B", "C", "D", "E", "F", "G", "VIERGE"])
    .optional()
    .nullable(),
  energyValue: z.coerce
    .number()
    .int()
    .min(0, "La consommation énergétique doit être positive")
    .optional()
    .nullable(),
  // Énergie finale : facultative. Sans elle, l'étiquette DPE se limite à
  // l'énergie primaire et aux émissions.
  finalEnergyValue: z.coerce
    .number()
    .int()
    .min(0, "La consommation en énergie finale doit être positive")
    .optional()
    .nullable(),
  gesClass: z
    .enum(["A", "B", "C", "D", "E", "F", "G", "VIERGE"])
    .optional()
    .nullable(),
  gesValue: z.coerce
    .number()
    .int()
    .min(0, "Les émissions GES doivent être positives")
    .optional()
    .nullable(),
  dpeDate: optionalDate,
  // Dépenses annuelles d'énergie estimées, abonnements compris, relevées sur le
  // DPE. Obligatoires au même titre que la consommation et les émissions : la
  // mention correspondante doit figurer sur toute annonce depuis le
  // 1er janvier 2022 (CCH, art. R126-23). Montants en euros, donc pas d'entier.
  annualEnergyCostMin: z.coerce
    .number()
    .min(0, "Le montant minimum estimé doit être positif")
    .optional()
    .nullable(),
  annualEnergyCostMax: z.coerce
    .number()
    .min(0, "Le montant maximum estimé doit être positif")
    .optional()
    .nullable(),
  // Date d'indexation des prix de l'énergie, au format attendu par un champ de
  // saisie de date. Convertie en date complète à l'envoi.
  dateReferenceEnergie: optionalDate,
  heatingType: z
    .enum(["INDIVIDUEL", "COLLECTIF", "MIXTE"], {
      invalid_type_error: "Le type de chauffage est invalide",
    })
    .optional()
    .nullable(),
  heatingEnergy: z
    .enum(
      [
        "GAZ",
        "ELECTRIQUE",
        "FIOUL",
        "BOIS",
        "POMPE_A_CHALEUR",
        "GEOTHERMIE",
        "SOLAIRE",
        "CHAUFFAGE_URBAIN",
        "MIXTE",
      ],
      {
        invalid_type_error: "L'énergie de chauffage est invalide",
      },
    )
    .optional()
    .nullable(),
  dpeImageUrl: z
    .string()
    .refine(
      (v) => !v || v.startsWith("data:") || /^https?:\/\//.test(v),
      "URL ou data URL invalide pour l'image DPE",
    )
    .optional()
    .nullable(),
  gesImageUrl: z
    .string()
    .refine(
      (v) => !v || v.startsWith("data:") || /^https?:\/\//.test(v),
      "URL ou data URL invalide pour l'image GES",
    )
    .optional()
    .nullable(),

  // Copropriété
  isInCopro: z.boolean().default(false),
  coprLots: z.coerce.number().int().optional().nullable(),
  coprCharges: z.coerce.number().optional().nullable(),
  coprProcedure: z.boolean().default(false),
  coprProcedureDetails: optionalText,

  // Dates
  availableFrom: optionalDate,
  soldAt: optionalDate,

  // Surfaces, confort et stationnement
  surfaceCarrez: optionalSurface,
  surfaceJardin: optionalSurface,
  surfaceSejour: optionalSurface,
  surfaceCuisine: optionalSurface,
  levelsCount: z.coerce.number().int().min(0).optional().nullable(),
  toiletsSeparate: z.boolean().default(false),
  kitchenType: optionalText,
  orientation: optionalText,
  viewType: optionalText,
  hotWaterType: optionalText,
  hasDressing: z.boolean().default(false),
  hasGuardian: z.boolean().default(false),
  parkingType: optionalText,

  // Site internet
  siteName: optionalText,
  roomsLabel: optionalText,
  shortDescription: optionalText,
  sitePresentation: optionalText,
  locationHint: optionalText,
  surroundings: optionalText,
  highlight1: optionalText,
  highlight2: optionalText,
  highlight3: optionalText,
  optionLabel: optionalText,
  optionPrice: optionalAmount,
  cellarLocation: optionalText,
  hasBikeStorage: z.boolean().default(false),
  recentWorks: optionalText,
  floorPlanUrl: optionalText,
  roomDetails: z
    .array(
      z.object({
        type: z.enum(roomTypes, {
          errorMap: () => ({ message: "Le type de pièce est obligatoire" }),
        }),
        name: optionalText,
        surface: optionalSurface,
        description: optionalText,
        // Sans champ à l'écran : relus et renvoyés pour ne pas les perdre.
        floor: z.number().optional().nullable(),
        orientation: optionalText,
      }),
    )
    .default([]),

  // Location
  chargesType: z.enum(["PROVISION", "FORFAIT"]).optional().nullable(),
  depot: optionalAmount,
  isFurnished: z.boolean().default(false),
  tenantFees: optionalAmount,
  inventoryFees: optionalAmount,

  // Local commercial vendu occupé
  // Texte libre en base : une ancienne valeur ne doit pas bloquer la saisie.
  occupancyStatus: optionalText,
  currentRent: optionalAmount,
  leaseEndDate: optionalDate,

  // Publication
  isPublished: z.boolean().default(false),
  isExclusive: z.boolean().default(false),
}).superRefine((data, ctx) => {
  for (const { path, message } of conditionalIssues(data)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  }
});

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === "" || value === 0;

/**
 * Les informations d'une annonce ne sont exigées que pour la montrer. Un bien
 * hors ligne, vendu ou loué s'enregistre sans elles : sinon on ne pourrait pas
 * y corriger une seule ligne.
 */
export const mustBeComplete = (data: {
  isPublished?: unknown;
  status?: unknown;
}) => Boolean(data.isPublished) && !isClosed(data.status);

/** Un local commercial ou une classe « vierge » dispense des données d'énergie. */
export function isEnergyOptional(data: {
  propertyType?: unknown;
  energyClass?: unknown;
  gesClass?: unknown;
}): boolean {
  return (
    data.propertyType === "LOCAL_COMMERCIAL" ||
    data.energyClass === "VIERGE" ||
    data.gesClass === "VIERGE"
  );
}

/**
 * Règles qui dépendent de plusieurs champs. Séparées du schéma parce que Zod ne
 * lance `superRefine` que si tous les champs de base sont valides : le
 * formulaire les vérifie donc aussi à chaque étape (voir `resolver.ts`).
 */
export function conditionalIssues(
  data: Record<string, unknown>,
): { path: string; message: string }[] {
  const issues: { path: string; message: string }[] = [];
  const require = (path: string, message: string) => {
    if (isEmpty(data[path])) issues.push({ path, message });
  };

  // Une fourchette dont le minimum dépasse le maximum produirait une mention
  // légale absurde sur l'affiche vitrine.
  if (
    !isEmpty(data.annualEnergyCostMin) &&
    !isEmpty(data.annualEnergyCostMax) &&
    Number(data.annualEnergyCostMin) > Number(data.annualEnergyCostMax)
  ) {
    issues.push({
      path: "annualEnergyCostMin",
      message: "Le montant minimum ne peut pas dépasser le montant maximum",
    });
  }

  if (!mustBeComplete(data)) return issues;

  if (!isEnergyOptional(data)) {
    require("energyClass", "La classe énergétique est obligatoire");
    require("energyValue", "La consommation énergétique est obligatoire");
    require("gesClass", "La classe GES est obligatoire");
    // Un logement tout électrique peut n'émettre que 0 kg.
    if (data.gesValue !== 0) {
      require("gesValue", "Les émissions GES sont obligatoires");
    }
    require("annualEnergyCostMin", "Le montant minimum est obligatoire");
    require("annualEnergyCostMax", "Le montant maximum est obligatoire");
    require(
      "dateReferenceEnergie",
      "La date d'indexation des prix de l'énergie est obligatoire",
    );
  }

  if (data.postalCode === ASNIERES_POSTAL_CODE) {
    require("neighborhood", "Le quartier est obligatoire");
  }

  const isRental =
    data.transactionType === "LOCATION" ||
    data.transactionType === "LOCATION_SAISONNIERE";

  if (data.honorairesType === "acquereur" && !isRental) {
    require(
      "honorairesPct",
      "Le pourcentage est obligatoire quand l'acquéreur paie",
    );
    require(
      "honoraires",
      "Le montant est obligatoire quand l'acquéreur paie",
    );
  }

  if (data.transactionType === "LOCATION") {
    require("chargesType", "Précisez si les charges sont en provision ou au forfait");
    // Zéro est une réponse : seul un champ vide est refusé.
    if (data.charges === undefined || data.charges === null) {
      issues.push({ path: "charges", message: "Indiquez les charges, ou 0" });
    }
    if (data.depot === undefined || data.depot === null) {
      issues.push({
        path: "depot",
        message: "Indiquez le dépôt de garantie, ou 0",
      });
    }
  }

  return issues;
}

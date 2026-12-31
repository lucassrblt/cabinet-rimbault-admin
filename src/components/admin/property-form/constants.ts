import type { FormStep, StepId, PropertyFormData } from "./types";

// Définition des étapes du formulaire
export const FORM_STEPS: readonly FormStep[] = [
  { id: "general", label: "Informations générales", shortLabel: "Général" },
  { id: "details", label: "Détails du bien", shortLabel: "Détails" },
  { id: "dpe", label: "DPE & Énergie", shortLabel: "DPE" },
  { id: "site", label: "Textes du site", shortLabel: "Site" },
  { id: "images", label: "Photos et publication", shortLabel: "Photos" },
] as const;

// Champs requis par étape pour la validation
export const STEP_REQUIRED_FIELDS: Record<StepId, (keyof PropertyFormData)[]> =
  {
    general: [
      "reference",
      "title",
      "description",
      "propertyType",
      "transactionType",
      "status",
      "price",
      "address",
      "postalCode",
      "city",
      "neighborhood",
      "honoraires",
      "honorairesPct",
      "honorairesType",
      "charges",
      "taxeFonciere",
      "soldAt",
    ],
    details: [
      "surface",
      "surfaceTerrain",
      "surfaceCarrez",
      "surfaceJardin",
      "surfaceSejour",
      "surfaceCuisine",
      "levelsCount",
      "rooms",
      "bedrooms",
      "bathrooms",
      "showerRooms",
      "toilets",
      "floor",
      "totalFloors",
      "yearBuilt",
      "coprLots",
      "coprCharges",
    ],
    dpe: [
      "dpeDate",
      "energyClass",
      "energyValue",
      "finalEnergyValue",
      "gesClass",
      "gesValue",
      "annualEnergyCostMin",
      "annualEnergyCostMax",
      "dateReferenceEnergie",
    ],
    site: [
      "chargesType",
      "depot",
      "tenantFees",
      "inventoryFees",
      "availableFrom",
      "currentRent",
      "leaseEndDate",
      "optionPrice",
      "roomDetails",
    ],
    images: [],
  };

// Valeurs par défaut du formulaire
export const DEFAULT_FORM_VALUES: Partial<PropertyFormData> = {
  propertyType: "APPARTEMENT",
  transactionType: "VENTE",
  status: "DISPONIBLE",
  rooms: 1,
  bedrooms: 0,
  bathrooms: 1,
  showerRooms: 0,
  toilets: 0,
  hasBalcony: false,
  hasTerrace: false,
  hasGarden: false,
  hasParking: false,
  hasGarage: false,
  hasCellar: false,
  hasElevator: false,
  hasLoggia: false,
  hasRoofTerrace: false,
  hasBox: false,
  hasPool: false,
  isInCopro: false,
  coprProcedure: false,
  isPublished: false,
  isExclusive: false,
  chargesIncluses: false,
  toiletsSeparate: false,
  hasDressing: false,
  hasGuardian: false,
  hasBikeStorage: false,
  isFurnished: false,
  roomDetails: [],
};

// Quartiers d'Asnières-sur-Seine, tels que le site les affiche. Liste fermée :
// une orthographe par quartier. Une ancienne valeur hors liste reste proposée
// sur le bien qui la porte.
export const ASNIERES_POSTAL_CODE = "92600";
export const NEIGHBORHOODS = [
  "Agnettes",
  "Bac",
  "Bécon",
  "Bords de Seine",
  "Bourguignons",
  "Flachat",
  "Gabriel Péri",
  "Impressionnistes",
  "Mairie",
  "Molière",
  "Quatre-Routes",
  "Voltaire",
];

// Options pour les selects
export const PROPERTY_TYPE_OPTIONS = [
  { value: "APPARTEMENT", label: "Appartement" },
  { value: "MAISON", label: "Maison" },
  { value: "VILLA", label: "Villa" },
  { value: "TERRAIN", label: "Terrain" },
  { value: "LOCAL_COMMERCIAL", label: "Local commercial" },
  { value: "BUREAUX", label: "Bureaux" },
  { value: "IMMEUBLE", label: "Immeuble" },
  { value: "PARKING", label: "Parking" },
  { value: "CAVE", label: "Cave" },
  { value: "LOFT", label: "Loft" },
  { value: "ATELIER", label: "Atelier" },
  { value: "FERME", label: "Ferme" },
  { value: "CHATEAU", label: "Château" },
  { value: "PROPRIETE", label: "Propriété" },
  { value: "AUTRE", label: "Autre" },
];

export const TRANSACTION_TYPE_OPTIONS = [
  { value: "VENTE", label: "Vente" },
  { value: "LOCATION", label: "Location" },
  { value: "VIAGER", label: "Viager" },
  { value: "LOCATION_SAISONNIERE", label: "Location saisonnière" },
];

export const STATUS_OPTIONS = [
  { value: "DISPONIBLE", label: "Disponible" },
  { value: "SOUS_COMPROMIS", label: "Sous compromis" },
  { value: "SOUS_OFFRE", label: "Sous offre" },
  { value: "VENDU", label: "Vendu" },
  { value: "LOUE", label: "Loué" },
  { value: "ARCHIVE", label: "Archivé" },
  { value: "BROUILLON", label: "Brouillon" },
];

export const KITCHEN_TYPE_OPTIONS = [
  { value: "SEPAREE", label: "Séparée" },
  { value: "OUVERTE", label: "Ouverte" },
  { value: "AMERICAINE", label: "Américaine" },
  { value: "EQUIPEE", label: "Équipée" },
  { value: "AMENAGEE", label: "Aménagée" },
  { value: "COIN_CUISINE", label: "Coin cuisine" },
];

export const ORIENTATION_OPTIONS = [
  { value: "NORD", label: "Nord" },
  { value: "SUD", label: "Sud" },
  { value: "EST", label: "Est" },
  { value: "OUEST", label: "Ouest" },
  { value: "NORD_EST", label: "Nord-est" },
  { value: "NORD_OUEST", label: "Nord-ouest" },
  { value: "SUD_EST", label: "Sud-est" },
  { value: "SUD_OUEST", label: "Sud-ouest" },
];

export const VIEW_TYPE_OPTIONS = [
  { value: "DEGAGEE", label: "Dégagée" },
  { value: "SUR_JARDIN", label: "Sur jardin" },
  { value: "SUR_COUR", label: "Sur cour" },
  { value: "SUR_RUE", label: "Sur rue" },
  { value: "SUR_PARC", label: "Sur parc" },
  { value: "SUR_MER", label: "Sur mer" },
  { value: "SUR_MONTAGNE", label: "Sur montagne" },
  { value: "PANORAMIQUE", label: "Panoramique" },
  { value: "SANS_VIS_A_VIS", label: "Sans vis-à-vis" },
];

export const HOT_WATER_OPTIONS = [
  { value: "INDIVIDUEL", label: "Individuelle" },
  { value: "COLLECTIF", label: "Collective" },
  { value: "CHAUFFE_EAU_ELECTRIQUE", label: "Chauffe-eau électrique" },
  { value: "CHAUFFE_EAU_GAZ", label: "Chauffe-eau gaz" },
  { value: "BALLON_THERMODYNAMIQUE", label: "Ballon thermodynamique" },
  { value: "SOLAIRE", label: "Solaire" },
];

export const FEES_PAYER_OPTIONS = [
  { value: "vendeur", label: "Vendeur" },
  { value: "acquereur", label: "Acquéreur" },
];

export const CHARGES_TYPE_OPTIONS = [
  { value: "PROVISION", label: "Provision, régularisée chaque année" },
  { value: "FORFAIT", label: "Forfait" },
];

export const OCCUPANCY_OPTIONS = [
  { value: "LIBRE", label: "Libres" },
  { value: "OCCUPE", label: "Occupés" },
];

export const ROOM_TYPE_OPTIONS = [
  { value: "ENTREE", label: "Entrée" },
  { value: "SEJOUR", label: "Séjour" },
  { value: "SALON", label: "Salon" },
  { value: "SALLE_A_MANGER", label: "Salle à manger" },
  { value: "CUISINE", label: "Cuisine" },
  { value: "CHAMBRE", label: "Chambre" },
  { value: "SUITE_PARENTALE", label: "Suite parentale" },
  { value: "BUREAU", label: "Bureau" },
  { value: "SALLE_DE_BAIN", label: "Salle de bain" },
  { value: "SALLE_D_EAU", label: "Salle d'eau" },
  { value: "WC", label: "WC" },
  { value: "DRESSING", label: "Dressing" },
  { value: "BUANDERIE", label: "Buanderie" },
  { value: "CELLIER", label: "Cellier" },
  { value: "CAVE", label: "Cave" },
  { value: "GRENIER", label: "Grenier" },
  { value: "GARAGE", label: "Garage" },
  { value: "TERRASSE", label: "Terrasse" },
  { value: "BALCON", label: "Balcon" },
  { value: "JARDIN", label: "Jardin" },
  { value: "VERANDA", label: "Véranda" },
  { value: "AUTRE", label: "Autre" },
];

export const ENERGY_CLASS_OPTIONS = [
  ...["A", "B", "C", "D", "E", "F", "G"].map((value) => ({ value, label: value })),
  { value: "VIERGE", label: "Vierge" },
];

export const HEATING_TYPE_OPTIONS = [
  { value: "INDIVIDUEL", label: "Individuel" },
  { value: "COLLECTIF", label: "Collectif" },
  { value: "MIXTE", label: "Mixte" },
];

export const HEATING_ENERGY_OPTIONS = [
  { value: "GAZ", label: "Gaz" },
  { value: "ELECTRIQUE", label: "Électrique" },
  { value: "FIOUL", label: "Fioul" },
  { value: "BOIS", label: "Bois" },
  { value: "POMPE_A_CHALEUR", label: "Pompe à chaleur" },
  { value: "GEOTHERMIE", label: "Géothermie" },
  { value: "SOLAIRE", label: "Solaire" },
  { value: "CHAUFFAGE_URBAIN", label: "Chauffage urbain" },
  { value: "MIXTE", label: "Mixte" },
];

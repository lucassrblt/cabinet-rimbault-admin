/** Libellés communs aux demandes des visiteurs (contact et estimation). */

/** Nom affiché. Les formulaires du site ne demandent qu'un nom : pas de prénom. */
export function visitorName(person: {
  firstName?: string | null;
  lastName?: string | null;
}): string {
  return (
    [person.firstName, person.lastName].filter(Boolean).join(" ") || "Sans nom"
  );
}

export const LEAD_SUBJECTS: Record<
  string,
  { label: string; className: string }
> = {
  BIEN_SALE: { label: "Bien à vendre", className: "bg-violet-50 text-violet-700 border-violet-200" },
  BIEN_RENT: { label: "Bien à louer", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  ESTIMATION: { label: "Estimation", className: "bg-orange-50 text-orange-700 border-orange-200" },
  MISE_EN_LOCATION: { label: "Mise en location", className: "bg-teal-50 text-teal-700 border-teal-200" },
  RECHERCHE: { label: "Recherche de bien", className: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  APPOINTMENT: { label: "Rendez-vous", className: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  OTHER: { label: "Autre", className: "bg-slate-50 text-slate-700 border-slate-200" },
};

const EVALUATION_TYPES: Record<string, string> = {
  appartement: "Appartement",
  maison: "Maison",
  villa: "Villa",
  studio: "Studio",
  loft: "Loft",
  penthouse: "Penthouse",
  commerce: "Commerce",
  local_commercial: "Local commercial",
  autre: "Autre",
};

export function evaluationTypeLabel(type: string): string {
  return EVALUATION_TYPES[type.toLowerCase()] ?? type;
}

export const CONDITION_LABELS: Record<string, string> = {
  NEUF: "Neuf",
  TRES_BON_ETAT: "Très bon état",
  BON_ETAT: "Bon état",
  A_RAFRAICHIR: "À rafraîchir",
  A_RENOVER: "À rénover",
  A_RESTAURER: "À restaurer",
};

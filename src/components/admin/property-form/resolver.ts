import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldErrors, Resolver } from "react-hook-form";
import { conditionalIssues, propertyFormSchema } from "./schema";
import type { PropertyFormData } from "./types";

const baseResolver = zodResolver(propertyFormSchema);

/**
 * Le schéma, plus les règles entre champs, vérifiées même quand un champ d'une
 * autre étape est encore vide. Sans cela, « Suivant » laisserait passer une
 * vente sans honoraires tant que la surface n'est pas saisie.
 */
export const propertyFormResolver: Resolver<PropertyFormData> = async (
  values,
  context,
  options,
) => {
  const result = await baseResolver(values, context, options);
  if (Object.keys(result.errors).length === 0) return result;

  const errors = { ...result.errors } as Record<string, unknown>;
  for (const { path, message } of conditionalIssues(values)) {
    errors[path] ??= { type: "custom", message };
  }
  return { values: {}, errors: errors as FieldErrors<PropertyFormData> };
};

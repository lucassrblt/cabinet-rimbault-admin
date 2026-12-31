/**
 * Ordre des photos d'un bien. La première est la photo principale : `isMain` et
 * `order` sont toujours écrits ensemble. Pour les photos enregistrées avant
 * cette règle, la principale passe devant, comme sur le site.
 */
export const IMAGE_ORDER = [
  { isMain: "desc" as const },
  { order: "asc" as const },
];

export function sortImages<T extends { isMain: boolean; order: number }>(
  images: T[],
): T[] {
  return [...images].sort(
    (a, b) => Number(b.isMain) - Number(a.isMain) || a.order - b.order,
  );
}

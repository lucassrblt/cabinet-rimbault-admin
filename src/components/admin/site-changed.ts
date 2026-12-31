/** Prévient le bouton « Mettre le site à jour » qu'une annonce a changé. */
export const SITE_CHANGED_EVENT = "site-changed";

export const notifySiteChanged = () =>
  window.dispatchEvent(new Event(SITE_CHANGED_EVENT));

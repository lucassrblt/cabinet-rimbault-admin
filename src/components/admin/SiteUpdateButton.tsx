"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Globe, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SITE_CHANGED_EVENT } from "@/components/admin/site-changed";
import type { SiteState, SiteStatus } from "@/lib/site-publication";

const POLL_MS = 15000;

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

const TEXTS: Record<SiteState, { label: string; short: string; text: string }> = {
  pending: {
    label: "Mettre le site à jour",
    short: "À publier",
    text: "Des modifications ne sont pas encore sur le site. Terminez d'abord toutes vos corrections : elles partiront ensemble.",
  },
  building: {
    label: "Mise à jour en cours",
    short: "En cours",
    text: "Le site se met à jour. Comptez quelques minutes, vous pouvez continuer à travailler. Une modification faite maintenant sera peut-être à publier ensuite.",
  },
  late: {
    label: "Mise à jour à relancer",
    short: "À relancer",
    text: "La dernière mise à jour n'a pas abouti. Le site en ligne n'a pas changé. Relancez-la ; si cela se reproduit, prévenez la personne qui s'occupe du site.",
  },
  upToDate: {
    label: "Site à jour",
    short: "À jour",
    text: "Le site montre vos dernières modifications.",
  },
  unknown: {
    label: "Mettre le site à jour",
    short: "Site",
    text: "La date de la dernière mise à jour du site n'est pas connue.",
  },
};

/** État du site, visible sur toutes les pages, et mise à jour à la demande. */
export function SiteUpdateButton() {
  const pathname = usePathname();
  const [status, setStatus] = useState<SiteStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastRequest = useRef(0);

  // Une réponse en retard n'écrase pas une plus récente. Une lecture ratée
  // garde le dernier état connu : la suivante le corrigera.
  const refresh = useCallback(async () => {
    const request = ++lastRequest.current;
    try {
      const response = await fetch("/api/site-publication");
      if (!response.ok) return;
      const next = await response.json();
      if (request === lastRequest.current) setStatus(next);
    } catch {
      // Réseau coupé.
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(SITE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SITE_CHANGED_EVENT, refresh);
  }, [refresh, pathname]);

  const isBuilding = status?.state === "building";
  useEffect(() => {
    if (!isBuilding) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [isBuilding, refresh]);

  const update = async () => {
    setIsSending(true);
    setError(null);
    try {
      const response = await fetch("/api/site-publication", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      lastRequest.current++;
      setStatus(result);
    } catch (e) {
      setError(
        (e instanceof Error && e.message) || "Réessayez dans un instant.",
      );
      refresh();
    } finally {
      setIsSending(false);
    }
  };

  // État jamais lu : mieux vaut aucun bouton qu'une information fausse.
  if (!status) return null;

  const { state, configured, builtAt, requestedAt } = status;
  const { label, short, text } = TEXTS[state];
  const toDo = state === "pending" || state === "late";
  const Icon = isBuilding
    ? Loader2
    : state === "late"
      ? TriangleAlert
      : state === "upToDate"
        ? Check
        : Globe;

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={toDo ? "default" : "outline"}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={label}
      >
        <Icon className={`mr-2 h-4 w-4 ${isBuilding ? "animate-spin" : ""}`} />
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">{short}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{text}</DialogDescription>
          </DialogHeader>
          <div aria-live="polite" className="space-y-1 text-sm text-muted-foreground">
            {isBuilding && requestedAt && <p>Demandée le {when(requestedAt)}.</p>}
            {builtAt && <p>Le site montre les annonces du {when(builtAt)}.</p>}
            {!configured && (
              <p>
                Le bouton n&apos;est pas encore relié au site. Demandez à la
                personne qui s&apos;occupe du site de terminer ce réglage.
              </p>
            )}
            {error && <p className="text-destructive">{error}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Fermer
            </Button>
            {!isBuilding && (
              <Button
                variant={state === "upToDate" ? "outline" : "default"}
                disabled={!configured || isSending}
                onClick={update}
              >
                {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {state === "upToDate"
                  ? "Mettre à jour quand même"
                  : "Mettre le site à jour"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

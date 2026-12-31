"use client";

import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import {
  missingForSale,
  whyNotOnline,
  type SiteProperty,
} from "@/lib/site-rules";

/** Dit si le bien enregistré est sur le site et, sinon, ce qui l'en empêche. */
export function SitePresence({ property }: { property: SiteProperty }) {
  const isSold = property.status === "VENDU";
  const reasons = isSold ? missingForSale(property) : whyNotOnline(property);
  if (isSold && !property.isPublished) {
    reasons.push("« Montrer cette vente » n'est pas coché");
  }
  const ok = reasons.length === 0;

  return (
    <p
      className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
        ok
          ? "border-green-200 bg-green-50 text-green-800"
          : "border-border bg-muted/50 text-muted-foreground"
      }`}
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>
        {isSold
          ? ok
            ? "Cette vente peut être montrée sur l'accueil."
            : `Cette vente n'est pas montrée : ${reasons.join(", ")}.`
          : ok
            ? "Cette annonce est prévue sur le site."
            : `Cette annonce n'est pas sur le site : ${reasons.join(", ")}.`}{" "}
        <Link href="/home-page" className="underline underline-offset-2">
          Voir la page d&apos;accueil
        </Link>
      </span>
    </p>
  );
}

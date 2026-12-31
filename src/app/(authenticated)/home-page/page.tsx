"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SortableItem, SortableList } from "@/components/admin/Sortable";
import { PROPERTY_TYPE_OPTIONS } from "@/components/admin/property-form/constants";
import { notifySiteChanged } from "@/components/admin/site-changed";
import { useToast } from "@/hooks/use-toast";
import type { HomePage } from "@/lib/home-page";
import {
  HOME_LARGE_PLACES,
  HOME_PLACES,
  SALES_PLACES,
} from "@/lib/site-rules";

type Listing = HomePage["online"][number];
type Sale = HomePage["sales"][number];

/** Le nom que le site affiche. */
function siteTitle(listing: Listing) {
  const { siteName, characteristics, propertyType, title } = listing;
  if (siteName) return siteName;
  if (!characteristics) return title;
  const { rooms, roomsLabel, surface } = characteristics;
  const isShop = propertyType === "LOCAL_COMMERCIAL";
  const isFlat = propertyType === "APPARTEMENT";
  const type = isShop
    ? "Boutique"
    : isFlat && rooms === 1
      ? "Studio"
      : (PROPERTY_TYPE_OPTIONS.find(({ value }) => value === propertyType)?.label ??
        "Bien");
  const count = roomsLabel || (!isShop && rooms > 1 ? `${rooms} pièces` : "");
  const name = [!(isFlat && count && rooms !== 1) && type, count]
    .filter(Boolean)
    .join(" ");
  return `${name} de ${Math.round(surface)} m²`;
}

const month = (date: string | Date) =>
  new Date(date).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function Summary({ listing }: { listing: Listing }) {
  const details = [
    `Réf. ${listing.reference}`,
    listing.location?.neighborhood,
    listing.finance?.price &&
      `${listing.finance.price.toLocaleString("fr-FR")} €`,
  ].filter(Boolean);
  return (
    <>
      {listing.images[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={listing.images[0].url}
          alt=""
          draggable={false}
          className="h-14 w-20 shrink-0 rounded bg-muted object-cover"
        />
      ) : (
        <div className="h-14 w-20 shrink-0 rounded bg-muted" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">
          {siteTitle(listing)}
        </p>
        <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
      </div>
    </>
  );
}

function EditLink({ listing }: { listing: Listing }) {
  return (
    <Button asChild variant="ghost" size="icon" className="h-11 w-11 shrink-0">
      <Link
        href={`/properties/${listing.id}`}
        aria-label={`Modifier l'annonce ${listing.reference}`}
        title="Modifier l'annonce"
      >
        <Pencil className="h-4 w-4" />
      </Link>
    </Button>
  );
}

export default function HomePageScreen() {
  const { toast } = useToast();
  const [page, setPage] = useState<HomePage | null>(null);
  const [failed, setFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/home-page");
      if (!response.ok) throw new Error();
      setPage(await response.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // L'écran montre le choix tout de suite, puis la réponse du serveur fait foi.
  const save = async (choice: {
    propertyIds?: string[];
    saleId?: string;
    shown?: boolean;
  }) => {
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const response = await fetch("/api/home-page", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(choice),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPage(result);
      notifySiteChanged();
      toast({
        title: "Choix enregistré",
        description: "Il sera sur le site à sa prochaine mise à jour.",
      });
    } catch (error) {
      toast({
        title: "Choix non enregistré",
        description:
          (error instanceof Error && error.message) ||
          "Réessayez dans un instant.",
        variant: "destructive",
      });
      await load();
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  if (!page) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 text-muted-foreground">
        {failed ? (
          <>
            <p>La page d&apos;accueil n&apos;a pas pu être lue.</p>
            <Button variant="outline" onClick={load}>
              Réessayer
            </Button>
          </>
        ) : (
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        )}
      </div>
    );
  }

  const { online, sales } = page;
  const shown = online.slice(0, HOME_PLACES);
  const ids = shown.map(({ id }) => id);
  const isChosen = online.some(({ homeOrder }) => homeOrder);

  const choose = (propertyIds: string[]) => {
    const byId = new Map(online.map((listing) => [listing.id, listing]));
    const next = propertyIds.map((id, index) => ({
      ...byId.get(id)!,
      homeOrder: index + 1,
    }));
    setPage({
      ...page,
      online: [
        ...next,
        ...online
          .filter(({ id }) => !propertyIds.includes(id))
          .map((listing) => ({ ...listing, homeOrder: null })),
      ],
    });
    save({ propertyIds });
  };

  // Un bien déjà à l'accueil échange sa place ; un autre prend celle-ci.
  const place = (index: number, id: string) => {
    const next = [...ids];
    const from = next.indexOf(id);
    if (from >= 0) next[from] = next[index];
    next[index] = id;
    choose(next);
  };

  const shownSales = sales.filter((sale) => sale.shown);
  const toggleSale = (sale: Sale) =>
    save({ saleId: sale.id, shown: !sale.shown });
  const saleState = (sale: Sale) => {
    if (sale.shown) return "Sur l'accueil";
    if (sale.missing.length > 0) return `À compléter : ${sale.missing.join(", ")}`;
    if (!sale.isPublished) return "Pas choisi";
    return "Trois ventes plus récentes sont montrées à sa place";
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Page d&apos;accueil
        </h1>
        <p className="mt-1 text-muted-foreground">
          Choisissez les biens et les ventes que les visiteurs voient en premier.
        </p>
      </div>

      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Biens mis en avant
          </CardTitle>
          <CardDescription>
            L&apos;accueil montre {HOME_PLACES} biens : les {HOME_LARGE_PLACES}{" "}
            premiers en grand, les deux suivants en petit. Faites glisser la
            poignée pour changer l&apos;ordre. La page « Nos biens » suit le
            même ordre, ventes et locations à part.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {shown.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Aucune annonce en ligne pour le moment.
            </p>
          )}
          <SortableList
            ids={ids}
            itemName="bien"
            layout="list"
            disabled={isSaving}
            onReorder={choose}
          >
            <div className="space-y-2">
              {shown.map((listing, index) => (
                <SortableItem
                  key={listing.id}
                  id={listing.id}
                  handleLabel={`Déplacer le bien ${index + 1} : ${siteTitle(listing)}`}
                  className="rounded-lg border border-border bg-card p-2"
                >
                  {(handle) => (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <div className="flex min-w-0 flex-1 basis-72 items-center gap-2 sm:gap-3">
                        {handle}
                        <span className="w-14 shrink-0 text-center text-xs text-muted-foreground">
                          <b className="block text-base text-foreground">
                            {index + 1}
                          </b>
                          {index < HOME_LARGE_PLACES ? "en grand" : "en petit"}
                        </span>
                        <Summary listing={listing} />
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <Select
                          value=""
                          disabled={isSaving || online.length < 2}
                          onValueChange={(id) => id && place(index, id)}
                        >
                          <SelectTrigger
                            className="h-11 w-[170px]"
                            aria-label={`Changer le bien de la place ${index + 1}`}
                          >
                            <SelectValue placeholder="Changer de bien" />
                          </SelectTrigger>
                          <SelectContent>
                            {online.map((other, otherIndex) =>
                              other.id === listing.id ? null : (
                                <SelectItem key={other.id} value={other.id}>
                                  {siteTitle(other)} ({other.reference})
                                  {otherIndex < HOME_PLACES &&
                                    `, échanger avec la place ${otherIndex + 1}`}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                        <EditLink listing={listing} />
                      </div>
                    </div>
                  )}
                </SortableItem>
              ))}
            </div>
          </SortableList>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p className="flex-1 basis-64">
              {isChosen
                ? "Si un de ces biens est vendu ou retiré, les suivants remontent et le plus récent prend la dernière place."
                : "Aucun choix pour l'instant : le site montre les biens les plus récents. Déplacez-en un pour choisir vous-même."}
            </p>
            {isChosen && (
              <Button
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => save({ propertyIds: [] })}
              >
                Revenir aux plus récents
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Nos dernières ventes
          </CardTitle>
          <CardDescription>
            Trois ventes, de la plus récente à la plus ancienne : quartier, type
            de bien, surface et mois de signature. Ni prix, ni adresse, ni photo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p
            className={`rounded-lg px-4 py-3 text-sm ${
              shownSales.length < SALES_PLACES
                ? "bg-amber-50 text-amber-800"
                : "bg-green-50 text-green-800"
            }`}
          >
            {shownSales.length < SALES_PLACES
              ? `${shownSales.length} vente${shownSales.length > 1 ? "s" : ""} sur ${SALES_PLACES} : la section reste masquée tant qu'il n'y en a pas trois.`
              : "Trois ventes sont choisies : la section est montrée. Pour en changer, retirez-en une d'abord."}
          </p>
          {sales.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Aucun bien vendu. Dans une annonce, passez le statut à « Vendu » et
              indiquez la date de signature.
            </p>
          )}
          <ul className="space-y-2">
            {sales.map((sale) => (
              <li
                key={sale.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border p-2"
              >
                <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
                  <Summary listing={sale} />
                </div>
                <div className="ml-auto flex items-center justify-end gap-1 sm:gap-2">
                  <span className="text-right text-xs text-muted-foreground">
                    {sale.soldAt && (
                      <span className="block">Signé en {month(sale.soldAt)}</span>
                    )}
                    {sale.shown ? (
                      <Badge
                        variant="outline"
                        className="border-green-200 bg-green-50 text-green-700"
                      >
                        {saleState(sale)}
                      </Badge>
                    ) : (
                      saleState(sale)
                    )}
                  </span>
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={
                      isSaving ||
                      (!sale.shown &&
                        (sale.missing.length > 0 ||
                          shownSales.length >= SALES_PLACES))
                    }
                    onClick={() => toggleSale(sale)}
                    aria-label={`${sale.shown ? "Retirer" : "Montrer"} la vente ${sale.reference}`}
                  >
                    {sale.shown ? "Retirer" : "Montrer"}
                  </Button>
                  <EditLink listing={sale} />
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

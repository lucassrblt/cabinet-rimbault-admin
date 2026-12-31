"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Pencil,
  Trash2,
  Tag,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { notifySiteChanged } from "@/components/admin/site-changed";
import {
  isClosed,
  missingForSale,
  salesOnHome,
  whyNotOnline,
  type SiteProperty,
} from "@/lib/site-rules";

interface PropertyData extends SiteProperty {
  id: string;
  reference: string;
  title: string;
  propertyType: string;
  transactionType: string;
  status: string;
  isPublished: boolean;
  createdAt: string;
  finance?: (NonNullable<SiteProperty["finance"]> & { price: number }) | null;
  location?: {
    city: string;
  } | null;
  characteristics?: {
    surface: number;
    rooms: number;
  } | null;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  DISPONIBLE: {
    label: "Disponible",
    className: "bg-green-50 text-green-700 border-green-200",
  },
  SOUS_COMPROMIS: {
    label: "Sous compromis",
    className: "bg-primary/10 text-primary border-primary/20",
  },
  SOUS_OFFRE: {
    label: "Sous offre",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  VENDU: {
    label: "Vendu",
    className: "bg-muted text-muted-foreground border-border",
  },
  LOUE: {
    label: "Loué",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  ARCHIVE: {
    label: "Archivé",
    className: "bg-muted text-muted-foreground border-border",
  },
  BROUILLON: {
    label: "Brouillon",
    className: "bg-muted text-muted-foreground border-border",
  },
};

const typeLabels: Record<string, string> = {
  APPARTEMENT: "Appartement",
  MAISON: "Maison",
  VILLA: "Villa",
  TERRAIN: "Terrain",
  LOCAL_COMMERCIAL: "Local commercial",
  BUREAUX: "Bureaux",
  IMMEUBLE: "Immeuble",
  PARKING: "Parking",
  CAVE: "Cave",
  LOFT: "Loft",
  ATELIER: "Atelier",
  AUTRE: "Autre",
};

function formatPrice(price: number | undefined, transactionType: string) {
  if (!price) return "—";
  if (
    transactionType === "LOCATION" ||
    transactionType === "LOCATION_SAISONNIERE"
  ) {
    return `${price.toLocaleString("fr-FR")} €/mois`;
  }
  return `${price.toLocaleString("fr-FR")} €`;
}

const VIEWS = [
  { value: "all", label: "Toutes" },
  { value: "online", label: "En ligne" },
  { value: "offline", label: "Hors ligne" },
  { value: "sold", label: "Vendus et loués" },
] as const;
type View = (typeof VIEWS)[number]["value"];

function viewOf(property: PropertyData): View {
  if (property.status === "VENDU" || property.status === "LOUE") return "sold";
  return whyNotOnline(property).length === 0 ? "online" : "offline";
}

/** Colonne « Sur le site » : l'état, et ce qui bloque un bien publié. */
function sitePresence(property: PropertyData, shownSales: PropertyData[]) {
  const good = "bg-green-50 text-green-700 border-green-200";
  const blocked = "bg-amber-50 text-amber-700 border-amber-200";
  const off = "bg-muted text-muted-foreground border-border";

  if (property.status === "VENDU") {
    if (shownSales.includes(property)) return { label: "Accueil", className: good };
    const missing = missingForSale(property);
    return property.isPublished && missing.length > 0
      ? { label: "À compléter", className: blocked, why: missing }
      : { label: "Non", className: off };
  }
  const why = whyNotOnline(property);
  if (why.length === 0) return { label: "En ligne", className: good };
  return property.isPublished && !isClosed(property.status)
    ? { label: "Bloquée", className: blocked, why }
    : { label: "Non", className: off };
}

function SitePresenceCell({
  label,
  className,
  why = [],
}: {
  label: string;
  className: string;
  why?: string[];
}) {
  return (
    <>
      <Badge variant="outline" className={className}>
        {label}
      </Badge>
      {why.length > 0 && (
        <span className="mt-1 block max-w-[180px] text-xs text-muted-foreground">
          {why.join(", ")}
        </span>
      )}
    </>
  );
}

export default function PropertiesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [properties, setProperties] = useState<PropertyData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState<View>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [propertyToDelete, setPropertyToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Charger les propriétés
  useEffect(() => {
    async function fetchProperties() {
      try {
        const response = await fetch("/api/properties");

        if (!response.ok) {
          throw new Error("Erreur lors du chargement des annonces");
        }

        const data = await response.json();
        setProperties(data);
      } catch (error) {
        console.error("Error fetching properties:", error);
        toast({
          title: "Erreur de chargement",
          description:
            "Impossible de charger les annonces. Vérifiez votre connexion et réessayez.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    }

    fetchProperties();
  }, [toast]);

  const shownSales = salesOnHome(properties);

  // Filtrer les propriétés
  const filteredProperties = properties.filter((property) => {
    // Filtre de recherche
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesTitle = property.title.toLowerCase().includes(query);
      const matchesRef = property.reference.toLowerCase().includes(query);
      const matchesCity = property.location?.city
        ?.toLowerCase()
        .includes(query);
      if (!matchesTitle && !matchesRef && !matchesCity) return false;
    }

    if (view !== "all" && viewOf(property) !== view) return false;

    // Filtre par type
    if (typeFilter !== "all" && property.propertyType !== typeFilter) {
      return false;
    }

    // Filtre par statut
    if (statusFilter !== "all" && property.status !== statusFilter) {
      return false;
    }

    return true;
  });

  // Gérer le clic sur une ligne
  const handleRowClick = (propertyId: string) => {
    router.push(`/properties/${propertyId}`);
  };

  // Ouvrir la modal de confirmation de suppression
  const handleDelete = (propertyId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    const property = properties.find((p) => p.id === propertyId);
    if (property) {
      setPropertyToDelete({ id: propertyId, title: property.title });
      setDeleteDialogOpen(true);
    }
  };

  // Confirmer et effectuer la suppression
  const confirmDelete = async () => {
    if (!propertyToDelete || isDeleting) return;

    setIsDeleting(true);

    try {
      const response = await fetch(`/api/properties/${propertyToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Erreur lors de la suppression");
      }

      const property = properties.find((p) => p.id === propertyToDelete.id);
      setProperties((prev) => prev.filter((p) => p.id !== propertyToDelete.id));
      notifySiteChanged();
      setDeleteDialogOpen(false);
      setPropertyToDelete(null);

      toast({
        title: "Annonce supprimée",
        description: `L'annonce "${property?.reference}" a été supprimée définitivement.`,
      });
    } catch (error) {
      console.error("Error deleting property:", error);
      toast({
        title: "Échec de la suppression",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de supprimer l'annonce. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Annonces</h1>
          <p className="text-muted-foreground mt-1">
            Gérez toutes vos annonces immobilières
          </p>
        </div>
        <Link href="/properties/new">
          <Button className="shadow-sm">
            <Plus className="mr-2 h-4 w-4" />
            Nouvelle annonce
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-secondary/95 p-1">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium transition-all ${
              view === value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-card/50 hover:text-foreground"
            }`}
          >
            {label} (
            {value === "all"
              ? properties.length
              : properties.filter((p) => viewOf(p) === value).length}
            )
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="shadow-card">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher une annonce..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="Type de bien" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les types</SelectItem>
                <SelectItem value="APPARTEMENT">Appartement</SelectItem>
                <SelectItem value="MAISON">Maison</SelectItem>
                <SelectItem value="VILLA">Villa</SelectItem>
                <SelectItem value="TERRAIN">Terrain</SelectItem>
                <SelectItem value="LOCAL_COMMERCIAL">
                  Local commercial
                </SelectItem>
                <SelectItem value="BUREAUX">Bureaux</SelectItem>
                <SelectItem value="IMMEUBLE">Immeuble</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="DISPONIBLE">Disponible</SelectItem>
                <SelectItem value="SOUS_COMPROMIS">Sous compromis</SelectItem>
                <SelectItem value="SOUS_OFFRE">Sous offre</SelectItem>
                <SelectItem value="VENDU">Vendu</SelectItem>
                <SelectItem value="LOUE">Loué</SelectItem>
                <SelectItem value="ARCHIVE">Archivé</SelectItem>
                <SelectItem value="BROUILLON">Brouillon</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="shrink-0">
              <Filter className="mr-2 h-4 w-4" />
              Filtres
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="shadow-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base font-semibold">
            {isLoading
              ? "Chargement..."
              : `${filteredProperties.length} annonce${filteredProperties.length > 1 ? "s" : ""}`}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-muted p-4 mb-4">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-foreground">
                Aucune annonce trouvée
              </h3>
              <p className="text-muted-foreground mt-1">
                {properties.length === 0
                  ? "Créez votre première annonce pour commencer"
                  : "Essayez de modifier vos critères de recherche"}
              </p>
              {properties.length === 0 && (
                <Link href="/properties/new" className="mt-4">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Créer une annonce
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="hidden md:table-cell text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Réf.
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Titre
                  </TableHead>
                  <TableHead className="hidden md:table-cell text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Type
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Prix
                  </TableHead>
                  <TableHead className="hidden md:table-cell text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Ville
                  </TableHead>
                  <TableHead className="hidden md:table-cell text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Surface
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Statut
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Sur le site
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wide w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProperties.map((property) => (
                  <TableRow
                    key={property.id}
                    className="group cursor-pointer"
                    onClick={() => handleRowClick(property.id)}
                  >
                    <TableCell className="hidden font-mono text-sm text-muted-foreground md:table-cell">
                      {property.reference}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">
                      {property.title}
                      <span className="block font-mono text-xs font-normal text-muted-foreground md:hidden">
                        {property.reference}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {typeLabels[property.propertyType] ||
                        property.propertyType}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">
                      {formatPrice(
                        property.finance?.price,
                        property.transactionType,
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {property.location?.city || "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {property.characteristics?.surface
                        ? `${property.characteristics.surface} m²`
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={statusConfig[property.status]?.className}
                      >
                        {statusConfig[property.status]?.label ||
                          property.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <SitePresenceCell {...sitePresence(property, shownSales)} />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          asChild
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 transition-opacity focus-visible:opacity-100 data-[state=open]:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                            aria-label={`Actions pour l'annonce ${property.reference}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-48 shadow-elevated"
                        >
                          <DropdownMenuLabel className="text-xs text-muted-foreground uppercase tracking-wide font-normal">
                            Actions
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/properties/${property.id}`);
                            }}
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/labels?propertyId=${property.id}`);
                            }}
                          >
                            <Tag className="mr-2 h-4 w-4" />
                            Générer étiquette
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive cursor-pointer"
                            onClick={(e) => handleDelete(property.id, e)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal de confirmation de suppression */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) {
            setPropertyToDelete(null);
            setIsDeleting(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmation de suppression</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer l&apos;annonce{" "}
              <strong>{propertyToDelete?.title}</strong> ?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              La suppression est irréversible, tous les documents liés à
              l&apos;annonce seront perdus.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setPropertyToDelete(null);
                setIsDeleting(false);
              }}
              disabled={isDeleting}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Suppression...
                </>
              ) : (
                "Confirmer"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

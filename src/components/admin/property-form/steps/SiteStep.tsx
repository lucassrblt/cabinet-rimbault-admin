"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BooleanField,
  InputField,
  SelectField,
  TextareaField,
  siteHelp,
} from "../components/fields";
import { RoomsField } from "../components/RoomsField";
import { CHARGES_TYPE_OPTIONS, OCCUPANCY_OPTIONS } from "../constants";
import type { PropertyFormData } from "../types";

interface SiteStepProps {
  form: UseFormReturn<PropertyFormData>;
  floorPlan: File | null;
  setFloorPlan: (file: File | null) => void;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="shadow-card">
      <CardHeader className="pb-4">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

/**
 * Champs du site internet. Tous facultatifs, sauf le type de charges d'une
 * location : chaque aide donne un exemple et ce que le site affiche sans rien.
 */
export function SiteStep({ form, floorPlan, setFloorPlan }: SiteStepProps) {
  const transactionType = form.watch("transactionType");
  const isRental =
    transactionType === "LOCATION" ||
    transactionType === "LOCATION_SAISONNIERE";
  const isShop = form.watch("propertyType") === "LOCAL_COMMERCIAL";
  const isOccupied = form.watch("occupancyStatus") === "OCCUPE";
  const floorPlanUrl = form.watch("floorPlanUrl");

  return (
    <div className="space-y-6">
      {isRental && (
        <Section
          title="Location"
          description="Le loyer se saisit à la première étape, charges comprises."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              form={form}
              name="chargesType"
              label={
                transactionType === "LOCATION" ? "Charges *" : "Charges"
              }
              options={CHARGES_TYPE_OPTIONS}
              help="Provision : montant ajusté chaque année selon les dépenses réelles. Forfait : montant fixe."
            />
            <InputField
              form={form}
              name="depot"
              label="Dépôt de garantie"
              type="number"
              unit="€"
              help={siteHelp("900 €", "ligne masquée")}
            />
            <InputField
              form={form}
              name="tenantFees"
              label="Honoraires du locataire : visite, dossier et bail"
              type="number"
              unit="€"
              help={siteHelp(
                "496,10 € pour 41 m²",
                "calculé avec le barème de l'agence",
              )}
            />
            <InputField
              form={form}
              name="inventoryFees"
              label="Honoraires du locataire : état des lieux"
              type="number"
              unit="€"
              help={siteHelp(
                "124,23 € pour 41 m², en plus du montant précédent",
                "calculé avec le barème de l'agence",
              )}
            />
            <InputField
              form={form}
              name="availableFrom"
              label="Disponible à partir du"
              type="date"
              help={siteHelp("01/03/2027", "ligne masquée")}
            />
            <BooleanField form={form} name="isFurnished" label="Meublé" />
          </div>
        </Section>
      )}

      {isShop && !isRental && (
        <Section title="Murs commerciaux">
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField
              form={form}
              name="occupancyStatus"
              label="Murs"
              options={OCCUPANCY_OPTIONS}
              help="Occupés : un locataire est en place."
            />
            {isOccupied && (
              <>
                <InputField
                  form={form}
                  name="currentRent"
                  label="Loyer actuel, par mois"
                  type="number"
                  unit="€"
                  help={siteHelp("1 200 €", "ligne masquée")}
                />
                <InputField
                  form={form}
                  name="leaseEndDate"
                  label="Fin du bail"
                  type="date"
                  help={siteHelp("31/03/2029", "ligne masquée")}
                />
              </>
            )}
          </div>
        </Section>
      )}

      <Section
        title="Textes du site"
        description="Tout est facultatif. Le titre et la description de la première étape restent ceux des annonces."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <InputField
            form={form}
            name="siteName"
            label="Nom du bien"
            help={siteHelp(
              "L'appartement au bow-window",
              "« 4 pièces de 89 m² »",
            )}
          />
          <InputField
            form={form}
            name="roomsLabel"
            label="Nombre de pièces affiché"
            help={siteHelp("2/3 pièces", "calculé avec le nombre de pièces")}
          />
        </div>
        <TextareaField
          form={form}
          name="shortDescription"
          label="Texte court"
          help={siteHelp(
            "Quatre pièces traversant, au calme, à deux pas du métro.",
            "début de la description",
          )}
        />
        <TextareaField
          form={form}
          name="sitePresentation"
          label="Texte de présentation"
          help={siteHelp(
            "Un appartement familial en double exposition…",
            "le texte court, sinon la description",
          )}
        />
        <InputField
          form={form}
          name="locationHint"
          label="Repère"
          help={siteHelp(
            "Près du métro Gabriel Péri. N'écrivez pas l'adresse : ce texte est public",
            "le quartier",
          )}
        />
        <TextareaField
          form={form}
          name="surroundings"
          label="Autour du bien"
          help={siteHelp(
            "Proche des commerces, des écoles et du parc.",
            "ligne masquée",
          )}
        />
        <div className="grid gap-5 sm:grid-cols-3">
          <InputField
            form={form}
            name="highlight1"
            label="Point fort 1"
            help={siteHelp("1 chambre, une 2e possible", "étage et chambres")}
          />
          <InputField form={form} name="highlight2" label="Point fort 2" />
          <InputField form={form} name="highlight3" label="Point fort 3" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            form={form}
            name="homeOrder"
            label="Ordre à l'accueil"
            numeric
            emptyLabel="Aucun"
            options={[
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
            ]}
            help={siteHelp(
              "1 pour le premier bien de l'accueil. Un seul bien par place",
              "absent des trois premiers",
            )}
          />
        </div>
      </Section>

      <Section title="Option, annexes et travaux">
        <div className="grid gap-5 sm:grid-cols-2">
          <InputField
            form={form}
            name="optionLabel"
            label="Option vendue en plus"
            help={siteHelp("Parking", "ligne masquée")}
          />
          <InputField
            form={form}
            name="optionPrice"
            label="Prix de l'option"
            type="number"
            unit="€"
            help={siteHelp("15 000 €", "ligne masquée")}
          />
          <InputField
            form={form}
            name="cellarLocation"
            label="Emplacement de la cave"
            help={siteHelp(
              "En sous-sol. Cochez aussi « Cave » dans les équipements",
              "« Cave »",
            )}
          />
          <InputField
            form={form}
            name="recentWorks"
            label="Travaux récents du bien"
            help={siteHelp("Toiture refaite en 2019", "ligne masquée")}
          />
          <BooleanField
            form={form}
            name="hasBikeStorage"
            label="Local à vélos"
            help="Si décoché : ligne masquée"
          />
        </div>
      </Section>

      <Section
        title="Détail des pièces"
        description="Les pièces s'affichent dans cet ordre. Sans pièce, le site masque la liste."
      >
        <RoomsField form={form} />
      </Section>

      <Section
        title="Plan du bien"
        description="Image ou PDF. Sans plan, le site masque la section."
      >
        {floorPlan || floorPlanUrl ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0" />
              {floorPlan ? (
                <span className="truncate">
                  {floorPlan.name} (envoyé à l&apos;enregistrement)
                </span>
              ) : (
                <a
                  href={floorPlanUrl ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Voir le plan enregistré
                </a>
              )}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (floorPlan) setFloorPlan(null);
                else form.setValue("floorPlanUrl", null, { shouldDirty: true });
              }}
            >
              <X className="mr-1 h-4 w-4" />
              Retirer
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="floor-plan">Fichier du plan</Label>
            <Input
              id="floor-plan"
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setFloorPlan(e.target.files?.[0] ?? null)}
            />
          </div>
        )}
      </Section>
    </div>
  );
}

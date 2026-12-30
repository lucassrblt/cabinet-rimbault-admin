"use client"

import { UseFormReturn } from "react-hook-form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EnergyLabelsPreview } from "../components/EnergyLabelsPreview"
import { EnergyConsistencyWarning } from "../components/EnergyConsistencyWarning"
import { InputField } from "../components/fields"
import { isEnergyOptional } from "../schema"
import { ENERGY_CLASSES, HEATING_TYPE_OPTIONS, HEATING_ENERGY_OPTIONS } from "../constants"
import type { PropertyFormData, PropertyApiData } from "../types"

interface EnergyStepProps {
  form: UseFormReturn<PropertyFormData>
  mode: "create" | "edit"
  initialData?: PropertyApiData
  previewDpeUrl: string | null
  previewGesUrl: string | null
  setPreviewDpeUrl: (url: string | null) => void
  setPreviewGesUrl: (url: string | null) => void
  isGeneratingLabels: boolean
  setIsGeneratingLabels: (loading: boolean) => void
}

export function EnergyStep({
  form,
  mode,
  initialData,
  previewDpeUrl,
  previewGesUrl,
  setPreviewDpeUrl,
  setPreviewGesUrl,
  isGeneratingLabels,
  setIsGeneratingLabels,
}: EnergyStepProps) {
  const energyClass = form.watch("energyClass")
  const gesClass = form.watch("gesClass")
  const propertyType = form.watch("propertyType")
  const optional = isEnergyOptional({ propertyType, energyClass, gesClass })
  const star = optional ? "" : " *"
  // « Vierge » n'est proposé que pour un local commercial : un logement doit
  // avoir une classe. Un bien qui la porte déjà la garde.
  const classesFor = (current: string | null | undefined) =>
    propertyType === "LOCAL_COMMERCIAL" || current === "VIERGE"
      ? [...ENERGY_CLASSES, "VIERGE"]
      : ENERGY_CLASSES
  const classHelp =
    propertyType === "LOCAL_COMMERCIAL"
      ? "« Vierge » si le diagnostic ne donne pas de classe"
      : "La classe « vierge » n'est pas autorisée pour un logement"

  return (
    <div className="space-y-6">
      {/* DPE */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">Diagnostic de Performance Énergétique</CardTitle>
          <CardDescription>
            {optional
              ? "Facultatif pour ce bien : remplissez ce que donne le diagnostic"
              : "Informations obligatoires pour la vente ou la location"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="energyClass"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Classe énergie (DPE){star}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {classesFor(energyClass).map((c) => (
                        <SelectItem key={c} value={c}>
                          {c === "VIERGE" ? "Vierge" : c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription className="text-xs">
                    {classHelp}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="energyValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Consommation (énergie primaire){star}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input 
                        type="number" 
                        placeholder="150" 
                        {...field} 
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                        className="pr-24" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                        kWh/m²/an
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="finalEnergyValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Énergie finale</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        placeholder="87"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                        className="pr-24"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                        kWh/m²/an
                      </span>
                    </div>
                  </FormControl>
                  <FormDescription className="text-xs">
                    Facultatif — la ligne n&apos;apparaît sur l&apos;étiquette que si elle est renseignée
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="gesClass"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Classe GES{star}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {classesFor(gesClass).map((c) => (
                        <SelectItem key={c} value={c}>
                          {c === "VIERGE" ? "Vierge" : c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription className="text-xs">
                    {classHelp}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gesValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Émissions GES{star}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input 
                        type="number" 
                        placeholder="25" 
                        {...field} 
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                        className="pr-28" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                        kg CO₂/m²/an
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <EnergyConsistencyWarning
            energyClass={form.watch("energyClass")}
            energyValue={form.watch("energyValue")}
            gesClass={form.watch("gesClass")}
            gesValue={form.watch("gesValue")}
          />
        </CardContent>
      </Card>

      {/* Dépenses annuelles d'énergie */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Dépenses annuelles d&apos;énergie
          </CardTitle>
          <CardDescription>
            Fourchette relevée sur le DPE, abonnements compris.
            {!optional &&
              " La mention est obligatoire sur toute annonce et sur l'étiquette vitrine."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="annualEnergyCostMin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Montant minimum estimé{star}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        placeholder="770"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                        className="pr-16"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                        €/an
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="annualEnergyCostMax"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Montant maximum estimé{star}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        placeholder="1090"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                        className="pr-16"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                        €/an
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="dateReferenceEnergie"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Date d&apos;indexation du prix de l&apos;énergie{star}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Indiquée sur le DPE, souvent le 1er janvier de l&apos;année
                    du diagnostic.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <InputField
              form={form}
              name="dpeDate"
              label="Date du DPE"
              type="date"
              help="Jour où le diagnostic a été établi, à ne pas confondre avec la date des prix de l'énergie."
            />
          </div>
        </CardContent>
      </Card>

      {/* Chauffage */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">Chauffage</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="heatingType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type de chauffage</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {HEATING_TYPE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="heatingEnergy"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Énergie de chauffage</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {HEATING_ENERGY_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </CardContent>
      </Card>

      {/* Prévisualisation des étiquettes */}
      <EnergyLabelsPreview
        form={form}
        mode={mode}
        initialData={initialData}
        previewDpeUrl={previewDpeUrl}
        previewGesUrl={previewGesUrl}
        setPreviewDpeUrl={setPreviewDpeUrl}
        setPreviewGesUrl={setPreviewGesUrl}
        isGeneratingLabels={isGeneratingLabels}
        setIsGeneratingLabels={setIsGeneratingLabels}
      />
    </div>
  )
}


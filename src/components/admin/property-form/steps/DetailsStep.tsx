"use client";

import { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckboxField } from "../components/CheckboxField";
import {
  BooleanField,
  InputField,
  SelectField,
  TextareaField,
} from "../components/fields";
import {
  HOT_WATER_OPTIONS,
  KITCHEN_TYPE_OPTIONS,
  ORIENTATION_OPTIONS,
  VIEW_TYPE_OPTIONS,
} from "../constants";
import type { PropertyFormData } from "../types";

interface DetailsStepProps {
  form: UseFormReturn<PropertyFormData>;
}

export function DetailsStep({ form }: DetailsStepProps) {
  return (
    <div className="space-y-6">
      {/* Caractéristiques */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Caractéristiques
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              control={form.control}
              name="surface"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Surface habitable *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        placeholder="65"
                        {...field}
                        className="pr-10"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                        m²
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="surfaceTerrain"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Surface terrain</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type="number"
                        placeholder="500"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                        className="pr-10"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                        m²
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rooms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pièces *</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bedrooms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Chambres</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              control={form.control}
              name="bathrooms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Salles de bain (avec baignoire)</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="showerRooms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Salles d&apos;eau (avec douche)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="toilets"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WC</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex flex-col items-start space-y-2">
            <FormField
              control={form.control}
              name="floor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Étage</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="floorIsRezDeChaussee"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                  <FormControl>
                    <CheckboxField
                      label="Rez-de-chaussée"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            </div>
            <FormField
              control={form.control}
              name="totalFloors"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre d&apos;étages</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Étages au-dessus du rez-de-chaussée, sans le compter.
                    Immeuble R+6 : 6.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="yearBuilt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Année de construction</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="1990"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </CardContent>
      </Card>

      {/* Surfaces et confort */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Surfaces et confort
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <InputField
              form={form}
              name="surfaceCarrez"
              label="Surface Carrez"
              type="number"
              unit="m²"
            />
            <InputField
              form={form}
              name="surfaceJardin"
              label="Surface du jardin"
              type="number"
              unit="m²"
            />
            <InputField
              form={form}
              name="levelsCount"
              label="Niveaux du bien"
              type="number"
              help="2 pour un duplex"
            />
            <SelectField
              form={form}
              name="kitchenType"
              label="Cuisine"
              options={KITCHEN_TYPE_OPTIONS}
            />
            <SelectField
              form={form}
              name="orientation"
              label="Exposition"
              options={ORIENTATION_OPTIONS}
            />
            <SelectField
              form={form}
              name="viewType"
              label="Vue"
              options={VIEW_TYPE_OPTIONS}
            />
            <SelectField
              form={form}
              name="hotWaterType"
              label="Eau chaude"
              options={HOT_WATER_OPTIONS}
            />
            <InputField
              form={form}
              name="parkingType"
              label="Stationnement : type ou emplacement"
              placeholder="En sous-sol"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <BooleanField
              form={form}
              name="toiletsSeparate"
              label="Toilettes séparées"
            />
            <BooleanField form={form} name="hasDressing" label="Dressing" />
            <BooleanField form={form} name="hasGuardian" label="Gardien" />
          </div>
        </CardContent>
      </Card>

      {/* Équipements */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">Équipements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              control={form.control}
              name="hasBalcony"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Balcon"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasTerrace"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Terrasse"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasGarden"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Jardin"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasParking"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Parking"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasGarage"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Garage"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasCellar"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Cave"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasElevator"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Ascenseur"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hasPool"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <CheckboxField
                      label="Piscine"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </CardContent>
      </Card>

      {/* Copropriété */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">Copropriété</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <FormField
            control={form.control}
            name="isInCopro"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <CheckboxField
                    label="Le bien est en copropriété"
                    checked={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          {form.watch("isInCopro") && (
            <div className="grid gap-5 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="coprLots"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lots principaux</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="coprCharges"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Charges annuelles</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type="number"
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value ? Number(e.target.value) : null,
                            )
                          }
                          className="pr-8"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                          €
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="coprProcedure"
                render={({ field }) => (
                  <FormItem className="flex items-end pb-2">
                    <FormControl>
                      <CheckboxField
                        label="Procédure en cours"
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              {form.watch("coprProcedure") && (
                <div className="sm:col-span-3">
                  <TextareaField
                    form={form}
                    name="coprProcedureDetails"
                    label="Nature de la procédure"
                    placeholder="Recouvrement de charges impayées"
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

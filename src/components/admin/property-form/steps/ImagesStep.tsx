"use client";

import type { ReactNode } from "react";
import { UseFormReturn } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
} from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckboxField } from "../components/CheckboxField";
import type { PropertyFormData } from "../types";

interface ImagesStepProps {
  form: UseFormReturn<PropertyFormData>;
  /** Le bloc des photos, dont l'état appartient au formulaire. */
  photos: ReactNode;
}

export function ImagesStep({ form, photos }: ImagesStepProps) {
  const isSold = form.watch("status") === "VENDU";

  return (
    <div className="space-y-6">
      {photos}

      {/* Publication options */}
      <Card className="shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-semibold">
            Options de publication
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormField
            control={form.control}
            name="isPublished"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <CheckboxField
                    label={isSold ? "Montrer cette vente" : "Publier l'annonce"}
                    checked={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription className="ml-6">
                  {isSold
                    ? "La vente peut apparaître dans « Nos dernières ventes », sur l'accueil"
                    : "Visible sur le site une minute environ après l'enregistrement. Il faut parfois recharger la page deux fois"}
                </FormDescription>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="isExclusive"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <CheckboxField
                    label="Exclusivité"
                    checked={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription className="ml-6">
                  Cette annonce est une exclusivité de l&apos;agence
                </FormDescription>
              </FormItem>
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}

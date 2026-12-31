"use client";

import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROOM_TYPE_OPTIONS } from "../constants";
import type { PropertyFormData } from "../types";
import { InputField, SelectField } from "./fields";

/** Détail des pièces, dans l'ordre où le site les affiche. */
export function RoomsField({ form }: { form: UseFormReturn<PropertyFormData> }) {
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "roomDetails",
  });

  return (
    <div className="space-y-4">
      {fields.map((room, index) => (
        <div
          key={room.id}
          className="space-y-4 rounded-lg border border-border p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Pièce {index + 1}</span>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Monter la pièce ${index + 1}`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Descendre la pièce ${index + 1}`}
                disabled={index === fields.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Supprimer la pièce ${index + 1}`}
                onClick={() => remove(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SelectField
              form={form}
              name={`roomDetails.${index}.type`}
              label="Type *"
              options={ROOM_TYPE_OPTIONS}
              emptyLabel={null}
            />
            <InputField
              form={form}
              name={`roomDetails.${index}.name`}
              label="Nom affiché"
              placeholder="Chambre sur cour"
              help="Si vide : le type de la pièce"
            />
            <InputField
              form={form}
              name={`roomDetails.${index}.surface`}
              label="Surface"
              type="number"
              unit="m²"
              placeholder="12,5"
            />
            <InputField
              form={form}
              name={`roomDetails.${index}.description`}
              label="Précision"
              placeholder="Avec placard"
              help="Pas affichée sur le site"
            />
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          append({ type: "", name: null, surface: null, description: null })
        }
      >
        <Plus className="mr-2 h-4 w-4" />
        Ajouter une pièce
      </Button>
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import type { FieldPath, UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { CheckboxField } from "./CheckboxField";
import type { PropertyFormData } from "../types";

// Champs courts du formulaire de bien : libellé, saisie, aide, erreur.
// Une saisie vidée vaut `null`, jamais une chaîne vide ni zéro.

interface BaseProps {
  form: UseFormReturn<PropertyFormData>;
  name: FieldPath<PropertyFormData>;
  label: string;
  help?: ReactNode;
}

function Help({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <FormDescription className="text-xs">{children}</FormDescription>
  );
}

/** Aide des champs du site : un exemple, et ce que le site affiche sans rien. */
export function siteHelp(example: string, empty: string) {
  return (
    <>
      <span className="block">Exemple : {example}</span>
      <span className="block">Si vide : {empty}</span>
    </>
  );
}

interface InputFieldProps extends BaseProps {
  type?: "text" | "number" | "date";
  unit?: string;
  placeholder?: string;
  maxLength?: number;
}

export function InputField({
  form,
  name,
  label,
  help,
  type = "text",
  unit,
  placeholder,
  maxLength,
}: InputFieldProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className="relative">
            <FormControl>
              <Input
                type={type}
                step={type === "number" ? "any" : undefined}
                min={type === "number" ? 0 : undefined}
                placeholder={placeholder}
                maxLength={maxLength}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={(field.value as string | number | null) ?? ""}
                onChange={(e) => {
                  const { value } = e.target;
                  if (!value) field.onChange(null);
                  else field.onChange(type === "number" ? Number(value) : value);
                }}
                className={unit ? "pr-16" : undefined}
              />
            </FormControl>
            {unit && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                {unit}
              </span>
            )}
          </div>
          <Help>{help}</Help>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function TextareaField({
  form,
  name,
  label,
  help,
  placeholder,
  tall = false,
}: BaseProps & { placeholder?: string; tall?: boolean }) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea
              placeholder={placeholder}
              className={`resize-y ${tall ? "min-h-[180px]" : "min-h-[80px]"}`}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={(field.value as string | null) ?? ""}
              onChange={(e) => field.onChange(e.target.value || null)}
            />
          </FormControl>
          <Help>{help}</Help>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

const NONE = "__vide";

export function SelectField({
  form,
  name,
  label,
  help,
  options,
  emptyLabel = "Non précisé",
  numeric = false,
}: BaseProps & {
  options: readonly { value: string; label: string }[];
  /** Libellé du choix vide ; `null` pour un champ obligatoire. */
  emptyLabel?: string | null;
  numeric?: boolean;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            onValueChange={(value) => {
              // Radix signale une valeur vide quand la liste d'options change.
              if (!value) return;
              if (value === NONE) field.onChange(null);
              else field.onChange(numeric ? Number(value) : value);
            }}
            value={
              field.value ? String(field.value) : emptyLabel === null ? "" : NONE
            }
          >
            <FormControl>
              <SelectTrigger ref={field.ref}>
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {emptyLabel !== null && (
                <SelectItem value={NONE}>{emptyLabel}</SelectItem>
              )}
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Help>{help}</Help>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function BooleanField({ form, name, label, help }: BaseProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <CheckboxField
              label={label}
              checked={Boolean(field.value)}
              onChange={field.onChange}
            />
          </FormControl>
          <Help>{help}</Help>
        </FormItem>
      )}
    />
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldErrors } from "react-hook-form";
import { ArrowLeft, ArrowRight, Save, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";

// Local imports
import { propertyFormResolver } from "./resolver";
import { isEnergyOptional } from "./schema";
import {
  FORM_STEPS,
  STEP_REQUIRED_FIELDS,
  DEFAULT_FORM_VALUES,
} from "./constants";
import { apiDataToFormData, formDataToApiData } from "./utils";
import type {
  PropertyFormProps,
  PropertyFormData,
  PropertyImageData,
} from "./types";

// Step components
import { GeneralInfoStep } from "./steps/GeneralInfoStep";
import { DetailsStep } from "./steps/DetailsStep";
import { EnergyStep } from "./steps/EnergyStep";
import { SiteStep } from "./steps/SiteStep";
import { ImagesStep } from "./steps/ImagesStep";

export function PropertyForm({
  mode,
  initialData,
  propertyId,
}: PropertyFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  // États principaux
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<PropertyImageData[]>(
    initialData?.images || [],
  );

  // Plan choisi, envoyé à l'enregistrement
  const [floorPlan, setFloorPlan] = useState<File | null>(null);

  // État pour la navigation par étapes
  const [currentStep, setCurrentStep] = useState<number>(0);

  // État pour la génération des labels DPE/GES
  const [isGeneratingLabels, setIsGeneratingLabels] = useState(false);
  const [previewDpeUrl, setPreviewDpeUrl] = useState<string | null>(null);
  const [previewGesUrl, setPreviewGesUrl] = useState<string | null>(null);

  const form = useForm<PropertyFormData>({
    resolver: propertyFormResolver,
    defaultValues: initialData
      ? apiDataToFormData(initialData)
      : DEFAULT_FORM_VALUES,
  });

  // Mettre à jour le formulaire quand les données initiales changent
  useEffect(() => {
    if (initialData) {
      const formData = apiDataToFormData(initialData);
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== undefined) {
          form.setValue(key as keyof PropertyFormData, value as never);
        }
      });
      // Mettre à jour les images existantes
      if (initialData.images) {
        setExistingImages(initialData.images);
      }
      // Volontairement, on n'initialise PAS previewDpeUrl / previewGesUrl avec
      // les documents existants : ces états ne portent que des aperçus
      // fraîchement générés. Les y pré-remplir affichait l'ancienne étiquette
      // comme si elle venait d'être régénérée. Les étiquettes déjà
      // enregistrées sont lues depuis initialData.documents à l'affichage.
    }
  }, [initialData, form]);

  // Validation d'une étape spécifique
  const validateStep = async (stepIndex: number): Promise<boolean> => {
    const stepId = FORM_STEPS[stepIndex].id;
    const requiredFields = STEP_REQUIRED_FIELDS[stepId];

    if (requiredFields.length === 0) {
      return true;
    }

    const result = await form.trigger(requiredFields);
    return result;
  };

  // Validation de toutes les étapes jusqu'à une étape cible
  const validateStepsUpTo = async (targetStep: number): Promise<boolean> => {
    for (let i = currentStep; i < targetStep; i++) {
      const isValid = await validateStep(i);
      if (!isValid) {
        setCurrentStep(i);
        return false;
      }
    }
    return true;
  };

  // Navigation vers une étape spécifique (depuis les indicateurs)
  const handleStepClick = async (targetStep: number) => {
    if (targetStep < currentStep) {
      setCurrentStep(targetStep);
      return;
    }

    if (targetStep > currentStep) {
      const isValid = await validateStepsUpTo(targetStep);

      if (!isValid) {
        toast({
          title: "Champs manquants",
          description:
            "Veuillez remplir tous les champs obligatoires avant de continuer.",
          variant: "destructive",
        });
        return;
      }

      setCurrentStep(targetStep);
    }
  };

  // Générer les labels DPE/GES
  const generateEnergyLabels = async () => {
    const energyClass = form.getValues("energyClass");
    const energyValue = form.getValues("energyValue");
    const finalEnergyValue = form.getValues("finalEnergyValue");
    const gesClass = form.getValues("gesClass");
    const gesValue = form.getValues("gesValue");

    if (energyClass === "VIERGE" || gesClass === "VIERGE") {
      return true;
    }

    // Local commercial ou classe vierge : pas d'étiquette à dessiner.
    if (!energyClass || !energyValue || !gesClass || !gesValue) {
      return true;
    }

    setIsGeneratingLabels(true);
    try {
      const response = await fetch("/api/labels/preview-energy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          energyValue,
          energyClass,
          gesValue,
          gesClass,
          finalEnergyValue,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Erreur lors de la génération des labels",
        );
      }

      if (result.success && result.preview) {
        form.setValue("dpeImageUrl", result.preview.dpeImageUrl);
        form.setValue("gesImageUrl", result.preview.gesImageUrl);
        setPreviewDpeUrl(result.preview.dpeImageUrl);
        setPreviewGesUrl(result.preview.gesImageUrl);

        toast({
          title: "Labels générés",
          description:
            "Les étiquettes DPE et GES ont été générées avec succès.",
        });
        return true;
      }
    } catch (error) {
      console.error("Erreur lors de la génération des labels:", error);
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Erreur lors de la génération des labels. Veuillez réessayer.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsGeneratingLabels(false);
    }
    return false;
  };

  const handleNextStep = async () => {
    const isValid = await validateStep(currentStep);

    if (!isValid) {
      toast({
        title: "Champs manquants",
        description:
          "Veuillez remplir tous les champs obligatoires avant de continuer.",
        variant: "destructive",
      });
      return;
    }

    // En quittant l'étape DPE, générer automatiquement les étiquettes
    if (FORM_STEPS[currentStep].id === "dpe") {
      const success = await generateEnergyLabels();
      if (!success && !isEnergyOptional(form.getValues())) {
        return;
      }
    }

    if (currentStep < FORM_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const isLastStep = currentStep === FORM_STEPS.length - 1;

  // Fonction pour uploader les images
  async function uploadImages(targetPropertyId: string, files: File[]) {
    if (files.length > 20) {
      throw new Error(`Trop d'images à la fois. Maximum 20 images par upload.`);
    }

    let propertyReference: string;

    if (mode === "edit" && initialData) {
      propertyReference = initialData.reference;
    } else {
      propertyReference = form.getValues("reference");
      if (!propertyReference) {
        throw new Error(
          "La référence de la propriété est requise pour uploader des images",
        );
      }
    }

    const { uploadMultipleImages } = await import("@/lib/image-upload");

    const { uploaded, failed } = await uploadMultipleImages(
      files,
      propertyReference,
      (uploadedCount, total) => {
        console.log(`📤 Upload: ${uploadedCount}/${total} images uploadées`);
      },
    );

    if (uploaded.length === 0 && failed.length > 0) {
      const errorDetails = failed
        .map((e) => `- ${e.filename}: ${e.error}`)
        .join("\n");
      throw new Error(
        `Aucune image n'a pu être uploadée.\n\nDétails:\n${errorDetails}`,
      );
    }

    if (failed.length > 0) {
      const errorDetails = failed
        .map((e) => `- ${e.filename}: ${e.error}`)
        .join("\n");
      console.warn(
        `⚠️ ${failed.length} image(s) n'ont pas pu être uploadées:\n${errorDetails}`,
      );
    }

    const response = await fetch(`/api/properties/${targetPropertyId}/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        images: uploaded.map((img) => ({
          url: img.url,
          filename: img.filename,
          size: img.size,
          width: img.width,
          height: img.height,
          // La description se saisit ensuite ; le nom du fichier n'en est pas une.
          alt: "",
        })),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Erreur lors de la création des entrées d'images",
      );
    }

    if (failed.length > 0) {
      result.warning = `${failed.length} image(s) n'ont pas pu être uploadées`;
      result.failed = failed.length;
    }

    return result;
  }

  // Supprimer une image existante
  const deleteExistingImage = useCallback(
    async (imageId: string) => {
      if (!propertyId) return;

      try {
        const response = await fetch(
          `/api/properties/${propertyId}/images?imageId=${imageId}`,
          { method: "DELETE" },
        );

        if (!response.ok) {
          throw new Error("Erreur lors de la suppression");
        }

        setExistingImages((prev) => prev.filter((img) => img.id !== imageId));
        toast({
          title: "Image supprimée",
          description: "L'image a été supprimée avec succès.",
        });
      } catch (error) {
        console.error("Error deleting image:", error);
        toast({
          title: "Erreur",
          description: "Impossible de supprimer l'image.",
          variant: "destructive",
        });
      }
    },
    [propertyId, toast],
  );

  // Définir une image comme principale
  const setMainImage = useCallback(
    async (imageId: string) => {
      if (!propertyId) return;

      try {
        const response = await fetch(`/api/properties/${propertyId}/images`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageId, isMain: true }),
        });

        if (!response.ok) {
          throw new Error("Erreur lors de la mise à jour");
        }

        setExistingImages((prev) =>
          prev.map((img) => ({
            ...img,
            isMain: img.id === imageId,
          })),
        );
        toast({
          title: "Image principale définie",
          description: "L'image a été définie comme image principale.",
        });
      } catch (error) {
        console.error("Error setting main image:", error);
        toast({
          title: "Erreur",
          description: "Impossible de définir l'image principale.",
          variant: "destructive",
        });
      }
    },
    [propertyId, toast],
  );

  // Changer l'ordre des photos : l'affichage bouge tout de suite, et revient en
  // arrière si l'enregistrement échoue.
  const moveImage = useCallback(
    async (imageId: string, offset: -1 | 1) => {
      if (!propertyId) return;
      const from = existingImages.findIndex((img) => img.id === imageId);
      const to = from + offset;
      if (from < 0 || to < 0 || to >= existingImages.length) return;

      const reordered = [...existingImages];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      setExistingImages(reordered);

      try {
        const response = await fetch(`/api/properties/${propertyId}/images`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageIds: reordered.map((img) => img.id) }),
        });
        if (!response.ok) throw new Error("Erreur lors de la mise à jour");
      } catch (error) {
        console.error("Error moving image:", error);
        setExistingImages(existingImages);
        toast({
          title: "Erreur",
          description: "Impossible de changer l'ordre des photos.",
          variant: "destructive",
        });
      }
    },
    [propertyId, existingImages, toast],
  );

  // Enregistrer la description d'une photo
  const describeImage = useCallback(
    async (imageId: string, alt: string) => {
      if (!propertyId) return;

      try {
        const response = await fetch(`/api/properties/${propertyId}/images`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageId, alt }),
        });
        if (!response.ok) throw new Error("Erreur lors de la mise à jour");
        setExistingImages((prev) =>
          prev.map((img) => (img.id === imageId ? { ...img, alt } : img)),
        );
      } catch (error) {
        console.error("Error describing image:", error);
        toast({
          title: "Erreur",
          description: "Impossible d'enregistrer la description de la photo.",
          variant: "destructive",
        });
      }
    },
    [propertyId, toast],
  );

  // Enregistrement refusé : revenir à la première étape en erreur
  const onInvalid = (errors: FieldErrors<PropertyFormData>) => {
    const step = FORM_STEPS.findIndex(({ id }) =>
      STEP_REQUIRED_FIELDS[id].some((field) => errors[field]),
    );
    if (step >= 0) setCurrentStep(step);
    toast({
      title: "Champs à corriger",
      description:
        step >= 0
          ? `Vérifiez l'étape « ${FORM_STEPS[step].label} ».`
          : `Vérifiez : ${Object.keys(errors).join(", ")}.`,
      variant: "destructive",
    });
  };

  // Soumission du formulaire
  async function onSubmit(data: PropertyFormData) {
    if (
      currentStep === FORM_STEPS.length - 1 &&
      existingImages.length === 0 &&
      newImages.length === 0
    ) {
      const confirmed = window.confirm(
        "Aucune image n'a été sélectionnée. Voulez-vous vraiment enregistrer l'annonce sans images ?",
      );
      if (!confirmed) {
        return;
      }
    }

    setIsLoading(true);
    try {
      const apiData = formDataToApiData(data);

      if (floorPlan) {
        const { uploadFloorPlan } = await import("@/lib/image-upload");
        const url = await uploadFloorPlan(floorPlan, data.reference);
        apiData.amenities.floorPlanUrl = url;
        // Gardé en cas d'échec plus loin : le plan n'est pas renvoyé deux fois.
        form.setValue("floorPlanUrl", url);
        setFloorPlan(null);
      }

      const url =
        mode === "edit" ? `/api/properties/${propertyId}` : "/api/properties";
      const method = mode === "edit" ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Une erreur est survenue");
      }

      // Note: Les labels DPE et GES sont maintenant générés automatiquement côté serveur
      // dans les routes POST /api/properties et PUT /api/properties/[id]

      const targetPropertyId = mode === "edit" ? propertyId : result.id;

      // Upload des nouvelles images
      if (newImages.length > 0 && targetPropertyId) {
        setIsUploadingImages(true);
        try {
          const uploadResult = await uploadImages(targetPropertyId, newImages);

          if (uploadResult.images && uploadResult.images.length > 0) {
            setExistingImages((prev) => [...prev, ...uploadResult.images]);
            setNewImages([]);
          }

          if (uploadResult.warning) {
            toast({
              title: "Upload partiel",
              description: uploadResult.warning,
              variant: "destructive",
            });
          } else if (uploadResult.uploaded > 0) {
            toast({
              title: "Images uploadées",
              description: `${uploadResult.uploaded} image(s) uploadée(s) avec succès.`,
            });
          }
        } catch (uploadError) {
          console.error("Error uploading images:", uploadError);
          const errorMessage =
            uploadError instanceof Error
              ? uploadError.message
              : "Erreur lors de l'upload des images";

          toast({
            title: "Échec de l'upload",
            description: errorMessage,
            variant: "destructive",
          });
          return;
        } finally {
          setIsUploadingImages(false);
        }
      }

      toast({
        title: mode === "edit" ? "Modifications enregistrées" : "Annonce créée",
        description:
          mode === "edit"
            ? `Les modifications de "${data.title}" ont été enregistrées avec succès.`
            : `L'annonce "${data.reference}" a été créée avec succès.`,
      });

      router.push("/properties");
      router.refresh();
    } catch (error) {
      console.error("Error submitting property:", error);
      toast({
        title:
          mode === "edit" ? "Échec de la modification" : "Échec de la création",
        description:
          error instanceof Error
            ? error.message
            : "Impossible d'enregistrer l'annonce. Vérifiez les données saisies et réessayez.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }

  // Rendu des étapes
  const renderStep = () => {
    switch (FORM_STEPS[currentStep].id) {
      case "general":
        return (
          <GeneralInfoStep
            form={form}
            initialAddress={initialData?.location?.address}
          />
        );
      case "details":
        return <DetailsStep form={form} />;
      case "dpe":
        return (
          <EnergyStep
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
        );
      case "site":
        return (
          <SiteStep
            form={form}
            floorPlan={floorPlan}
            setFloorPlan={setFloorPlan}
          />
        );
      case "images":
        return (
          <ImagesStep
            form={form}
            existingImages={existingImages}
            newImages={newImages}
            setNewImages={setNewImages}
            onDeleteImage={deleteExistingImage}
            onSetMainImage={setMainImage}
            onMoveImage={moveImage}
            onDescribeImage={describeImage}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/properties">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {mode === "edit" ? "Modifier l'annonce" : "Nouvelle annonce"}
          </h1>
          <p className="text-muted-foreground">
            {mode === "edit"
              ? "Modifiez les informations de l'annonce"
              : "Créez une nouvelle annonce immobilière"}
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          {/* Indicateur d'étapes */}
          <div className="bg-secondary/95 p-1 rounded-lg">
            <div className="flex">
              {FORM_STEPS.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleStepClick(index)}
                  className={`
                    flex-1 px-4 py-2.5 text-sm font-medium rounded-md transition-all duration-200
                    ${
                      index === currentStep
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-card/50"
                    }
                  `}
                >
                  <span className="hidden sm:inline">{step.label}</span>
                  <span className="sm:hidden">{step.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Contenu de l'étape courante */}
          <div className="space-y-6">{renderStep()}</div>

          {/* Actions - Navigation entre étapes */}
          <div className="flex justify-between items-center gap-3 pt-4 border-t border-border">
            <div className="flex gap-3">
              <Link href="/properties">
                <Button type="button" variant="ghost">
                  Annuler
                </Button>
              </Link>
            </div>

            <div className="flex gap-3">
              {currentStep > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviousStep}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Précédent
                </Button>
              )}

              {isLastStep ? (
                <Button
                  type="submit"
                  disabled={isLoading || isUploadingImages}
                  className="shadow-sm"
                >
                  {isLoading || isUploadingImages ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {isUploadingImages
                        ? "Upload des images..."
                        : "Enregistrement..."}
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      {mode === "edit"
                        ? "Enregistrer les modifications"
                        : "Enregistrer"}
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleNextStep}
                  disabled={isGeneratingLabels}
                  className="shadow-sm"
                >
                  {isGeneratingLabels ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Génération des étiquettes...
                    </>
                  ) : (
                    <>
                      Suivant
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

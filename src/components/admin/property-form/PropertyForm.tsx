"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldErrors } from "react-hook-form";
import { ArrowLeft, ArrowRight, Save, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { sortImages } from "@/lib/image-order";
import { notifySiteChanged } from "@/components/admin/site-changed";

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
import { ImageUploader, type Photo } from "./components/ImageUploader";
import { SitePresence } from "./components/SitePresence";

/** Photo choisie avant la création de l'annonce, envoyée à l'enregistrement. */
type NewPhoto = Photo & { file: File };

const toPhotos = (images?: PropertyImageData[] | null): Photo[] =>
  sortImages(images ?? []).map(({ id, url, caption }) => ({
    id,
    url,
    caption: caption ?? "",
  }));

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
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  const [photos, setPhotos] = useState<Photo[]>(toPhotos(initialData?.images));
  // Les actions sur les photos partent l'une après l'autre : sinon un ancien
  // ordre pourrait arriver après le nouveau.
  const photoQueue = useRef<Promise<void>>(Promise.resolve());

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
        setPhotos(toPhotos(initialData.images));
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

  // Envoyer des photos, dans l'ordre reçu, à la suite de celles du bien
  async function uploadPhotos(
    targetPropertyId: string,
    reference: string,
    toSend: { file: File; caption: string }[],
  ): Promise<{ images: PropertyImageData[]; failed: number }> {
    const { uploadMultipleImages } = await import("@/lib/image-upload");
    const { uploaded, failed } = await uploadMultipleImages(
      toSend.map(({ file }) => file),
      reference,
    );

    if (uploaded.length === 0) {
      throw new Error("Aucune photo n'a pu être envoyée. Réessayez.");
    }

    // Une photo en échec ne doit pas décaler les descriptions des suivantes.
    const captions = toSend.map(({ caption }) => caption);
    const sent = toSend.map(({ file }) => file.name);
    const response = await fetch(`/api/properties/${targetPropertyId}/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        images: uploaded.map(({ url, filename, size, width, height }) => {
          const index = sent.indexOf(filename);
          sent[index] = "";
          return { url, size, width, height, caption: captions[index] };
        }),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Les photos n'ont pas été enregistrées.");
    }
    return { images: result.images, failed: failed.length };
  }

  const showPhotoError = (error: unknown) => {
    toast({
      title: "Photos non enregistrées",
      description:
        error instanceof Error ? error.message : "Réessayez dans un instant.",
      variant: "destructive",
    });
  };

  // Après un échec, l'écran montre les photos telles qu'elles sont en base.
  const reloadPhotos = async () => {
    const response = await fetch(`/api/properties/${propertyId}/images`).catch(
      () => null,
    );
    if (response?.ok) setPhotos(toPhotos(await response.json()));
  };

  // Annonce existante : l'écran change tout de suite, l'enregistrement suit.
  const savePhotos = (next: Photo[], method: string, body?: object, query = "") => {
    setPhotos(next);
    const url = `/api/properties/${propertyId}/images`;
    photoQueue.current = photoQueue.current.then(async () => {
      try {
        const response = await fetch(url + query, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body && JSON.stringify(body),
        });
        if (!response.ok) throw new Error((await response.json()).error);
        notifySiteChanged();
      } catch (error) {
        showPhotoError(error);
        await reloadPhotos();
      }
    });
  };

  const addPhotos = async (files: File[]) => {
    if (mode === "create") {
      setNewPhotos((prev) => [
        ...prev,
        ...files.map((file) => ({
          id: crypto.randomUUID(),
          url: URL.createObjectURL(file),
          caption: "",
          file,
        })),
      ]);
      return;
    }

    setIsUploadingImages(true);
    try {
      await photoQueue.current;
      const { images, failed } = await uploadPhotos(
        propertyId!,
        initialData!.reference,
        files.map((file) => ({ file, caption: "" })),
      );
      setPhotos((prev) => [...prev, ...toPhotos(images)]);
      notifySiteChanged();
      if (failed > 0) {
        showPhotoError(new Error(`${failed} photo(s) n'ont pas pu être envoyées.`));
      }
    } catch (error) {
      showPhotoError(error);
      await reloadPhotos();
    } finally {
      setIsUploadingImages(false);
    }
  };

  const reorder = <T extends Photo>(list: T[], ids: string[]) =>
    ids.map((id) => list.find((photo) => photo.id === id)!);
  const describe = <T extends Photo>(list: T[], id: string, caption: string) =>
    list.map((photo) => (photo.id === id ? { ...photo, caption } : photo));

  const photosField = (
    <ImageUploader
      photos={mode === "create" ? newPhotos : photos}
      savesNow={mode === "edit"}
      isUploading={isUploadingImages}
      onAdd={addPhotos}
      onReorder={(ids) =>
        mode === "create"
          ? setNewPhotos(reorder(newPhotos, ids))
          : savePhotos(reorder(photos, ids), "PATCH", { imageIds: ids })
      }
      onDescribe={(id, caption) =>
        mode === "create"
          ? setNewPhotos(describe(newPhotos, id, caption))
          : savePhotos(describe(photos, id, caption), "PATCH", {
              imageId: id,
              caption,
            })
      }
      onDelete={(id) => {
        if (mode === "create") {
          const removed = newPhotos.find((photo) => photo.id === id);
          if (removed) URL.revokeObjectURL(removed.url);
          setNewPhotos(newPhotos.filter((photo) => photo.id !== id));
        } else {
          savePhotos(
            photos.filter((photo) => photo.id !== id),
            "DELETE",
            undefined,
            `?imageId=${id}`,
          );
        }
      }}
    />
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
      photos.length === 0 &&
      newPhotos.length === 0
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

      // Photos d'une annonce qui vient d'être créée. En cas d'échec, l'annonce
      // existe déjà : on l'ouvre pour renvoyer les photos, sans la recréer.
      if (mode === "create" && newPhotos.length > 0) {
        setIsUploadingImages(true);
        try {
          const { failed } = await uploadPhotos(
            result.id,
            data.reference,
            newPhotos,
          );
          if (failed > 0) {
            throw new Error(`${failed} photo(s) n'ont pas pu être envoyées.`);
          }
        } catch (uploadError) {
          console.error("Error uploading images:", uploadError);
          toast({
            title: "Annonce créée, photos incomplètes",
            description: `${uploadError instanceof Error ? uploadError.message : ""} Ajoutez-les depuis cette page.`,
            variant: "destructive",
          });
          router.push(`/properties/${result.id}`);
          return;
        } finally {
          setIsUploadingImages(false);
        }
      }

      notifySiteChanged();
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
          <ImagesStep form={form} photos={photosField} />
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

      {mode === "edit" && initialData && (
        <SitePresence property={{ ...initialData, images: photos }} />
      )}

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
                    flex-1 px-1.5 sm:px-4 py-2.5 text-xs sm:text-sm font-medium rounded-md transition-all duration-200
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
          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-border">
            <div className="flex gap-3">
              <Link href="/properties">
                <Button type="button" variant="ghost">
                  Annuler
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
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

              {/* Pas de type « submit » : la touche Entrée enregistrerait tout. */}
              {mode === "edit" && !isLastStep && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isLoading || isUploadingImages}
                  onClick={form.handleSubmit(onSubmit, onInvalid)}
                >
                  {isLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Enregistrer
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

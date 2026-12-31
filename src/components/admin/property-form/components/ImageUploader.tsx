"use client";

import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SortableItem, SortableList } from "@/components/admin/Sortable";
import { useToast } from "@/hooks/use-toast";

export const MAX_IMAGES = 20;

export interface Photo {
  id: string;
  url: string;
  caption: string;
}

interface ImageUploaderProps {
  /** Dans l'ordre du site : la première est la photo principale. */
  photos: Photo[];
  /** Vrai si chaque action est enregistrée tout de suite (annonce existante). */
  savesNow: boolean;
  isUploading: boolean;
  onAdd: (files: File[]) => void;
  onReorder: (ids: string[]) => void;
  onDescribe: (id: string, caption: string) => void;
  onDelete: (id: string) => void;
}

export function ImageUploader({
  photos,
  savesNow,
  isUploading,
  onAdd,
  onReorder,
  onDescribe,
  onDelete,
}: ImageUploaderProps) {
  const { toast } = useToast();
  const ids = photos.map((photo) => photo.id);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    const room = MAX_IMAGES - photos.length;
    if (files.length > room) {
      toast({
        title: "Limite atteinte",
        description: `${MAX_IMAGES} photos au plus par annonce.`,
        variant: "destructive",
      });
    }
    if (files.length > 0 && room > 0) onAdd(files.slice(0, room));
  };

  return (
    <Card className="shadow-card">
      <CardHeader className="pb-4">
        <CardTitle className="text-base font-semibold">Photos du bien</CardTitle>
        <CardDescription>
          Le site montre les photos dans cet ordre. La première est la photo
          principale : on la voit sur l&apos;accueil et dans la liste des biens.
          <span className="mt-1 block text-xs">
            {photos.length} photo{photos.length > 1 ? "s" : ""} sur {MAX_IMAGES}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <label
          className="block cursor-pointer rounded-lg border-2 border-dashed border-border p-6 text-center transition-all focus-within:border-primary hover:border-primary/50 hover:bg-primary/5"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!isUploading) addFiles(e.dataTransfer.files);
          }}
        >
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={isUploading}
            onChange={(e) => {
              addFiles(e.target.files);
              // Sans cela, choisir deux fois le même fichier ne fait rien.
              e.target.value = "";
            }}
          />
          {isUploading ? (
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" />
          ) : (
            <ImagePlus className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          )}
          <span className="block font-medium text-foreground">
            {isUploading ? "Envoi des photos…" : "Ajouter des photos"}
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Touchez ici, ou déposez vos fichiers. Elles se placent à la fin.
          </span>
        </label>

        {photos.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Pour changer l&apos;ordre, faites glisser une photo par sa poignée.
              Au clavier : Espace, les flèches, puis Espace.{" "}
              {savesNow
                ? "Tout est enregistré au fur et à mesure."
                : "Tout sera envoyé quand vous enregistrerez l'annonce."}
            </p>
            <SortableList
              ids={ids}
              itemName="photo"
              layout="grid"
              disabled={isUploading}
              onReorder={onReorder}
            >
              <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {photos.map((photo, index) => (
                  <SortableItem
                    key={photo.id}
                    id={photo.id}
                    handleLabel={`Déplacer la photo ${index + 1}`}
                    className="overflow-hidden rounded-lg border border-border bg-card"
                  >
                    {(handle) => (
                      <>
                        <div className="relative aspect-[4/3] bg-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.url}
                            alt={photo.caption || `Photo ${index + 1}`}
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-2 top-2 rounded bg-foreground/80 px-2 py-1 text-xs font-medium text-background">
                            {index === 0 ? "1 · Principale" : index + 1}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-1">
                          {handle}
                          <div className="flex">
                            {index > 0 && (
                              <button
                                type="button"
                                disabled={isUploading}
                                aria-label={`Mettre la photo ${index + 1} en premier`}
                                title="Mettre en premier"
                                onClick={() =>
                                  onReorder([
                                    photo.id,
                                    ...ids.filter((id) => id !== photo.id),
                                  ])
                                }
                                className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Star className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isUploading}
                              aria-label={`Supprimer la photo ${index + 1}`}
                              title="Supprimer"
                              onClick={() => {
                                if (
                                  !savesNow ||
                                  window.confirm(
                                    `Supprimer définitivement la photo ${index + 1} ?`,
                                  )
                                ) {
                                  onDelete(photo.id);
                                }
                              }}
                              className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="px-2 pb-2">
                          <Input
                            aria-label={`Description de la photo ${index + 1}`}
                            placeholder="Ex. : Le séjour"
                            defaultValue={photo.caption}
                            onKeyDown={(e) => {
                              // Entrée enregistre la description, pas toute l'annonce.
                              if (e.key === "Enter") {
                                e.preventDefault();
                                e.currentTarget.blur();
                              }
                            }}
                            onBlur={(e) => {
                              const caption = e.target.value.trim();
                              if (caption !== photo.caption) {
                                onDescribe(photo.id, caption);
                              }
                            }}
                          />
                        </div>
                      </>
                    )}
                  </SortableItem>
                ))}
              </div>
            </SortableList>
            <p className="text-xs text-muted-foreground">
              La description est facultative. Le site l&apos;utilise pour Google
              et pour les visiteurs malvoyants. Si vide : le nom du bien et le
              numéro de la photo.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

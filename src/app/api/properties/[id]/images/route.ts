import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/api-auth"
import { deleteFromStorage, BUCKETS } from "@/lib/supabase"
import { IMAGE_ORDER } from "@/lib/image-order"
import { refreshSite } from "@/lib/site-refresh"

// Augmenter le timeout pour les opérations multiples (60 secondes)
export const maxDuration = 60
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Lit puis écrit les photos d'un bien sans qu'un autre appareil s'intercale :
 * deux envois simultanés donneraient deux photos principales.
 */
const withLockedPhotos = <T>(
  propertyId: string,
  write: (tx: Prisma.TransactionClient) => Promise<T>
) =>
  prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Property" WHERE "id" = ${propertyId} FOR UPDATE`
      return write(tx)
    },
    { timeout: 20000 }
  )

/** Écrit l'ordre complet des photos. La première devient la principale. */
async function saveOrder(tx: Prisma.TransactionClient, imageIds: string[]) {
  for (const [index, id] of imageIds.entries()) {
    await tx.propertyImage.update({
      where: { id },
      data: { order: index, isMain: index === 0 },
    })
  }
}

/** Les photos du bien, dans l'ordre affiché. */
async function orderedIds(
  tx: Prisma.TransactionClient,
  propertyId: string
): Promise<string[]> {
  const images = await tx.propertyImage.findMany({
    where: { propertyId },
    orderBy: IMAGE_ORDER,
    select: { id: true },
  })
  return images.map((image) => image.id)
}

/**
 * Date le bien après un changement de photo, et prévient le site.
 */
async function photosChanged(propertyId: string) {
  const property = await prisma.property.update({
    where: { id: propertyId },
    data: { updatedAt: new Date() },
    select: {
      status: true,
      isPublished: true,
      reference: true,
      propertyType: true,
      characteristics: { select: { rooms: true, roomsLabel: true } },
    },
  })
  // Sans aucune photo, le bien quitte le site : sa page doit se fermer.
  refreshSite([property], property)
}

// POST /api/properties/[id]/images - Créer les entrées en base après upload direct
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth()
  if (!authResult.authenticated) {
    return authResult.response
  }

  try {
    const { id } = await params
    const body = await request.json()
    const { images } = body

    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { error: "Aucune image fournie" },
        { status: 400 }
      )
    }

    // Vérifier que la propriété existe
    const property = await prisma.property.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!property) {
      return NextResponse.json(
        { error: "Annonce non trouvée" },
        { status: 404 }
      )
    }

    interface ImageInput {
      url: string
      caption?: string
      size?: number
      width?: number | null
      height?: number | null
    }

    const createdImages = await withLockedPhotos(id, async (tx) => {
      // Les rangs sont remis à la suite : les nouvelles photos vont à la fin.
      const current = await orderedIds(tx, id)
      await saveOrder(tx, current)

      // Limiter à 20 images total
      const imagesToCreate: ImageInput[] = images.slice(
        0,
        Math.max(0, 20 - current.length)
      )
      if (imagesToCreate.length < images.length) {
        console.warn(
          `Limite de 20 images atteinte. ${images.length - imagesToCreate.length} images ignorées.`
        )
      }

      const created = []
      for (const [index, img] of imagesToCreate.entries()) {
        const order = current.length + index
        created.push(
          await tx.propertyImage.create({
            data: {
              url: img.url,
              // Le site lit `caption`, les documents de l'admin lisent `alt`.
              caption: img.caption?.trim() || null,
              alt: img.caption?.trim() ?? "",
              order,
              isMain: order === 0,
              propertyId: id,
              size: img.size || 0,
              width: img.width ?? null,
              height: img.height ?? null,
            },
          })
        )
      }
      return created
    })

    await photosChanged(id)

    return NextResponse.json({
      success: true,
      uploaded: createdImages.length,
      images: createdImages,
    })
  } catch (error) {
    console.error("Error creating image records:", error)
    return NextResponse.json(
      {
        error: "Erreur lors de la création des images",
        details: error instanceof Error ? error.message : "Erreur inconnue",
      },
      { status: 500 }
    )
  }
}

// GET /api/properties/[id]/images - Récupérer les images d'une propriété
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth()
  if (!authResult.authenticated) {
    return authResult.response
  }

  try {
    const { id } = await params

    const images = await prisma.propertyImage.findMany({
      where: { propertyId: id },
      orderBy: IMAGE_ORDER,
    })

    return NextResponse.json(images)
  } catch (error) {
    console.error("Error fetching images:", error)
    return NextResponse.json(
      { error: "Erreur lors de la récupération des images" },
      { status: 500 }
    )
  }
}

// DELETE /api/properties/[id]/images - Supprimer une image
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth()
  if (!authResult.authenticated) {
    return authResult.response
  }

  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const imageId = searchParams.get("imageId")

    if (!imageId) {
      return NextResponse.json(
        { error: "ID de l'image requis" },
        { status: 400 }
      )
    }

    // Récupérer l'image
    const image = await prisma.propertyImage.findUnique({
      where: { id: imageId },
    })

    if (!image || image.propertyId !== id) {
      return NextResponse.json(
        { error: "Image non trouvée" },
        { status: 404 }
      )
    }

    // Extraire le chemin du fichier depuis l'URL
    // Support des deux buckets (ancien et nouveau) pour compatibilité
    let filePath: string | null = null
    let bucket: string = BUCKETS.PROPERTY_FILES
    
    if (image.url.includes(BUCKETS.PROPERTY_FILES)) {
      const urlParts = image.url.split(`${BUCKETS.PROPERTY_FILES}/`)
      if (urlParts.length > 1) {
        filePath = urlParts[1].split('?')[0]
        bucket = BUCKETS.PROPERTY_FILES
      }
    } else if (image.url.includes(BUCKETS.PROPERTY_IMAGES)) {
      const urlParts = image.url.split(`${BUCKETS.PROPERTY_IMAGES}/`)
      if (urlParts.length > 1) {
        filePath = urlParts[1].split('?')[0]
        bucket = BUCKETS.PROPERTY_IMAGES
      }
    }
    
    if (filePath) {
      // Supprimer le fichier de Supabase
      const deleteResult = await deleteFromStorage(bucket, filePath)
      if (!deleteResult.success && deleteResult.error) {
        console.error(`Erreur suppression fichier ${filePath}:`, deleteResult.error)
      }
    }

    // Supprimer l'entrée en base de données
    // La suivante remonte : elle devient la principale si c'était la première.
    await withLockedPhotos(id, async (tx) => {
      await tx.propertyImage.delete({ where: { id: imageId } })
      await saveOrder(tx, await orderedIds(tx, id))
    })
    await photosChanged(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting image:", error)
    return NextResponse.json(
      { error: "Erreur lors de la suppression de l'image" },
      { status: 500 }
    )
  }
}

// PATCH /api/properties/[id]/images - Changer l'ordre de toutes les photos
// (`imageIds`), ou la description d'une seule (`imageId` et `caption`)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth()
  if (!authResult.authenticated) {
    return authResult.response
  }

  try {
    const { id } = await params
    const { imageId, caption, imageIds } = await request.json()

    if (Array.isArray(imageIds)) {
      // Une liste incomplète laisserait deux photos au même rang.
      const complete = await withLockedPhotos(id, async (tx) => {
        const current = await orderedIds(tx, id)
        const same =
          current.length > 0 &&
          imageIds.length === current.length &&
          current.every((currentId) => imageIds.includes(currentId))
        if (same) await saveOrder(tx, imageIds)
        return same
      })
      if (!complete) {
        return NextResponse.json(
          { error: "Les photos de cette annonce ont changé. Rechargez la page." },
          { status: 409 }
        )
      }

      await photosChanged(id)
      return NextResponse.json({ success: true })
    }

    if (!imageId || typeof caption !== "string") {
      return NextResponse.json(
        { error: "Photo et description requises" },
        { status: 400 }
      )
    }

    // Vérifier que l'image existe et appartient à cette propriété
    const image = await prisma.propertyImage.findUnique({
      where: { id: imageId },
    })

    if (!image || image.propertyId !== id) {
      return NextResponse.json(
        { error: "Image non trouvée" },
        { status: 404 }
      )
    }

    const text = caption.trim()
    const updatedImage = await prisma.propertyImage.update({
      where: { id: imageId },
      data: { caption: text || null, alt: text },
    })
    await photosChanged(id)

    return NextResponse.json(updatedImage)
  } catch (error) {
    console.error("Error updating image:", error)
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de l'image" },
      { status: 500 }
    )
  }
}

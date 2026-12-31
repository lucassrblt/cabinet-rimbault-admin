import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/api-auth"
import { deleteFromStorage, BUCKETS } from "@/lib/supabase"
import { IMAGE_ORDER } from "@/lib/image-order"
import { markSiteChanged } from "@/lib/site-publication"

// Augmenter le timeout pour les opérations multiples (60 secondes)
export const maxDuration = 60
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Écrit l'ordre complet des photos. La première devient la principale. */
async function saveOrder(imageIds: string[]) {
  await prisma.$transaction(async (tx) => {
    for (const [index, id] of imageIds.entries()) {
      await tx.propertyImage.update({
        where: { id },
        data: { order: index, isMain: index === 0 },
      })
    }
  })
}

/** Les photos du bien, dans l'ordre affiché. */
async function orderedIds(propertyId: string): Promise<string[]> {
  const images = await prisma.propertyImage.findMany({
    where: { propertyId },
    orderBy: IMAGE_ORDER,
    select: { id: true },
  })
  return images.map((image) => image.id)
}

/**
 * Date le bien après un changement de photo. Le site ne relit une fiche que si
 * le bien a changé, et ne voit que ses cinq premières photos dans la liste :
 * sans cette date, il garderait l'ancien ordre jusqu'au lendemain.
 */
async function photosChanged(propertyId: string) {
  const property = await prisma.property.update({
    where: { id: propertyId },
    data: { updatedAt: new Date() },
    select: { status: true, isPublished: true },
  })
  await markSiteChanged(property)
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
      include: { images: true },
    })

    if (!property) {
      return NextResponse.json(
        { error: "Annonce non trouvée" },
        { status: 404 }
      )
    }

    const existingImagesCount = property.images.length
    // Après une suppression, le nombre de photos ne suffit plus : on part du
    // dernier rang utilisé.
    const startOrder = Math.max(
      existingImagesCount,
      ...property.images.map((image) => (image.order ?? 0) + 1)
    )

    // Limiter à 20 images total
    const maxNewImages = 20 - existingImagesCount
    const imagesToCreate = images.slice(0, maxNewImages)

    if (imagesToCreate.length < images.length) {
      console.warn(
        `Limite de 20 images atteinte. ${images.length - imagesToCreate.length} images ignorées.`
      )
    }

    // Créer les entrées en base de données
    interface ImageInput {
      url: string
      caption?: string
      size?: number
      width?: number | null
      height?: number | null
    }
    const createdImages = await Promise.all(
      imagesToCreate.map((img: ImageInput, index: number) =>
        prisma.propertyImage.create({
          data: {
            url: img.url,
            // Le site lit `caption`, les documents de l'admin lisent `alt`.
            caption: img.caption?.trim() || null,
            alt: img.caption?.trim() ?? "",
            order: startOrder + index,
            isMain: existingImagesCount === 0 && index === 0,
            propertyId: id,
            size: img.size || 0,
            width: img.width ?? null,
            height: img.height ?? null,
          },
        })
      )
    )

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
    await prisma.propertyImage.delete({
      where: { id: imageId },
    })

    // La suivante remonte : elle devient la principale si c'était la première.
    await saveOrder(await orderedIds(id))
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
      const current = await orderedIds(id)
      const complete =
        current.length > 0 &&
        imageIds.length === current.length &&
        current.every((currentId) => imageIds.includes(currentId))
      if (!complete) {
        return NextResponse.json(
          { error: "Les photos de cette annonce ont changé. Rechargez la page." },
          { status: 409 }
        )
      }

      await saveOrder(imageIds)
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

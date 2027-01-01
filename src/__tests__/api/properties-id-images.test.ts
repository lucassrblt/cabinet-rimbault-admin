import { describe, it, expect, beforeEach, vi } from 'vitest'

import { mockPrismaClient, resetPrismaMocks } from '../mocks/prisma'
import { setAuthenticated, resetAuthMocks } from '../mocks/auth'

const { refreshSite } = vi.hoisted(() => ({ refreshSite: vi.fn() }))
vi.mock('@/lib/site-refresh', () => ({ refreshSite }))

import {
  mockDeleteFromStorage,
  resetSupabaseMocks,
} from '../mocks/supabase'
import { mockPropertyImages } from '../mocks/fixtures'

import { GET, POST, DELETE, PATCH } from '@/app/api/properties/[id]/images/route'

const savedOrder = () =>
  mockPrismaClient.propertyImage.update.mock.calls.map(([call]) => [call.where.id, call.data])

const paramsOf = (id: string) => ({ params: Promise.resolve({ id }) })

describe('/api/properties/[id]/images', () => {
  beforeEach(() => {
    resetPrismaMocks()
    resetAuthMocks()
    resetSupabaseMocks()
    mockPrismaClient.property.update.mockResolvedValue({
      status: 'DISPONIBLE',
      isPublished: true,
    })
  })

  describe('GET', () => {
    it('retourne 401 si non authentifié', async () => {
      setAuthenticated(false)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images')
      const response = await GET(req, paramsOf('prop-123'))
      expect(response.status).toBe(401)
    })

    it('retourne les images triées par order', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findMany.mockResolvedValue(mockPropertyImages)

      const req = new Request('http://localhost:3000/api/properties/prop-123/images')
      const response = await GET(req, paramsOf('prop-123'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toHaveLength(2)
      expect(mockPrismaClient.propertyImage.findMany).toHaveBeenCalledWith({
        where: { propertyId: 'prop-123' },
        orderBy: [{ isMain: 'desc' }, { order: 'asc' }],
      })
    })

    it('retourne 500 si Prisma rejette', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findMany.mockRejectedValue(new Error('DB'))

      const req = new Request('http://localhost:3000/api/properties/prop-123/images')
      const response = await GET(req, paramsOf('prop-123'))
      expect(response.status).toBe(500)
    })
  })

  describe('POST', () => {
    it('retourne 401 si non authentifié', async () => {
      setAuthenticated(false)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'POST',
        body: JSON.stringify({ images: [{ url: 'u' }] }),
      })
      const response = await POST(req, paramsOf('prop-123'))
      expect(response.status).toBe(401)
    })

    it('retourne 400 si aucune image n\'est fournie', async () => {
      setAuthenticated(true)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'POST',
        body: JSON.stringify({ images: [] }),
      })
      const response = await POST(req, paramsOf('prop-123'))
      const data = await response.json()
      expect(response.status).toBe(400)
      expect(data.error).toBe('Aucune image fournie')
    })

    it('retourne 404 si la propriété n\'existe pas', async () => {
      setAuthenticated(true)
      mockPrismaClient.property.findUnique.mockResolvedValue(null)

      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'POST',
        body: JSON.stringify({ images: [{ url: 'https://x.jpg' }] }),
      })
      const response = await POST(req, paramsOf('prop-123'))
      const data = await response.json()
      expect(response.status).toBe(404)
      expect(data.error).toBe('Annonce non trouvée')
    })

    it('crée les images et marque la première comme principale si aucune existante', async () => {
      setAuthenticated(true)
      mockPrismaClient.property.findUnique.mockResolvedValue({ id: 'prop-123', images: [] })
      mockPrismaClient.propertyImage.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
        id: 'img-new',
        ...args.data,
      }))

      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'POST',
        body: JSON.stringify({
          images: [
            { url: 'https://x.jpg', caption: ' Séjour ', size: 1000 },
            { url: 'https://y.jpg', size: 2000 },
          ],
        }),
      })
      const response = await POST(req, paramsOf('prop-123'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.uploaded).toBe(2)
      // Première image: isMain: true
      expect(mockPrismaClient.propertyImage.create.mock.calls[0][0].data).toMatchObject({
        url: 'https://x.jpg',
        order: 0,
        isMain: true,
        propertyId: 'prop-123',
      })
      // Deuxième image: isMain: false
      expect(mockPrismaClient.propertyImage.create.mock.calls[1][0].data).toMatchObject({
        url: 'https://y.jpg',
        order: 1,
        isMain: false,
      })
      // Le site lit `caption`, l'admin `alt` : les deux portent la description.
      expect(mockPrismaClient.propertyImage.create.mock.calls[0][0].data).toMatchObject({
        caption: 'Séjour',
        alt: 'Séjour',
      })
      expect(mockPrismaClient.propertyImage.create.mock.calls[1][0].data).toMatchObject({
        caption: null,
        alt: '',
      })
    })

    it('limite à 20 images par propriété', async () => {
      setAuthenticated(true)
      mockPrismaClient.property.findUnique.mockResolvedValue({ id: 'prop-123' })
      mockPrismaClient.propertyImage.findMany.mockResolvedValue(
        Array.from({ length: 18 }, (_, i) => ({ id: `img-${i}` }))
      )
      mockPrismaClient.propertyImage.create.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
        id: 'img-new',
        ...args.data,
      }))

      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'POST',
        body: JSON.stringify({
          images: Array.from({ length: 5 }, (_, i) => ({ url: `https://${i}.jpg` })),
        }),
      })
      await POST(req, paramsOf('prop-123'))

      // Max 2 images créables
      expect(mockPrismaClient.propertyImage.create).toHaveBeenCalledTimes(2)
    })
  })

  describe('DELETE', () => {
    it('retourne 401 si non authentifié', async () => {
      setAuthenticated(false)
      const req = new Request(
        'http://localhost:3000/api/properties/prop-123/images?imageId=img-1',
        { method: 'DELETE' }
      )
      const response = await DELETE(req, paramsOf('prop-123'))
      expect(response.status).toBe(401)
    })

    it('retourne 400 si imageId manque', async () => {
      setAuthenticated(true)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'DELETE',
      })
      const response = await DELETE(req, paramsOf('prop-123'))
      const data = await response.json()
      expect(response.status).toBe(400)
      expect(data.error).toBe('ID de l\'image requis')
    })

    it('retourne 404 si l\'image n\'existe pas', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue(null)

      const req = new Request(
        'http://localhost:3000/api/properties/prop-123/images?imageId=missing',
        { method: 'DELETE' }
      )
      const response = await DELETE(req, paramsOf('prop-123'))
      expect(response.status).toBe(404)
    })

    it('retourne 404 si l\'image appartient à une autre propriété', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue({
        id: 'img-1',
        propertyId: 'other-prop',
        url: 'https://x.jpg',
        isMain: false,
      })

      const req = new Request(
        'http://localhost:3000/api/properties/prop-123/images?imageId=img-1',
        { method: 'DELETE' }
      )
      const response = await DELETE(req, paramsOf('prop-123'))
      expect(response.status).toBe(404)
    })

    it('supprime l\'image du storage et de la base', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue({
        id: 'img-1',
        propertyId: 'prop-123',
        url: 'https://s.co/property-files/REF-001/images/file.jpg',
        isMain: false,
      })
      mockDeleteFromStorage.mockResolvedValue({ success: true, error: null })
      mockPrismaClient.propertyImage.delete.mockResolvedValue({})

      const req = new Request(
        'http://localhost:3000/api/properties/prop-123/images?imageId=img-1',
        { method: 'DELETE' }
      )
      const response = await DELETE(req, paramsOf('prop-123'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(mockDeleteFromStorage).toHaveBeenCalledWith(
        'property-files',
        'REF-001/images/file.jpg'
      )
      expect(mockPrismaClient.propertyImage.delete).toHaveBeenCalledWith({
        where: { id: 'img-1' },
      })
    })

    it('fait remonter les suivantes : la première devient la principale', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue({
        id: 'img-1',
        propertyId: 'prop-123',
        url: 'https://s.co/property-files/REF-001/images/main.jpg',
        isMain: true,
      })
      mockDeleteFromStorage.mockResolvedValue({ success: true, error: null })
      mockPrismaClient.propertyImage.delete.mockResolvedValue({})
      mockPrismaClient.propertyImage.findMany.mockResolvedValue([
        { id: 'img-2' },
        { id: 'img-3' },
      ])

      const req = new Request(
        'http://localhost:3000/api/properties/prop-123/images?imageId=img-1',
        { method: 'DELETE' }
      )
      await DELETE(req, paramsOf('prop-123'))

      expect(savedOrder()).toEqual([
        ['img-2', { order: 0, isMain: true }],
        ['img-3', { order: 1, isMain: false }],
      ])
    })
  })

  describe('PATCH', () => {
    it('retourne 401 si non authentifié', async () => {
      setAuthenticated(false)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'PATCH',
        body: JSON.stringify({ imageId: 'img-1', order: 3 }),
      })
      const response = await PATCH(req, paramsOf('prop-123'))
      expect(response.status).toBe(401)
    })

    it('retourne 400 si imageId manque', async () => {
      setAuthenticated(true)
      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'PATCH',
        body: JSON.stringify({ order: 3 }),
      })
      const response = await PATCH(req, paramsOf('prop-123'))
      expect(response.status).toBe(400)
    })

    it('retourne 404 si image introuvable', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue(null)

      const req = new Request('http://localhost:3000/api/properties/prop-123/images', {
        method: 'PATCH',
        body: JSON.stringify({ imageId: 'missing', caption: 'Séjour' }),
      })
      const response = await PATCH(req, paramsOf('prop-123'))
      expect(response.status).toBe(404)
    })

    const patch = (body: object) =>
      PATCH(
        new Request('http://localhost:3000/api/properties/prop-123/images', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
        paramsOf('prop-123')
      )

    it('écrit l’ordre et la photo principale ensemble, et date le bien', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }, { id: 'c' }])

      const response = await patch({ imageIds: ['c', 'a', 'b'] })

      expect(response.status).toBe(200)
      expect(savedOrder()).toEqual([
        ['c', { order: 0, isMain: true }],
        ['a', { order: 1, isMain: false }],
        ['b', { order: 2, isMain: false }],
      ])
      expect(mockPrismaClient.property.update.mock.calls[0][0].data.updatedAt).toBeInstanceOf(Date)
      expect(refreshSite).toHaveBeenCalled()
    })

    it.each([
      ['incomplète', ['a']],
      ['avec un doublon', ['a', 'a']],
      ['avec la photo d’un autre bien', ['a', 'autre']],
      ['vide', []],
    ])('refuse une liste %s', async (_, imageIds) => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }])

      expect((await patch({ imageIds })).status).toBe(409)
      expect(mockPrismaClient.propertyImage.update).not.toHaveBeenCalled()
    })

    it('enregistre la description là où le site la lit, et l’efface', async () => {
      setAuthenticated(true)
      mockPrismaClient.propertyImage.findUnique.mockResolvedValue({ id: 'a', propertyId: 'prop-123' })

      mockPrismaClient.propertyImage.update.mockResolvedValue({ id: 'a' })

      expect((await patch({ imageId: 'a', caption: ' Séjour ' })).status).toBe(200)
      expect((await patch({ imageId: 'a', caption: '' })).status).toBe(200)

      expect(savedOrder()).toEqual([
        ['a', { caption: 'Séjour', alt: 'Séjour' }],
        ['a', { caption: null, alt: '' }],
      ])
    })
  })
})

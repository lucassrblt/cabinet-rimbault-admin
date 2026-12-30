import { describe, it, expect, beforeEach } from 'vitest'

import { mockPrismaClient, resetPrismaMocks } from '../mocks/prisma'
import { setAuthenticated, resetAuthMocks } from '../mocks/auth'
import { mockFullProperty, mockPropertyBase } from '../mocks/fixtures'

import { POST } from '@/app/api/properties/route'
import { PUT } from '@/app/api/properties/[id]/route'
import { PATCH } from '@/app/api/properties/[id]/images/route'

const params = { params: Promise.resolve({ id: 'prop-123' }) }

function request(method: string, body: unknown, path = '') {
  return new Request(`http://localhost:3000/api/properties${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const updated = () => mockPrismaClient.property.update.mock.calls[0][0].data

describe('Champs du site vitrine', () => {
  beforeEach(() => {
    resetPrismaMocks()
    resetAuthMocks()
    setAuthenticated(true)
    mockPrismaClient.property.findUnique.mockResolvedValue({
      ...mockFullProperty,
      isPublished: true,
      isFeatured: false,
      homeOrder: null,
    })
    mockPrismaClient.property.update.mockResolvedValue(mockPropertyBase)
    mockPrismaClient.property.create.mockResolvedValue(mockPropertyBase)
    mockPrismaClient.property.findMany.mockResolvedValue([])
  })

  it('ne touche pas aux dates absentes du corps', async () => {
    const response = await PUT(request('PUT', { title: 'Nouveau titre' }), params)

    expect(response.status).toBe(200)
    for (const field of ['availableFrom', 'publishedAt', 'soldAt']) {
      expect(updated()).not.toHaveProperty(field)
    }
  })

  it('efface une date envoyée vide et enregistre une date envoyée', async () => {
    await PUT(
      request('PUT', { availableFrom: null, soldAt: '2026-02-06T00:00:00.000Z' }),
      params
    )

    expect(updated().availableFrom).toBeNull()
    expect(updated().soldAt).toEqual(new Date('2026-02-06T00:00:00.000Z'))
  })

  it('pose la date de publication à la première mise en ligne seulement', async () => {
    await PUT(request('PUT', { isPublished: true }), params)
    expect(updated()).not.toHaveProperty('publishedAt')

    mockPrismaClient.property.update.mockClear()
    mockPrismaClient.property.findUnique.mockResolvedValue({
      ...mockFullProperty,
      isPublished: false,
      publishedAt: null,
    })
    await PUT(request('PUT', { isPublished: true }), params)
    expect(updated().publishedAt).toBeInstanceOf(Date)
  })

  it('refuse un quatrième bien mis en avant', async () => {
    mockPrismaClient.property.findMany.mockResolvedValue([
      { reference: 'A' },
      { reference: 'B' },
      { reference: 'C' },
    ])

    const response = await PUT(request('PUT', { isFeatured: true }), params)

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('A, B, C')
    expect(mockPrismaClient.property.update).not.toHaveBeenCalled()
  })

  it('laisse modifier un bien déjà mis en avant', async () => {
    mockPrismaClient.property.findUnique.mockResolvedValue({
      ...mockFullProperty,
      isFeatured: true,
    })
    mockPrismaClient.property.findMany.mockResolvedValue([{}, {}, {}])

    const response = await PUT(request('PUT', { isFeatured: true }), params)
    expect(response.status).toBe(200)
  })

  it('refuse une place d’accueil déjà prise', async () => {
    mockPrismaClient.property.findMany.mockResolvedValue([{ reference: '09.367' }])

    const response = await PUT(request('PUT', { homeOrder: 1 }), params)

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('09.367')
  })

  it('refuse plus de trois points forts', async () => {
    const response = await POST(
      request('POST', { reference: 'X', highlights: ['1', '2', '3', '4'] })
    )
    expect(response.status).toBe(400)
  })

  it('remplace les pièces dans l’ordre envoyé, et n’y touche pas sinon', async () => {
    await PUT(request('PUT', { title: 'Sans pièces' }), params)
    expect(mockPrismaClient.propertyRoom.deleteMany).not.toHaveBeenCalled()

    await PUT(
      request('PUT', {
        rooms_details: [
          { type: 'SEJOUR', name: 'Séjour', surface: 24 },
          { type: 'CHAMBRE', name: 'Chambre' },
        ],
      }),
      params
    )
    expect(mockPrismaClient.propertyRoom.deleteMany).toHaveBeenCalled()
    expect(mockPrismaClient.propertyRoom.createMany.mock.calls[0][0].data).toMatchObject([
      { name: 'Séjour', surface: 24, order: 0, propertyId: 'prop-123' },
      { name: 'Chambre', surface: null, order: 1, propertyId: 'prop-123' },
    ])
  })

  it('réordonne les photos et refuse celle d’un autre bien', async () => {
    mockPrismaClient.propertyImage.findMany.mockResolvedValue([{ id: 'b' }, { id: 'a' }])
    const ok = await PATCH(request('PATCH', { imageIds: ['b', 'a'] }), params)
    expect(ok.status).toBe(200)
    expect(mockPrismaClient.propertyImage.update.mock.calls.map(([c]) => c)).toEqual([
      { where: { id: 'b' }, data: { order: 0 } },
      { where: { id: 'a' }, data: { order: 1 } },
    ])

    mockPrismaClient.propertyImage.findMany.mockResolvedValue([{ id: 'a' }])
    const refused = await PATCH(request('PATCH', { imageIds: ['a', 'autre'] }), params)
    expect(refused.status).toBe(404)
  })

  it('enregistre la description d’une photo', async () => {
    mockPrismaClient.propertyImage.findUnique.mockResolvedValue({
      id: 'a',
      propertyId: 'prop-123',
    })
    await PATCH(request('PATCH', { imageId: 'a', alt: ' Séjour ' }), params)
    expect(mockPrismaClient.propertyImage.update.mock.calls[0][0].data).toEqual({
      alt: 'Séjour',
    })
  })
})

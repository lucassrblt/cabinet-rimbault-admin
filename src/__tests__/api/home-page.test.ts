import { describe, it, expect, beforeEach, vi } from 'vitest'

import { mockPrismaClient, resetPrismaMocks } from '../mocks/prisma'
import { setAuthenticated, resetAuthMocks } from '../mocks/auth'

const { refreshSite } = vi.hoisted(() => ({ refreshSite: vi.fn() }))
vi.mock('@/lib/site-refresh', () => ({ refreshSite }))

import { GET, PUT } from '@/app/api/home-page/route'

const listing = (id: string, over: object = {}) => ({
  id,
  reference: `ref-${id}`,
  status: 'DISPONIBLE',
  isPublished: true,
  transactionType: 'VENTE',
  homeOrder: null,
  createdAt: new Date('2026-01-01'),
  soldAt: null,
  finance: { price: 200000 },
  characteristics: { surface: 40, rooms: 2 },
  images: [{ url: 'https://exemple.invalid/a.jpg' }],
  ...over,
})
const sale = (id: string, soldAt: string | null, over: object = {}) =>
  listing(id, { status: 'VENDU', soldAt: soldAt && new Date(soldAt), ...over })

const put = (body: object) =>
  PUT(new Request('http://localhost:3000/api/home-page', { method: 'PUT', body: JSON.stringify(body) }))

/** Les biens en base : la recherche par identifiants les filtre. */
function inDatabase(rows: ReturnType<typeof listing>[]) {
  mockPrismaClient.property.findMany.mockImplementation(async ({ where }) =>
    where.status
      ? rows.filter((r) => r.status === where.status)
      : where.id
      ? rows.filter((r) => where.id.in.includes(r.id))
      : rows
  )
}

describe('/api/home-page', () => {
  beforeEach(() => {
    resetPrismaMocks()
    resetAuthMocks()
    setAuthenticated(true)
  })

  it('refuse un visiteur non connecté', async () => {
    setAuthenticated(false)
    expect((await GET()).status).toBe(401)
    expect((await put({ propertyIds: [] })).status).toBe(401)
    expect(mockPrismaClient.property.findMany).not.toHaveBeenCalled()
  })

  it('montre les ventes, et ce qui manque à celles qui sont absentes', async () => {
    inDatabase([
      sale('a', '2026-10-15'),
      sale('sans-date', null),
      sale('non-choisie', '2026-12-15', { isPublished: false }),
      listing('en-ligne'),
    ])
    const { online, sales } = await (await GET()).json()

    expect(online.map((p: { id: string }) => p.id)).toEqual(['en-ligne'])
    expect(
      sales.map((s: { id: string; shown: boolean; missing: string[] }) => [s.id, s.shown, s.missing.length])
    ).toEqual([
      ['non-choisie', false, 0],
      ['a', true, 0],
      ['sans-date', false, 1],
    ])
  })

  it('échange deux places sans blocage et libère les autres', async () => {
    inDatabase([listing('a', { homeOrder: 1 }), listing('b', { homeOrder: 2 }), listing('c')])
    const response = await put({ propertyIds: ['b', 'a'] })

    expect(response.status).toBe(200)
    expect(mockPrismaClient.property.updateMany).toHaveBeenCalledWith({
      where: { homeOrder: { not: null }, id: { notIn: ['b', 'a'] } },
      data: { homeOrder: null },
    })
    expect(mockPrismaClient.property.update.mock.calls.map(([call]) => call)).toEqual([
      { where: { id: 'b' }, data: { homeOrder: 1 } },
      { where: { id: 'a' }, data: { homeOrder: 2 } },
    ])
    expect(refreshSite).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['six biens', { propertyIds: ['1', '2', '3', '4', '5', '6'] }],
    ['un doublon', { propertyIds: ['a', 'a'] }],
    ['un bien supprimé', { propertyIds: ['inconnu'] }],
    ['un bien hors ligne', { propertyIds: ['hors-ligne'] }],
    ['un bien vendu en avant', { propertyIds: ['vendu'] }],
    ['une vente sans date', { saleId: 'sans-date', shown: true }],
    ['une vente qui n’en est pas une', { saleId: 'a', shown: true }],
    ['une vente sans choix', { saleId: 'vendu' }],
    ['rien', {}],
  ])('refuse %s sans rien écrire', async (_, body) => {
    inDatabase([
      listing('a'),
      listing('hors-ligne', { isPublished: false }),
      sale('vendu', '2026-10-15'),
      sale('sans-date', null),
    ])
    expect((await put(body)).status).toBe(400)
    expect(mockPrismaClient.property.update).not.toHaveBeenCalled()
    expect(mockPrismaClient.property.updateMany).not.toHaveBeenCalled()
    expect(refreshSite).not.toHaveBeenCalled()
  })

  it('retirer une vente ne touche pas aux autres : la suivante remonte', async () => {
    inDatabase([
      sale('a', '2026-10-15'),
      sale('b', '2026-11-15'),
      sale('c', '2026-12-15'),
      sale('d', '2026-09-15'),
    ])
    expect((await put({ saleId: 'b', shown: false })).status).toBe(200)
    expect(mockPrismaClient.property.update.mock.calls.map(([call]) => call)).toEqual([
      { where: { id: 'b' }, data: { isPublished: false } },
    ])
    expect(mockPrismaClient.property.updateMany).not.toHaveBeenCalled()
  })

  it('ne montre une quatrième vente que si une place est libre', async () => {
    const hidden = sale('d', '2026-12-20', { isPublished: false })
    const shown = [sale('a', '2026-10-15'), sale('b', '2026-11-15')]
    inDatabase([...shown, sale('c', '2026-12-15'), hidden])
    expect((await put({ saleId: 'd', shown: true })).status).toBe(400)
    expect(mockPrismaClient.property.update).not.toHaveBeenCalled()

    inDatabase([...shown, hidden])
    expect((await put({ saleId: 'd', shown: true })).status).toBe(200)
    expect(mockPrismaClient.property.update).toHaveBeenCalledWith({
      where: { id: 'd' },
      data: { isPublished: true },
    })
  })
})

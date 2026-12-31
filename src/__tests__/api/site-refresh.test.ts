import { describe, it, expect, beforeEach, vi } from 'vitest'

import { mockPrismaClient, resetPrismaMocks } from '../mocks/prisma'
import { setAuthenticated, resetAuthMocks } from '../mocks/auth'
import { mockFullProperty, mockPropertyBase } from '../mocks/fixtures'

vi.mock('@/lib/supabase', () => ({
  BUCKETS: { PROPERTY_FILES: 'property-files' },
  deleteFolderFromStorage: async () => ({ success: true, deletedCount: 0, errors: [] }),
}))

import { DELETE, PUT } from '@/app/api/properties/[id]/route'

const TOKEN = 'jeton-d-essai'
const params = { params: Promise.resolve({ id: 'prop-123' }) }
const before = {
  ...mockFullProperty,
  reference: '99.001',
  propertyType: 'APPARTEMENT',
  status: 'DISPONIBLE',
  isPublished: true,
  characteristics: { rooms: 3, roomsLabel: null, surface: 60 },
}
const save = (body: object = { title: 'Titre' }) =>
  PUT(
    new Request('http://localhost:3000/api/properties/prop-123', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
    params
  )
const site = vi.fn()
const answer = (status: number, body: unknown = { ok: status === 200 }) =>
  new Response(JSON.stringify(body), { status })

describe('Le site est prévenu à chaque enregistrement', () => {
  beforeEach(() => {
    resetPrismaMocks()
    resetAuthMocks()
    setAuthenticated(true)
    vi.stubEnv('SITE_REFRESH_TOKEN', TOKEN)
    vi.stubEnv('SITE_URL', 'https://site.invalid')
    vi.stubGlobal('fetch', site)
    site.mockReset().mockImplementation(async () => answer(200))
    mockPrismaClient.property.findUnique.mockResolvedValue(before)
    mockPrismaClient.property.update.mockResolvedValue(mockPropertyBase)
    mockPrismaClient.property.delete.mockResolvedValue(before)
  })

  it('envoie le jeton et l’ancienne adresse du bien, rien d’autre', async () => {
    expect((await save()).status).toBe(200)
    expect(site).toHaveBeenCalledTimes(1)
    const [url, options] = site.mock.calls[0]
    expect(url).toBe('https://site.invalid/api/actualiser')
    expect(options.headers.Authorization).toBe(`Bearer ${TOKEN}`)
    expect(JSON.parse(options.body)).toEqual({
      biens: [
        {
          reference: '99.001',
          propertyType: 'APPARTEMENT',
          characteristics: { rooms: 3, roomsLabel: null },
        },
      ],
    })
  })

  it.each([
    ['retiré du site', true, false, 1],
    ['mis en ligne', false, true, 1],
    ['hors ligne', false, false, 0],
  ])('bien %s', async (_, was, is, calls) => {
    mockPrismaClient.property.findUnique.mockResolvedValue({ ...before, isPublished: was })
    mockPrismaClient.property.update.mockResolvedValue({ ...before, isPublished: is })
    await save()
    expect(site).toHaveBeenCalledTimes(calls)
  })

  it('un bien supprimé ferme sa page', async () => {
    const response = await DELETE(
      new Request('http://localhost:3000/api/properties/prop-123', { method: 'DELETE' }),
      params
    )
    expect(response.status).toBe(200)
    expect(JSON.parse(site.mock.calls[0][1].body).biens[0].reference).toBe('99.001')
  })

  it.each([
    ['en panne : un second essai', async () => answer(502), 2],
    ['injoignable : un second essai', async () => Promise.reject(new Error(TOKEN)), 2],
    ['derrière une autre page', async () => answer(200, '<html>'), 2],
    ['qui refuse le jeton : aucun autre essai', async () => answer(401), 1],
  ])('site %s, et l’annonce est enregistrée', async (_, behaviour, calls) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    site.mockImplementation(behaviour)
    expect((await save()).status).toBe(200)
    await vi.waitFor(() => expect(site).toHaveBeenCalledTimes(calls))
    await new Promise((done) => setTimeout(done, 20))
    expect(site).toHaveBeenCalledTimes(calls)
    expect(JSON.stringify(log.mock.calls)).not.toContain(TOKEN)
  })

  it('sans jeton réglé, l’annonce est enregistrée et rien ne part', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('SITE_REFRESH_TOKEN', '')
    expect((await save()).status).toBe(200)
    expect(site).not.toHaveBeenCalled()
  })
})

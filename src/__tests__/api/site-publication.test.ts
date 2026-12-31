import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

import { mockPrismaClient, resetPrismaMocks } from '../mocks/prisma'
import { setAuthenticated, resetAuthMocks } from '../mocks/auth'

import { GET, POST } from '@/app/api/site-publication/route'
import { BUILD_TIMEOUT_MS, siteState } from '@/lib/site-publication'

const HOOK = 'https://hebergeur.invalid/build_hooks/adresse-secrete'
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 31, 12, minutes))

describe('état du site', () => {
  const state = (changedAt: Date | null, requestedAt: Date | null, builtAt: Date | null, now = at(30)) =>
    siteState({ changedAt, requestedAt, builtAt }, now)

  it('suit une modification jusqu’à sa mise en ligne', () => {
    expect(state(null, null, null)).toBe('unknown')
    expect(state(at(20), null, at(10))).toBe('pending')
    expect(state(at(20), at(29), at(10))).toBe('building')
    expect(state(at(20), at(25), at(26))).toBe('upToDate')
    // Modifié pendant la fabrication : il reste à publier.
    expect(state(at(27), at(25), at(26))).toBe('pending')
  })

  it('signale une fabrication qui n’arrive jamais', () => {
    const late = new Date(at(5).getTime() + BUILD_TIMEOUT_MS + 1)
    expect(state(at(4), at(5), at(1), late)).toBe('late')
    // Site illisible : on ne dit jamais « à jour » sans preuve.
    expect(state(at(4), at(5), null, late)).toBe('unknown')
    expect(state(at(6), at(5), null, late)).toBe('pending')
  })
})

describe('/api/site-publication', () => {
  const fetchMock = vi.fn()
  let builtAt: Date | null

  beforeEach(() => {
    resetPrismaMocks()
    resetAuthMocks()
    setAuthenticated(true)
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('SITE_BUILD_HOOK_URL', HOOK)
    vi.stubEnv('SITE_URL', 'https://site.invalid')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    builtAt = at(0)
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url: string) =>
      url === HOOK
        ? new Response('', { status: 200 })
        : builtAt
          ? Response.json({ donnees: builtAt.toISOString() })
          : new Response('<html>mur</html>')
    )
    mockPrismaClient.sitePublication.findUnique.mockResolvedValue({ changedAt: new Date(), requestedAt: null })
    mockPrismaClient.sitePublication.updateMany.mockResolvedValue({ count: 1 })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const hookCalls = () => fetchMock.mock.calls.filter(([url]) => url === HOOK)

  it('refuse un visiteur non connecté', async () => {
    setAuthenticated(false)
    expect((await GET()).status).toBe(401)
    expect((await POST()).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lance une seule fabrication et ne montre jamais l’adresse secrète', async () => {
    const response = await POST()
    const text = await response.text()

    expect(response.status).toBe(200)
    expect(JSON.parse(text).state).toBe('building')
    expect(hookCalls()).toEqual([[HOOK, expect.objectContaining({ method: 'POST' })]])
    expect(text + (await (await GET()).text())).not.toContain('secrete')
  })

  it('refuse une seconde demande pendant la première', async () => {
    mockPrismaClient.sitePublication.findUnique.mockResolvedValue({ changedAt: null, requestedAt: new Date() })
    expect((await POST()).status).toBe(409)
    expect(hookCalls()).toHaveLength(0)
  })

  it('de deux clics simultanés, un seul passe', async () => {
    mockPrismaClient.sitePublication.updateMany.mockResolvedValue({ count: 0 })
    expect((await POST()).status).toBe(409)
    expect(hookCalls()).toHaveLength(0)
  })

  it.each([
    ['refuse', async () => new Response('', { status: 404 })],
    ['ne répond pas', async () => { throw new Error(`échec ${HOOK}`) }],
  ])('si l’hébergeur %s, la demande est annulée et peut être refaite', async (_, answer) => {
    fetchMock.mockImplementation(async (url: string) =>
      url === HOOK ? answer() : Response.json({ donnees: at(0).toISOString() })
    )
    const response = await POST()

    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('secrete')
    expect(mockPrismaClient.sitePublication.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { requestedAt: null } })
    )
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('secrete')
  })

  it('garde la demande si l’hébergeur tarde : elle est peut-être partie', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === HOOK) throw new DOMException('trop long', 'TimeoutError')
      return Response.json({ donnees: at(0).toISOString() })
    })
    const response = await POST()
    expect(response.status).toBe(200)
    expect((await response.json()).state).toBe('building')
    expect(mockPrismaClient.sitePublication.updateMany).toHaveBeenCalledTimes(1)
  })

  it('sans adresse réglée, le dit sans rien lancer', async () => {
    vi.stubEnv('SITE_BUILD_HOOK_URL', '')
    expect(await (await GET()).json()).toMatchObject({ configured: false, state: 'pending' })
    expect((await POST()).status).toBe(503)
  })

  it('accepte un site encore sans date de mise à jour', async () => {
    builtAt = null
    expect(await (await GET()).json()).toMatchObject({ builtAt: null, state: 'pending' })
  })
})

import { describe, it, expect } from 'vitest'

import {
  isOnSite,
  onlineProperties,
  salesOnHome,
  whyNotOnline,
  type SiteProperty,
} from '@/lib/site-rules'

const online: SiteProperty & { id: string } = {
  id: 'a',
  status: 'DISPONIBLE',
  isPublished: true,
  transactionType: 'VENTE',
  createdAt: '2026-01-01T00:00:00Z',
  finance: { price: 200000 },
  characteristics: { surface: 40 },
  images: [{ url: 'https://exemple.invalid/a.jpg' }],
}
const ids = (list: { id: string }[]) => list.map(({ id }) => id)

describe('règles du site', () => {
  it('dit pourquoi un bien n’est pas en ligne', () => {
    expect(whyNotOnline(online)).toEqual([])
    expect(whyNotOnline({ ...online, status: 'SOUS_OFFRE' })).toEqual([])
    expect(whyNotOnline({ ...online, status: 'VENDU' })).toHaveLength(1)
    expect(whyNotOnline({ ...online, isPublished: false })).toHaveLength(1)
    expect(whyNotOnline({ ...online, transactionType: 'VIAGER' })).toHaveLength(1)
    expect(whyNotOnline({ ...online, finance: null, characteristics: null, images: [] })).toHaveLength(3)
    const rental = { ...online, transactionType: 'LOCATION' }
    expect(whyNotOnline(rental)).toHaveLength(2)
    expect(whyNotOnline({ ...rental, finance: { price: 900, charges: 0, depot: 0 } })).toEqual([])
    expect(
      whyNotOnline({ ...rental, finance: { price: 900, charges: 0, depot: 0, chargesType: 'FORFAIT' } })
    ).toHaveLength(1)
  })

  it('range les biens choisis, puis les plus récents', () => {
    const list = [
      { ...online, id: 'ancien', publishedAt: '2026-02-01' },
      { ...online, id: 'recent', publishedAt: '2026-05-01' },
      { ...online, id: 'deuxieme', homeOrder: 2 },
      { ...online, id: 'premier', homeOrder: 1 },
      { ...online, id: 'hors-ligne', isPublished: false, homeOrder: 3 },
    ]
    expect(ids(onlineProperties(list))).toEqual(['premier', 'deuxieme', 'recent', 'ancien'])
  })

  it('montre les trois ventes les plus récentes, si elles sont complètes', () => {
    const sale = { ...online, status: 'VENDU' }
    const list = [
      { ...sale, id: 'mars', soldAt: '2026-03-15' },
      { ...sale, id: 'juin', soldAt: '2026-06-15' },
      { ...sale, id: 'mai', soldAt: '2026-05-15' },
      { ...sale, id: 'avril', soldAt: '2026-04-15' },
      { ...sale, id: 'sans-date' },
      { ...sale, id: 'sans-surface', soldAt: '2026-12-15', characteristics: null },
      { ...sale, id: 'non-choisie', soldAt: '2026-12-15', isPublished: false },
      { ...online, id: 'pas-vendu', soldAt: '2026-12-15' },
    ]
    expect(ids(salesOnHome(list))).toEqual(['juin', 'mai', 'avril'])
  })

  it('ne compte pas un bien hors ligne comme une page à refaire', () => {
    expect(isOnSite(online)).toBe(true)
    expect(isOnSite({ status: 'VENDU', isPublished: true })).toBe(true)
    expect(isOnSite({ status: 'ARCHIVE', isPublished: true })).toBe(false)
    expect(isOnSite({ status: 'DISPONIBLE', isPublished: false })).toBe(false)
    expect(isOnSite(null)).toBe(false)
  })
})

import { describe, it, expect } from 'vitest'

import { propertyFormSchema } from '@/components/admin/property-form/schema'
import { propertyFormResolver } from '@/components/admin/property-form/resolver'
import { apiDataToFormData, formDataToApiData } from '@/components/admin/property-form/utils'
import type { PropertyApiData, PropertyFormData } from '@/components/admin/property-form/types'

/**
 * Les dépenses annuelles d'énergie doivent figurer sur toute annonce depuis le
 * 1er janvier 2022 (CCH, art. R126-23). Le formulaire les exige donc au même
 * titre que la consommation et les émissions.
 */
const validProperty = {
  title: 'Appartement lumineux',
  description: 'Un bien agréable en centre-ville avec beaucoup de lumière.',
  reference: 'AP-001',
  propertyType: 'APPARTEMENT',
  transactionType: 'VENTE',
  status: 'DISPONIBLE',
  price: 189000,
  city: 'Lyon',
  postalCode: '69001',
  address: '12 rue de la République',
  surface: 65,
  rooms: 3,
  bedrooms: 2,
  bathrooms: 1,
  energyClass: 'C',
  energyValue: 166,
  gesClass: 'D',
  gesValue: 25,
  annualEnergyCostMin: 770,
  annualEnergyCostMax: 1090,
  dateReferenceEnergie: '2021-01-01',
}

function failedPaths(input: unknown): string[] {
  const result = propertyFormSchema.safeParse(input)
  if (result.success) return []
  return result.error.issues.map((issue) => issue.path.join('.'))
}

describe('propertyFormSchema — dépenses annuelles d’énergie', () => {
  it('accepte un bien dont la fourchette et la date sont renseignées', () => {
    expect(propertyFormSchema.safeParse(validProperty).success).toBe(true)
  })

  it('refuse un bien sans montant minimum ni maximum', () => {
    const paths = failedPaths({
      ...validProperty,
      annualEnergyCostMin: undefined,
      annualEnergyCostMax: undefined,
    })

    expect(paths).toContain('annualEnergyCostMin')
    expect(paths).toContain('annualEnergyCostMax')
  })

  it("refuse un bien sans date d'indexation des prix de l'énergie", () => {
    expect(failedPaths({ ...validProperty, dateReferenceEnergie: '' })).toContain(
      'dateReferenceEnergie'
    )
  })

  it('refuse une date qui ne respecte pas le format attendu', () => {
    expect(
      failedPaths({ ...validProperty, dateReferenceEnergie: '01/01/2021' })
    ).toContain('dateReferenceEnergie')
  })

  it('refuse une fourchette dont le minimum dépasse le maximum', () => {
    const paths = failedPaths({
      ...validProperty,
      annualEnergyCostMin: 2000,
      annualEnergyCostMax: 1090,
    })

    expect(paths).toContain('annualEnergyCostMin')
  })

  it('refuse un montant négatif', () => {
    expect(failedPaths({ ...validProperty, annualEnergyCostMin: -10 })).toContain(
      'annualEnergyCostMin'
    )
  })
})

describe('propertyFormSchema — règles du site', () => {
  const energy = {
    energyClass: undefined,
    energyValue: null,
    gesClass: undefined,
    gesValue: null,
    annualEnergyCostMin: null,
    annualEnergyCostMax: null,
    dateReferenceEnergie: '',
  }

  it('enregistre une boutique sans aucune donnée d’énergie', () => {
    expect(
      failedPaths({ ...validProperty, ...energy, propertyType: 'LOCAL_COMMERCIAL' })
    ).toEqual([])
  })

  it('accepte une classe vierge sans montants', () => {
    expect(
      failedPaths({ ...validProperty, ...energy, energyClass: 'VIERGE', gesClass: 'VIERGE' })
    ).toEqual([])
  })

  it('garde les données d’énergie obligatoires pour un logement', () => {
    expect(failedPaths({ ...validProperty, ...energy })).toEqual([
      'energyClass',
      'energyValue',
      'gesClass',
      'gesValue',
      'annualEnergyCostMin',
      'annualEnergyCostMax',
      'dateReferenceEnergie',
    ])
  })

  it('exige le quartier à Asnières seulement', () => {
    const asnieres = { ...validProperty, postalCode: '92600', city: 'Asnières-sur-Seine' }
    expect(failedPaths(asnieres)).toEqual(['neighborhood'])
    expect(failedPaths({ ...asnieres, neighborhood: 'Voltaire' })).toEqual([])
    expect(failedPaths(validProperty)).toEqual([])
  })

  it('exige le montant et le pourcentage des honoraires si l’acquéreur paie', () => {
    expect(failedPaths({ ...validProperty, honorairesType: 'acquereur' })).toEqual([
      'honorairesPct',
      'honoraires',
    ])
    expect(failedPaths({ ...validProperty, honorairesType: 'vendeur' })).toEqual([])
  })

  it('exige le type de charges d’une location', () => {
    const rental = { ...validProperty, transactionType: 'LOCATION' }
    expect(failedPaths(rental)).toEqual(['chargesType'])
    expect(failedPaths({ ...rental, chargesType: 'PROVISION' })).toEqual([])
  })

  it('signale les honoraires même si la surface n’est pas encore saisie', async () => {
    const { errors } = await propertyFormResolver(
      { ...validProperty, surface: undefined, honorairesType: 'acquereur' } as never,
      undefined,
      { fields: {}, shouldUseNativeValidation: false }
    )
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(['surface', 'honorairesPct', 'honoraires'])
    )
  })
})

describe('aller-retour entre l’API et le formulaire', () => {
  it('rend les champs du site tels qu’ils ont été lus', () => {
    const api = {
      ...validProperty,
      id: 'p1',
      isPublished: true,
      isFeatured: false,
      isExclusive: false,
      siteName: "L'appartement au bow-window",
      highlights: ['Bow-window', 'Au calme'],
      homeOrder: 2,
      soldAt: '2026-02-06T00:00:00.000Z',
      availableFrom: null,
      finance: { price: 189000, leaseEndDate: '2029-03-31T00:00:00.000Z', tenantFees: 0 },
      location: { address: '12 rue X', city: 'Lyon', postalCode: '69001' },
      characteristics: { surface: 65, rooms: 3, bedrooms: 2, bathrooms: 1, roomsLabel: '2/3 pièces' },
      energy: { ...validProperty, dpeDate: '2025-05-04T00:00:00.000Z' },
      rooms_details: [
        { id: 'r1', name: '', type: 'CHAMBRE', surface: 12.5, floor: 3, order: 0 },
      ],
    } as unknown as PropertyApiData

    const form = propertyFormSchema.parse(apiDataToFormData(api)) as PropertyFormData
    const back = formDataToApiData(form)

    expect(back).toMatchObject({
      siteName: "L'appartement au bow-window",
      highlights: ['Bow-window', 'Au calme'],
      homeOrder: 2,
      soldAt: '2026-02-06T00:00:00.000Z',
      availableFrom: null,
      finance: { leaseEndDate: '2029-03-31T00:00:00.000Z', tenantFees: 0 },
      characteristics: { roomsLabel: '2/3 pièces' },
      energy: { dpeDate: '2025-05-04T00:00:00.000Z' },
      // Sans nom, la pièce prend celui de son type ; son étage n'est pas perdu.
      rooms_details: [{ name: 'Chambre', type: 'CHAMBRE', surface: 12.5, floor: 3 }],
    })
  })
})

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
  isPublished: true,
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
    expect(failedPaths(rental)).toEqual(['chargesType', 'charges', 'depot'])
    // Zéro est une réponse, le vide n'en est pas une.
    expect(
      failedPaths({ ...rental, chargesType: 'PROVISION', charges: 0, depot: 0 })
    ).toEqual([])
  })

  it('accepte des émissions à zéro, mais pas une consommation à zéro en ligne', () => {
    const home = { ...validProperty, energyClass: 'A', gesClass: 'A' }
    expect(failedPaths({ ...home, energyValue: 50, gesValue: 0 })).toEqual([])
    expect(failedPaths({ ...home, energyValue: 0, gesValue: 0 })).toEqual(['energyValue'])
  })

  it.each([
    ['hors ligne', { isPublished: false }],
    ['vendu', { status: 'VENDU' }],
    ['loué', { status: 'LOUE' }],
    ['archivé', { status: 'ARCHIVE' }],
  ])('laisse corriger un bien %s même incomplet', (_, state) => {
    const incomplete = {
      ...validProperty,
      ...energy,
      postalCode: '92600',
      honorairesType: 'acquereur',
      ...state,
    }
    expect(failedPaths(incomplete)).toEqual([])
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
      isFeatured: true,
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
      soldAt: '2026-02-06T00:00:00.000Z',
      availableFrom: null,
      finance: { leaseEndDate: '2029-03-31T00:00:00.000Z', tenantFees: 0 },
      characteristics: { roomsLabel: '2/3 pièces' },
      energy: { dpeDate: '2025-05-04T00:00:00.000Z' },
      // Sans nom, la pièce prend celui de son type ; son étage n'est pas perdu.
      rooms_details: [{ name: 'Chambre', type: 'CHAMBRE', surface: 12.5, floor: 3 }],
    })
    // Réglés ailleurs : enregistrer une annonce ne doit pas y toucher.
    expect(back).not.toHaveProperty('homeOrder')
    expect(back).not.toHaveProperty('isFeatured')
  })

  const save = (api: object) =>
    formDataToApiData(
      propertyFormSchema.parse(
        apiDataToFormData(api as unknown as PropertyApiData)
      ) as PropertyFormData
    )

  /** Un bien où chaque champ du formulaire est rempli. */
  const complete = {
    title: 'Appartement lumineux',
    description: 'Un bien agréable en centre-ville avec beaucoup de lumière.',
    reference: '00.001',
    propertyType: 'LOCAL_COMMERCIAL',
    transactionType: 'VENTE',
    status: 'VENDU',
    isPublished: true,
    isExclusive: true,
    availableFrom: '2027-03-01T00:00:00.000Z',
    soldAt: '2026-10-15T00:00:00.000Z',
    siteName: 'Titre', shortDescription: 'Courte', sitePresentation: 'Longue',
    locationHint: 'Repère', surroundings: 'Autour', highlights: ['a', 'b', 'c'],
    optionLabel: 'Parking', optionPrice: 15000, recentWorks: 'Toiture',
    finance: {
      price: 200000, charges: 0, chargesIncluses: true, honoraires: 10000,
      honorairesType: 'acquereur', honorairesPct: 5.26, taxeFonciere: 900,
      chargesType: 'PROVISION', depot: 0, tenantFees: 0, inventoryFees: 12.5,
      occupancyStatus: 'LIBRE', currentRent: 1200,
      leaseEndDate: '2029-03-31T00:00:00.000Z',
    },
    location: { address: '1 rue Inventée', city: 'Asnières-sur-Seine', postalCode: '92600', neighborhood: 'Voltaire' },
    characteristics: {
      surface: 60.5, surfaceTerrain: 10, rooms: 3, bedrooms: 0, bathrooms: 0,
      showerRooms: 0, toilets: 0, floor: 0, floorIsRezDeChaussee: false,
      totalFloors: 0, yearBuilt: 1998, renovatedYear: 2020, roomsLabel: '2/3 pièces',
      surfaceCarrez: 60.1, surfaceJardin: 5, surfaceSejour: 20.5, surfaceCuisine: 8,
      levelsCount: 1, toiletsSeparate: true, kitchenType: 'OUVERTE',
      orientation: 'SUD', viewType: 'DEGAGEE',
    },
    amenities: {
      hasBalcony: true, hasTerrace: true, hasRoofTerrace: true, hasLoggia: true,
      hasGarden: true, hasParking: true, parkingSpaces: 2, hasGarage: true,
      hasBox: true, hasCellar: true, hasElevator: true, hasPool: true,
      parkingType: 'En sous-sol', cellarLocation: 'En sous-sol', hasBikeStorage: true,
      hasDressing: true, hasGuardian: true, isFurnished: true,
      floorPlanUrl: 'https://exemple.invalid/plan.pdf',
    },
    energy: {
      energyClass: 'D', energyValue: 200, finalEnergyValue: 90, gesClass: 'B',
      gesValue: 8, annualEnergyCostMin: 700, annualEnergyCostMax: 900,
      dateReferenceEnergie: '2023-01-01T00:00:00.000Z', dpeDate: '2025-05-04T00:00:00.000Z',
      hotWaterType: 'COLLECTIF', heatingType: 'COLLECTIF', heatingEnergy: 'GAZ',
    },
    copro: { isInCopro: true, coprLots: 10, coprCharges: 1200, coprProcedure: true, coprProcedureDetails: 'Impayés' },
    rooms_details: [
      { type: 'SEJOUR', name: 'Séjour', surface: 20.5, description: 'Parquet', floor: 0, orientation: 'SUD' },
    ],
  }

  it('enregistrer sans rien changer ne modifie aucun champ, zéros compris', () => {
    expect(save(complete)).toEqual(complete)
  })

  it('un champ vidé part vide', () => {
    const form = apiDataToFormData(complete as unknown as PropertyApiData)
    const optional = [
      'siteName', 'shortDescription', 'sitePresentation', 'locationHint',
      'surroundings', 'highlight1', 'highlight2', 'highlight3', 'optionLabel',
      'optionPrice', 'recentWorks', 'soldAt', 'availableFrom', 'charges',
      'honoraires', 'honorairesType', 'honorairesPct', 'taxeFonciere', 'depot',
      'tenantFees', 'inventoryFees', 'occupancyStatus', 'currentRent',
      'leaseEndDate', 'neighborhood', 'surfaceCarrez', 'surfaceSejour',
      'surfaceCuisine', 'roomsLabel', 'floor', 'totalFloors', 'yearBuilt',
      'levelsCount', 'showerRooms', 'toilets', 'kitchenType', 'orientation',
      'parkingType', 'cellarLocation', 'heatingType', 'heatingEnergy',
      'energyClass', 'energyValue', 'gesClass', 'gesValue',
      'annualEnergyCostMin', 'annualEnergyCostMax', 'dateReferenceEnergie',
      'coprLots', 'coprCharges', 'coprProcedureDetails',
    ]
    const emptied = Object.fromEntries(optional.map((name) => [name, null]))
    const { finance, location, characteristics, amenities, energy, copro, ...rest } =
      formDataToApiData(
        propertyFormSchema.parse({ ...form, ...emptied }) as PropertyFormData
      )
    const sent: Record<string, unknown> = {
      ...rest, ...finance, ...location, ...characteristics, ...amenities, ...energy, ...copro,
    }

    expect(sent.highlights).toEqual([])
    for (const name of optional.filter((n) => !n.startsWith('highlight'))) {
      expect(sent[name], name).toBeNull()
    }
  })

  it('convertit un ancien loyer hors charges sans le faire baisser', () => {
    const rental = {
      ...complete,
      transactionType: 'LOCATION',
      finance: { price: 1000, charges: 90, chargesIncluses: false },
    }
    const once = save(rental)
    expect(once.finance).toMatchObject({ price: 1090, charges: 90, chargesIncluses: true })
    expect(save(once).finance.price).toBe(1090)
  })
})

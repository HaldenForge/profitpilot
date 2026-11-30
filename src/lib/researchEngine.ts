/**
 * Shared, source-neutral contracts for the ProfitPilot research engine.
 *
 * Provider adapters must normalize external data into these types while
 * retaining source provenance. Null means unknown/unavailable, never zero.
 */

export type ResearchDataStatus =
  | 'verified'
  | 'public_source'
  | 'estimated'
  | 'user_entered'
  | 'sample'
  | 'unavailable'

export type ResearchQueryType =
  | 'product_idea'
  | 'product_identifier'
  | 'listing_url'
  | 'keyword'

export type ResearchSection =
  | 'product'
  | 'demand'
  | 'competition'
  | 'keywords'
  | 'profitability'
  | 'suppliers'
  | 'listing_optimisation'

export type ResearchSource = {
  provider: string
  sourceName: string
  sourceUrl: string | null
  sourceRecordId: string | null
  retrievedAt: string
  country: string
  marketplace: string
  attribution: string | null
}

export type ResearchMetric<T extends string | number | boolean> = {
  value: T | null
  status: ResearchDataStatus
  source: ResearchSource | null
  unit: string | null
  currency: string | null
  notes: string | null
}

export type ResearchRequest = {
  queryType: ResearchQueryType
  query: string
  marketplace: string
  country: string
  sections: ResearchSection[]
  limit: number
}

export type ResearchProduct = {
  externalId: string | null
  title: string
  brand: string | null
  category: string | null
  productUrl: string | null
  imageUrl: string | null
  price: ResearchMetric<number>
  monthlySales: ResearchMetric<number>
  monthlySearches: ResearchMetric<number>
  competitionScore: ResearchMetric<number>
  rankingPosition: ResearchMetric<number>
  sellerCount: ResearchMetric<number>
  source: ResearchSource
}

export type ResearchKeyword = {
  keyword: string
  searchVolume: ResearchMetric<number>
  competitionScore: ResearchMetric<number>
  costPerClick: ResearchMetric<number>
  trendDirection: ResearchMetric<'rising' | 'stable' | 'falling'>
  rankingPosition: ResearchMetric<number>
  source: ResearchSource
}

export type ResearchFinding = {
  id: string
  section: ResearchSection
  title: string
  explanation: string
  recommendation: string
  status: ResearchDataStatus
  supportingSources: ResearchSource[]
}

export type ResearchProviderCapability = {
  provider: string
  marketplaces: string[]
  countries: string[]
  sections: ResearchSection[]
  requiresApiKey: boolean
  commerciallyApproved: boolean
  termsReviewedAt: string | null
  termsUrl: string | null
}

export type ResearchProviderResult = {
  provider: string
  products: ResearchProduct[]
  keywords: ResearchKeyword[]
  findings: ResearchFinding[]
  warnings: string[]
}

export type ResearchReport = {
  id: string
  request: ResearchRequest
  generatedAt: string
  products: ResearchProduct[]
  keywords: ResearchKeyword[]
  findings: ResearchFinding[]
  unavailableSections: ResearchSection[]
  warnings: string[]
}

/**
 * A metric is present only when it has a non-null value and is not marked
 * unavailable. Sample data is deliberately excluded from real analysis.
 */
export function hasResearchEvidence<T extends string | number | boolean>(
  metric: ResearchMetric<T>
): boolean {
  return metric.value !== null &&
    metric.status !== 'unavailable' &&
    metric.status !== 'sample'
}

/**
 * Create an explicit unavailable metric instead of substituting zero or
 * fabricating a value when a provider cannot supply a field.
 */
export function unavailableResearchMetric<
  T extends string | number | boolean,
>(unit: string | null = null): ResearchMetric<T> {
  return {
    value: null,
    status: 'unavailable',
    source: null,
    unit,
    currency: null,
    notes: 'No approved source supplied this metric.',
  }
}

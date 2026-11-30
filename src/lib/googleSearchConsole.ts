/**
 * Google Search Console data contracts and transparent insight rules.
 *
 * This module analyses only the signed-in customer's own Search Console
 * performance. It does not estimate marketplace demand, competitor sales,
 * or third-party website performance.
 */

export type SearchConsoleDimension =
  | 'query'
  | 'page'
  | 'country'
  | 'device'
  | 'date'

export type SearchConsoleRow = {
  keys?: string[]
  clicks: number
  impressions: number
  ctr: number
  position: number
}

export type SearchConsoleMetric = {
  value: number
  status: 'verified'
  source: 'google_search_console'
  retrievedAt: string
  property: string
  dateStart: string
  dateEnd: string
}

export type SearchConsoleInsightKind =
  | 'high_impressions_low_ctr'
  | 'striking_distance'
  | 'top_performer'

export type SearchConsoleInsight = {
  kind: SearchConsoleInsightKind
  dimension: SearchConsoleDimension
  dimensionValue: string
  title: string
  explanation: string
  recommendation: string
  evidence: {
    clicks: number
    impressions: number
    ctrPercent: number
    averagePosition: number
  }
  status: 'verified'
  source: 'google_search_console'
}

/**
 * Search Console returns CTR as a ratio (for example, 0.035 means 3.5%).
 * Position is an average position, not a guaranteed fixed ranking.
 */
export function normalizeSearchConsoleRow(
  row: SearchConsoleRow,
  dimension: SearchConsoleDimension,
  retrievedAt: string,
  property: string,
  dateStart: string,
  dateEnd: string,
): {
  dimension: SearchConsoleDimension
  dimensionValue: string
  clicks: SearchConsoleMetric
  impressions: SearchConsoleMetric
  ctrPercent: SearchConsoleMetric
  averagePosition: SearchConsoleMetric
} {
  const dimensionValue = row.keys?.[0] ?? '(not grouped)'

  const metric = (value: number): SearchConsoleMetric => ({
    value,
    status: 'verified',
    source: 'google_search_console',
    retrievedAt,
    property,
    dateStart,
    dateEnd,
  })

  return {
    dimension,
    dimensionValue,
    clicks: metric(row.clicks),
    impressions: metric(row.impressions),
    ctrPercent: metric(row.ctr * 100),
    averagePosition: metric(row.position),
  }
}

export type SearchConsoleInsightOptions = {
  minImpressions?: number
  lowCtrPercent?: number
  strikingDistanceMinPosition?: number
  strikingDistanceMaxPosition?: number
}

/**
 * Conservative, explainable rules. Thresholds are configurable and each
 * recommendation includes the measured evidence used to produce it.
 */
export function buildSearchConsoleInsights(
  rows: SearchConsoleRow[],
  dimension: SearchConsoleDimension,
  options: SearchConsoleInsightOptions = {},
): SearchConsoleInsight[] {
  const minImpressions = options.minImpressions ?? 100
  const lowCtrPercent = options.lowCtrPercent ?? 2
  const strikingMin = options.strikingDistanceMinPosition ?? 5
  const strikingMax = options.strikingDistanceMaxPosition ?? 20

  return rows.flatMap((row): SearchConsoleInsight[] => {
    const dimensionValue = row.keys?.[0] ?? '(not grouped)'
    const ctrPercent = row.ctr * 100
    const evidence = {
      clicks: row.clicks,
      impressions: row.impressions,
      ctrPercent,
      averagePosition: row.position,
    }

    if (
      row.impressions >= minImpressions &&
      ctrPercent < lowCtrPercent
    ) {
      return [{
        kind: 'high_impressions_low_ctr',
        dimension,
        dimensionValue,
        title: 'Visibility is not turning into many clicks',
        explanation:
          `This result received ${row.impressions} impressions and ${ctrPercent.toFixed(2)}% CTR in the selected period.`,
        recommendation:
          'Review the page title and description for clarity and relevance. Compare the wording with the search intent before making changes.',
        evidence,
        status: 'verified',
        source: 'google_search_console',
      }]
    }

    if (
      row.impressions >= minImpressions &&
      row.position >= strikingMin &&
      row.position <= strikingMax
    ) {
      return [{
        kind: 'striking_distance',
        dimension,
        dimensionValue,
        title: 'A result may have room to improve its position',
        explanation:
          `This result averaged position ${row.position.toFixed(1)} with ${row.impressions} impressions in the selected period.`,
        recommendation:
          'Review whether the page fully answers the query, improve useful on-page content, and check internal links. Re-measure after changes.',
        evidence,
        status: 'verified',
        source: 'google_search_console',
      }]
    }

    if (row.clicks > 0 && row.position > 0 && row.position <= 3) {
      return [{
        kind: 'top_performer',
        dimension,
        dimensionValue,
        title: 'This result is performing strongly',
        explanation:
          `This result recorded ${row.clicks} clicks and averaged position ${row.position.toFixed(1)} in the selected period.`,
        recommendation:
          'Protect the page quality and consider related content that serves the same audience without duplicating this page.',
        evidence,
        status: 'verified',
        source: 'google_search_console',
      }]
    }

    return []
  })
}

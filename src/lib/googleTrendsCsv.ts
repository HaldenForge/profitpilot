export type GoogleTrendsKeywordImport = {
  keyword: string
  trendDirection: 'rising' | 'stable' | 'falling' | 'unknown'
  dataPoints: number
  averageInterest: number
  latestInterest: number
  previousAverageInterest: number | null
}

function parseCsvRow(line: string): string[] {
  const values: string[] = []
  let value = ''
  let quoted = false

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]

    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (character === ',' && !quoted) {
      values.push(value.trim())
      value = ''
    } else {
      value += character
    }
  }

  values.push(value.trim())
  return values
}

function parseInterest(value: string): number | null {
  const normalised = value.trim().replace(/,/g, '')

  if (!normalised || normalised.toLowerCase() === 'breakdown') return null
  if (normalised === '<1') return 0.5

  const parsed = Number(normalised)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100
    ? parsed
    : null
}

function classifyTrend(values: number[]): GoogleTrendsKeywordImport['trendDirection'] {
  if (values.length < 8) return 'unknown'

  const previous = values.slice(-8, -4)
  const recent = values.slice(-4)
  const previousAverage = previous.reduce((sum, value) => sum + value, 0) / previous.length
  const recentAverage = recent.reduce((sum, value) => sum + value, 0) / recent.length
  const difference = recentAverage - previousAverage

  if (previousAverage === 0) {
    if (difference >= 5) return 'rising'
    if (difference <= -5) return 'falling'
    return 'stable'
  }

  const percentageChange = difference / previousAverage
  if (percentageChange >= 0.1) return 'rising'
  if (percentageChange <= -0.1) return 'falling'
  return 'stable'
}

/**
 * Parses a Google Trends "Interest over time" CSV export.
 * The first column must be a time period (Week, Month, Day, Date or Time);
 * remaining columns are the compared search terms with 0-100 interest values.
 */
export function parseGoogleTrendsCsv(csv: string): GoogleTrendsKeywordImport[] {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  if (lines.length < 3) {
    throw new Error('The CSV does not contain enough Google Trends data.')
  }

  const rows = lines.map(parseCsvRow)
  const headerIndex = rows.findIndex(row => {
    const first = (row[0] || '').replace(/^"|"$/g, '').trim().toLowerCase()
    return ['week', 'month', 'day', 'date', 'time'].includes(first) && row.length > 1
  })

  if (headerIndex < 0) {
    throw new Error('Could not find a Week, Month, Day, Date or Time header. Export the Google Trends "Interest over time" CSV and try again.')
  }

  const headers = rows[headerIndex]
  const series = new Map<string, number[]>()

  headers.slice(1).forEach(header => {
    const keyword = header.trim()
    if (keyword) series.set(keyword, [])
  })

  if (!series.size) {
    throw new Error('No keyword columns were found in the CSV.')
  }

  for (const row of rows.slice(headerIndex + 1)) {
    if (row.length < 2) continue
    headers.slice(1).forEach((header, index) => {
      const keyword = header.trim()
      if (!keyword || !series.has(keyword)) return
      const interest = parseInterest(row[index + 1] || '')
      if (interest !== null) series.get(keyword)?.push(interest)
    })
  }

  const results = [...series.entries()]
    .map(([keyword, values]) => {
      if (!values.length) return null
      const averageInterest = values.reduce((sum, value) => sum + value, 0) / values.length
      const previousValues = values.slice(-8, -4)
      const previousAverageInterest = previousValues.length === 4
        ? previousValues.reduce((sum, value) => sum + value, 0) / 4
        : null

      return {
        keyword,
        trendDirection: classifyTrend(values),
        dataPoints: values.length,
        averageInterest: Number(averageInterest.toFixed(1)),
        latestInterest: values[values.length - 1],
        previousAverageInterest: previousAverageInterest === null
          ? null
          : Number(previousAverageInterest.toFixed(1)),
      }
    })
    .filter((item): item is GoogleTrendsKeywordImport => item !== null)

  if (!results.length) {
    throw new Error('No valid Google Trends interest values were found in the CSV.')
  }

  return results
}

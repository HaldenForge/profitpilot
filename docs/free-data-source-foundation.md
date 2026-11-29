# ProfitPilot Free Data Source Foundation

## Product goal

ProfitPilot should do useful research automatically. Customers should not have to collect the same information manually from several websites just to use the app.

The product we charge for is the research workflow, comparison, transparent calculations, saved workspaces and actionable analysis — not ownership or resale of third-party raw data.

## Non-negotiable operating rules

- No paid APIs, paid data subscriptions, API credits or paid AI services, including at launch.
- Use only sources whose current terms permit the intended commercial access, display, caching, analysis and retention.
- Do not scrape websites where automated access is prohibited or where permission is unclear.
- Respect published rate limits, robots policies where applicable, attribution requirements and provider identification requirements.
- Never bypass authentication, CAPTCHAs, paywalls, geographic restrictions or technical controls.
- Never invent listing prices, sales, search volume, demand, competition, ranking or supplier information.
- Keep source data and ProfitPilot calculations distinguishable.
- Record source name, source URL, retrieval time, country/marketplace, and data status for every imported fact where available.
- Keep customer data isolated by authenticated user and preserve existing Supabase RLS policies.
- Do not combine datasets where one source's licence would impose obligations on the combined dataset unless the implications have been reviewed and deliberately accepted.

## Data status vocabulary

- `verified`: directly returned by a trusted source for the stated field and time.
- `public_source`: retrieved from a public dataset or public source; retain its source and licence attribution.
- `user_entered`: supplied or imported by the customer.
- `estimated`: calculated by ProfitPilot from explicitly identified inputs; show the method and assumptions.
- `sample`: demonstration data only; never present as live research.
- `unavailable`: no trustworthy value is available. Keep the field blank/null rather than guessing.

## Source evaluation register

A source must pass the checks below before production integration:

1. Is access free without a paid plan, paid credits or a trial that later requires payment?
2. Do the terms permit commercial use by a subscription SaaS?
3. Do the terms permit the exact planned use: API access, display to customers, caching, derived metrics and retention?
4. Are attribution, share-alike, database publication or image licensing obligations compatible with ProfitPilot?
5. Are the rate limits and usage expectations suitable for a multi-customer service?
6. Does it provide the field we need? A product catalogue is not proof of marketplace sales or demand.
7. Can we reliably identify source freshness, geography and coverage?

### Candidate: Open Food Facts

- Scope: food and grocery product catalogue; not a general marketplace listings or sales database.
- API: public read access is available; search endpoints have published rate limits. The documented v2 search supports structured filters; full-text search is not supported by that v2 endpoint.
- Licence: database under ODbL; individual contents under Database Contents License; product images have separate CC BY-SA licensing.
- Important implications: ODbL attribution and share-alike requirements can affect derived/combined databases. Images require separate rights handling. Data is community-contributed and may be incomplete or inaccurate.
- Status: **research only — do not integrate into the proprietary combined research database until the intended commercial use, share-alike implications, image handling, rate limits and provider guidance have been reviewed.**
- Official references:
  - https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/
  - https://openfoodfacts.github.io/documentation/docs/Product-Opener/v2/search/get-search/
  - https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/

### Candidate: Google Trends

- Scope: relative search-interest signals and seasonality; not monthly search volume, product sales or marketplace demand.
- Current supported ProfitPilot path: customer-provided CSV import, clearly labelled `user_entered`.
- Status: **manual fallback only** until an official, free, permitted automated access route is confirmed. Do not build on unofficial scraping or reverse-engineered endpoints.

### Candidate: eBay

- Scope: marketplace listings and other fields exposed by approved official developer APIs.
- Status: **blocked pending developer approval and a review of the applicable API terms, quotas and commercial display/storage rules**. Do not assume approval or availability.

## Integration architecture requirements

When a source is approved, implement it as a separate provider adapter rather than embedding source-specific HTTP logic in the UI.

Each adapter should:
- declare its source name, supported countries, marketplaces/categories and available fields;
- validate and normalise provider responses;
- preserve original currency, source URL and retrieval timestamp;
- return null for unsupported or missing metrics;
- identify the provider's licence/attribution notice;
- enforce conservative rate limits and timeouts;
- distinguish provider errors, empty results and unavailable fields;
- never label catalogue records as sales or demand evidence.

The Product Hunter UI should show which sources were actually queried, which returned results, the age of the data, and which requested metrics are unavailable.

## First delivery sequence

1. Complete the current Google Trends CSV test and keep the import as an optional fallback.
2. Build and maintain this source evaluation register before connecting providers.
3. Confirm a commercially compatible, genuinely free source for a narrowly defined data category.
4. Implement one provider adapter and test its terms, rate limits, attribution, data quality and customer isolation.
5. Only then add its results to Product Hunter.
6. Add further sources one at a time; combine evidence only when the licences allow it.

## Product decision

Do not claim that Product Hunter searches Amazon, eBay, Etsy, Shopify or Walmart live unless an approved connected provider actually returns those results. A source's existence does not mean it provides all marketplace data or permits redistribution.

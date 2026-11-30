# ProfitPilot Automatic Research Engine Blueprint

## Product objective

ProfitPilot is an affordable ecommerce research and business-growth platform. It should help a seller move from a product idea to an evidence-backed decision: discover candidate products, understand marketplace signals, research SEO keywords, compare competition, evaluate costs and profit, investigate suppliers, and improve listings.

The product is not a catalogue mirror. A provider is useful only when it contributes evidence that helps a seller make a better decision. A public product catalogue by itself is not sufficient.

## Non-negotiable rules

- No paid APIs, paid data subscriptions, paid API credits, paid AI services, or temporary trials that require payment.
- Use only sources whose current terms permit the intended commercial use, collection method, display, storage, caching, derived analysis, and customer-facing use.
- No unauthorised scraping, access-control bypass, CAPTCHA circumvention, paywall bypass, or rate-limit evasion.
- Never invent sales, search volume, prices, demand, rankings, competition, supplier details, or historical observations.
- Every metric carries a value, status, source, retrieval time, and relevant marketplace/country context.
- Keep raw source values separate from ProfitPilot calculations and recommendations.
- Preserve tenant isolation. Customer research data must remain scoped to the authenticated user.
- A provider is not described as connected until its real request path has been deployed and tested.

## Customer workflow

1. Customer enters a product idea, ASIN/GTIN/listing URL, or keyword and selects a marketplace and country.
2. The research orchestrator validates the request and determines which approved providers can answer each research question.
3. Providers return source-specific evidence through adapters.
4. The normalizer converts provider responses into a common schema without losing original values, currency, source identifiers, or provenance.
5. The analysis layer calculates only metrics supported by available evidence and explicitly marks estimates.
6. The report groups findings into product, market, keyword/SEO, competition, cost/profit, supplier, and risk sections.
7. Customer can save, compare, track, and revisit the research. New snapshots retain their own timestamps so changes can be measured over time.

A missing provider or metric is shown as unavailable with an explanation. It is never treated as zero.

## Target architecture

### 1. Research request and orchestration

A single authenticated server-side entry point accepts a typed research request:
- query type: product idea, product identifier, listing URL, or keyword
- query text / identifier
- marketplace and target country
- requested research sections
- result limit

It creates a research run and asks the provider registry which adapters support the requested marketplace, country, and capability. The browser must never receive provider secrets.

### 2. Provider adapter contract

Each adapter declares:
- provider name and official documentation / terms URL
- supported marketplaces, countries, and capabilities
- whether access is genuinely free and whether a key is required
- commercial-use and customer-display permission review
- rate limits, attribution requirements, retention/caching restrictions
- supported fields and known coverage gaps

Each adapter implements a consistent search interface and returns normalized records plus source-specific metadata. Providers are independently switchable; one provider failure must not make unrelated research sections appear successful.

### 3. Normalized evidence model

All product and keyword fields use a provenance-aware metric envelope:
- value (nullable)
- status: verified, public_source, estimated, user_entered, sample, or unavailable
- source name and source URL / source record ID where available
- retrieved timestamp
- country, marketplace, currency and units where relevant
- notes / estimation method

Keep original listing currency and source units. Currency conversion is a separate derived value with its own rate source and timestamp.

### 4. Analysis layer

Analysis consumes normalized evidence, not raw provider payloads. It may calculate:
- unit economics and profit scenarios from entered or sourced costs
- margin, ROI, break-even price and fee sensitivity
- keyword relevance and clustering
- trend direction only when the observation period is adequate and shown
- product/keyword comparisons where the compared metrics have compatible definitions and time windows
- opportunity score only when minimum evidence requirements are met

Every derived metric stores its inputs, formula/version, timestamp, and status. Do not create a numeric opportunity score from missing demand, sales, or competition data. Do not compare unlike metrics as if they were equivalent.

### 5. Research storage and history

Persist:
- research run metadata and request scope
- normalized product/keyword observations
- provider and source provenance
- derived analysis and formula version
- timestamps and data status

Use user ownership/RLS for customer-visible records. Provider-wide cached data may only be stored/shared when the source licence permits it; keep this separate from private customer research. Avoid duplicating restricted source data into a shared proprietary dataset.

### 6. Customer report

A useful report should answer:
- What product or niche is being researched?
- What evidence supports the opportunity?
- What is known about demand and sales, and what is not known?
- What do competing listings show?
- Which keywords are relevant, and what is their evidence/source?
- What are the estimated economics under the customer's cost assumptions?
- What supplier options are actually verified?
- What risks, unknowns, and next actions remain?

A report must distinguish source facts, user inputs, ProfitPilot calculations, and estimates.

## Capability groups and provider priorities

Provider selection is driven by customer value, not by how many public databases can be connected.

1. Marketplace product/listing and competitive research.
2. Keyword and SEO research: search demand, related terms, trend and ranking signals.
3. Product and niche discovery with enough evidence to compare opportunities.
4. Profit and fee analysis, using verified fee schedules where available and customer inputs otherwise.
5. Supplier and sourcing research with verifiable supplier identity, product match, price/quantity terms, shipping and contact evidence.
6. Listing optimisation and keyword placement based on the research evidence.
7. Historical tracking and alerts based on permitted observations.

A catalogue-only source is a supporting enrichment source, not a core product-discovery provider. The USDA experiment is not part of this foundation and must remain isolated/unmerged unless a later customer use case justifies it.

## Source approval checklist

Before implementation, record and verify from official current documentation:
- no-cost access conditions, quotas and commercial-use permission
- whether customer-facing commercial SaaS use is allowed
- whether raw results may be displayed, cached, retained, or redistributed
- permitted derived metrics and model training/analysis restrictions
- attribution and link-back requirements
- country/marketplace coverage and data freshness
- authentication and secret handling
- rate limits and operational failure behavior

If any material permission is unclear, do not integrate the source until clarified.

## Delivery plan

### Phase A — Foundation
- Establish the shared research contract and provider adapter boundary.
- Keep the current Product Hunter unavailable state truthful.
- Add provider registry metadata and source approval records.
- Add validation, timeout, rate-limit handling and structured partial-result errors.
- Do not claim automatic discovery until at least one suitable marketplace research provider passes approval and end-to-end testing.

### Phase B — First high-value research capability
- Select one provider only after terms and free commercial access are verified.
- Prioritise useful marketplace or keyword signals over catalogue enrichment.
- Build one complete customer workflow and test its data quality, quotas, and failure modes.

### Phase C — Research and analysis
- Add cross-source normalization, comparisons, saved snapshots, keyword clustering, and transparent calculations.
- Introduce opportunity scoring only after evidence thresholds and formula documentation are defined.

### Phase D — Expansion
- Add more approved marketplaces/countries and supplier research.
- Add tracking, listing optimisation, and membership limits after capability and operating costs are understood.

## Current implementation boundary

The existing application already contains Product Hunter, Product Research, Keyword Research, profit calculators, inventory, sales, analytics, and rule-based Business Insights. This blueprint is intended to connect these capabilities over time without replacing working modules or changing customer data. No marketplace provider is approved or connected merely by adding this architecture document.

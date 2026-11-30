# ProfitPilot Marketplace and SEO Provider Assessment

Research date: 30 November 2026

This assessment is an engineering/product screening document, not legal advice. Provider terms and access conditions must be rechecked before implementation and, where necessary, clarified with the provider in writing.

## Executive decision

Do not build a marketplace-wide competitor-intelligence product on the assumption that a public/free API permits it. Several APIs are free to access but restrict competitive use, resale, data retention, commercial access, or the type of application that may be built.

The first research engine should be designed around customer-authorised first-party business data and provider-approved research signals. A seller's own shop/search performance can support useful SEO and business recommendations, but it must not be misrepresented as total marketplace demand or competitors' sales.

No provider below is marked production-approved for general multi-customer competitor research.

## Provider screening

### eBay Browse API — technically relevant, policy blocker for our intended use

Official documentation:
- Browse API: https://www.edp.ebay.com/develop/api/buy/browse_api
- Developer support: https://developer.ebay.com/support/developer-account-support
- API License Agreement: https://www.edp.ebay.com/join/api-license-agreement

What it technically offers:
- Search eBay listings by keyword, category, GTIN/product and other criteria.
- Retrieve item details, including listing, seller, shipping and other purchase information.
- Requires an application access token.

Important restrictions:
- eBay support says its APIs are intended for eBay members (and developers acting on their behalf) to grow buying or selling businesses on eBay, and says other uses are typically not permitted.
- The API License Agreement restricts using eBay content to compete with eBay services, display eBay service performance relative to third-party services, suggest/model eBay item prices using eBay content, and commercialise/store/modify content except as expressly allowed.
- Some Restricted API data has additional limits on transfer, bulk distribution and use to improve third-party algorithms.

Decision:
- Do not use Browse API as the foundation for a general Jungle Scout-style competitor research engine.
- Keep the existing eBay developer application process separate. Before implementation, obtain written clarification from eBay that ProfitPilot's specific paid SaaS use case (searching public eBay listings and producing seller-facing research/analysis for multiple customers) is allowed, and identify exactly which endpoints/data fields and retention/display rules are permitted.
- If permission is not explicit, do not build the integration.

### Etsy Open API v3 — commercial access approval and purpose restrictions

Official documentation and terms:
- Developer portal: https://developers.etsy.com/
- API Terms: https://www.etsy.com/legal/api/

Access model:
- Seller App: own shop only.
- Personal App: approved limited-scale use case.
- Commercial Access: required for a broader application used by other Etsy sellers; manual review after an approved Personal App.

Important restrictions:
- Application purpose and updates require prior Etsy approval.
- Listing content cannot be displayed more than six hours older than the Etsy site; other content cannot be displayed more than 24 hours older.
- Data may not be cached/stored longer than reasonably necessary.
- Terms prohibit using the API to replace/mimic Etsy's core functionality and prohibit charging sellers to access any part of an API-integrated feature that Etsy provides free to sellers.
- The terms restrict using Etsy API data for analytics/ML/AI collection or scanning unless expressly authorised in writing.

Decision:
- Do not build an Etsy-wide competitor analytics, listing analytics or keyword intelligence feature on this API without written approval that explicitly covers the exact research and paid SaaS workflow.
- A narrowly scoped customer-authorised shop-management integration may be evaluated separately, subject to the approved app purpose and terms.

### Google Trends API — useful trend signal, but closed alpha

Official documentation:
- https://developers.google.com/search/apis/trends

What it offers:
- Up to five years of trend data.
- Daily, weekly, monthly and yearly intervals.
- Country and sub-region analysis.
- Consistently scaled data and multi-term comparisons.

Access:
- Google currently describes the API as a limited alpha and requires an application; it is not generally open to all developers.

Decision:
- Apply for alpha access if appropriate, but do not make the product roadmap dependent on approval.
- If access is not granted, retain the existing Google Trends CSV importer only as an optional customer-provided input, not as the primary automated research workflow.
- Trends interest is not sales volume or exact monthly search volume.

### Google Search Console API — promising customer-authorised SEO integration

Official documentation:
- Authorization: https://developers.google.com/webmaster-tools/v1/how-tos/authorizing
- Search Analytics: https://developers.google.com/webmaster-tools/v1/searchanalytics/query

What it offers:
- OAuth-authorised access to a customer's own verified website property.
- Search queries that generated impressions/clicks, clicks, impressions, CTR, average position and dimensions such as date, country, device and page, subject to Search Console's reporting limits.

Limitations:
- It reports the connected customer's own website performance, not general market keyword volume, competitors' traffic, marketplace sales or total search demand.
- Each customer must grant OAuth access to their own Search Console property.
- Search Console may return only top rows rather than every possible row.

Decision:
- Strong candidate for an SEO/business-growth module: show customers which queries already bring impressions, where CTR is weak, which pages rank, and which pages may need content improvement.
- Do not label its impressions as total search volume.
- Before release, verify current Google API terms, OAuth verification requirements, quotas and the intended commercial SaaS use.

### Google Ads API Keyword Planning — potentially valuable, but account and access requirements need verification

Official documentation:
- https://developers.google.com/google-ads/api/docs/keyword-planning/overview

What it offers:
- Keyword ideas from seed terms, URLs or sites.
- Historical search metrics, competition and top-of-page bid metrics.
- Forecast metrics.

Limitations and open questions:
- Keyword Planning services have stricter per-minute rate limits.
- Requires Google Ads API developer access and Google Ads account/customer context.
- The API's no-charge access does not mean that a ProfitPilot customer must run paid campaigns, but we must verify account eligibility, developer token approval, commercial SaaS rules, OAuth and billing/account requirements before deciding this is genuinely usable at zero spend.
- Metrics are Google Ads planning metrics and must be labelled accordingly, not marketplace search volume.

Decision:
- High-priority research candidate for keyword research if access is available without requiring ad spend and Google's terms permit ProfitPilot's multi-customer commercial workflow.
- Do not build until those requirements are confirmed.

### Amazon Product Advertising API — not a general marketplace intelligence solution

Official requirements:
- US: https://affiliate-program.amazon.com/help/node/topic/GVJ2BJP35457CLML
- UK: https://affiliate-program.amazon.co.uk/help/node/topic/GVJ2BJP35457CLML

The API requires an active Amazon Associates account, separate API application and compliance with the Associates Operating Agreement and API License Agreement. Access is tied to affiliate-program requirements. This is not a general public sales/demand/competitor database.

Decision:
- Do not treat PA-API as a free, unrestricted Jungle Scout replacement.
- Only consider a narrowly compliant product/affiliate content use case after current eligibility, data use, display, refresh, caching and commercial SaaS terms have been verified.

## Recommended first implementation

Prioritise an SEO and business-growth workflow using customer-authorised first-party data:

1. Let a customer connect their own Google Search Console property through OAuth.
2. Retrieve their own search queries, impressions, clicks, CTR, average position, country, device and page data.
3. Group queries by intent/topic and identify pages with high impressions but weak CTR or positions near page-one thresholds, while stating that these are ProfitPilot calculations from the customer's Search Console data.
4. Recommend content and listing improvements using the customer's own product details and keyword themes.
5. Track changes over time using permitted customer-owned observations.
6. Combine this with ProfitPilot's existing profit, sales, inventory and product tools to make practical recommendations.

This creates a useful automatic workflow without pretending to know competitor sales or total market demand.

In parallel, investigate a marketplace research source only when its written licence clearly permits a paid multi-customer research SaaS. Provider access being free is not sufficient.

## Approval status

| Provider | Technical value | Access/terms position | Decision |
|---|---|---|---|
| eBay Browse API | Public listing discovery | Competitive-intelligence use has material licence restrictions; written clarification required | Blocked pending written approval |
| Etsy Open API | Etsy shop/listing integration | Commercial approval, purpose, caching and analytics restrictions | Blocked pending written approval |
| Google Trends API | Broad trend signals | Limited alpha application | Apply; not guaranteed |
| Google Search Console | Customer's own SEO performance | OAuth and own-property data | Priority candidate; verify SaaS terms and OAuth |
| Google Ads Keyword Planning | Keyword ideas and metrics | Developer access, Ads account context and quota requirements | Priority candidate; verify zero-spend eligibility and SaaS terms |
| Amazon PA-API | Product/affiliate information | Associates eligibility and API licence | Not a general research provider |

## Do not claim

Until supported by a permitted source, ProfitPilot must not claim to know:
- a competitor's actual sales or revenue;
- exact marketplace-wide monthly search volume;
- total marketplace demand;
- seller count or competition level;
- product ranking or sales velocity;
- supplier stock, prices or lead times.

Use explicit unavailable states or clearly labelled estimates only when there is a documented, defensible estimation method and sufficient evidence.

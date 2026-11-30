# Google Search Console integration — implementation plan

## Purpose and boundaries

Connect a customer's own Google Search Console property to ProfitPilot so the customer can analyse their website's organic Google Search performance.

This integration is **not** a source of competitor performance, marketplace sales, Amazon/eBay/Etsy search volume, or total market demand. Do not label Search Console impressions as monthly keyword search volume.

## Data available

Use the Search Analytics API with the minimum read-only scope:

`https://www.googleapis.com/auth/webmasters.readonly`

Supported report dimensions for the initial release:
- query
- page
- country
- device
- date

Core metrics:
- clicks
- impressions
- CTR (convert API ratio to a percentage for display)
- average position (not a guaranteed fixed rank)

The API requires a date range and may return only top rows rather than every row. Reports must show the date range and explain that Search Console data is subject to Google's reporting limits.

Official documentation:
- OAuth authorization: https://developers.google.com/webmaster-tools/v1/how-tos/authorizing
- Search Analytics query: https://developers.google.com/webmaster-tools/v1/searchanalytics/query
- Prerequisites: https://developers.google.com/webmaster-tools/v1/prereqs
- Usage limits: https://developers.google.com/webmaster-tools/limits
- Google API Services User Data Policy: https://developers.google.com/terms/api-services-user-data-policy

## Secure architecture

1. A signed-in ProfitPilot user requests a connection.
2. An authenticated Supabase Edge Function creates a cryptographically random, short-lived, one-use OAuth state value. Store only a hash of the state with the authenticated user ID, intended redirect and expiry.
3. Redirect the user to Google's OAuth authorization endpoint using the exact registered redirect URI, the read-only scope, offline access and explicit consent where needed to obtain a refresh token.
4. Google redirects to a public callback Edge Function. The callback validates and atomically consumes the one-use state before exchanging the authorization code.
5. The callback validates the granted scope and retrieves the user's Search Console property list.
6. Store refresh/access tokens only in encrypted server-side storage. Preferred candidate: Supabase Vault, after verifying the extension is enabled and designing narrowly scoped server-only access. Store only a Vault secret identifier and non-sensitive connection metadata in the application table. Never put OAuth tokens in browser storage, frontend state, logs, ordinary user-readable rows, source control or error messages.
7. Authenticated Edge Functions retrieve and refresh tokens server-side, call Search Console, validate the requested property belongs to the connected account's property list, and return only the requested report data.
8. Users can disconnect. Disconnect revokes the Google grant where supported, deletes Vault secrets and removes connection metadata. Account deletion must also remove connection metadata and associated secrets.
9. Add rate limiting, bounded date ranges, bounded row counts, safe error handling and audit events without recording tokens or authorization codes.

The OAuth callback cannot rely only on a browser-supplied user ID. It must be bound to the initiating signed-in user through the one-use state record. State must be validated and consumed exactly once.

## Confirmed Vault storage design (30 November 2026)

The target Supabase project has the `supabase_vault` extension installed. The observed grants are:
- `anon`: cannot use the Vault schema and cannot read decrypted secrets.
- `authenticated`: cannot use the Vault schema and cannot read decrypted secrets.
- `service_role`: can use the Vault schema and read decrypted secrets.

The migration `supabase/migrations/202611300001_google_search_console_secure_storage.sql` adds:
- short-lived OAuth state records storing only a SHA-256 state hash and the initiating user ID;
- one Google Search Console connection per ProfitPilot user;
- Vault-backed token payload storage, with only the Vault secret UUID in the connection metadata table;
- service-role-only RPCs for creating/consuming state, storing/reading credentials and disconnecting;
- RLS plus explicit revocation of direct table and function access from browser roles.

The Edge Functions must derive the user ID from a verified Supabase JWT. They must never accept a user ID from the request body as the authority for a connection operation. The callback must consume the hashed state once and use the resulting initiating user ID.

Operational security note: Supabase Vault documentation warns that SQL statement logging can expose plaintext secret values when secrets are passed into Vault write operations. Before enabling real customer OAuth tokens, review the project's database statement-logging configuration and ensure token payloads and OAuth codes cannot be recorded in database, Edge Function, proxy or application logs. Do not place tokens in exception messages or diagnostic output.

The initial schema intentionally supports one Google account connection per ProfitPilot user. Multiple Search Console properties can be selected from that account's returned property list. Multi-Google-account linking can be considered later if customer demand justifies the extra complexity.

## Implementation status — OAuth connection foundation

The first connection stage is now implemented in the feature branch (not deployed):

- `google-search-console-start`: authenticated; derives the user from verified Supabase claims, creates a five-minute one-use hashed state and returns Google's read-only OAuth URL with offline access.
- `google-search-console-callback`: public Google callback; consumes state once, exchanges the code server-side, verifies the read-only scope, retrieves the account's Search Console property list and stores tokens through the Vault RPC.
- `google-search-console-properties`: authenticated; returns only the signed-in user's stored property metadata.
- `src/GoogleSearchConsole.tsx`: adds the signed-in workspace connection panel and property list.

Required Edge Function secrets before deployment: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `PROFITPILOT_APP_URL`. The Google OAuth web client must register the exact callback URL `https://<project-ref>.supabase.co/functions/v1/google-search-console-callback`. Do not put credentials in source control or chat.

The initial implementation does not yet retrieve Search Analytics reports, refresh expired access tokens, offer an in-app disconnect control, or perform account deletion cleanup. Those are subsequent stages. Do not describe the integration as fully operational until secrets are configured and an end-to-end OAuth test succeeds.

## Remaining Edge Functions

- `google-search-console-report`: authenticated; query a bounded date range and approved dimensions only after validating the selected property against the connected user's stored property list.
- `google-search-console-disconnect`: authenticated; revoke the Google grant where supported, delete the Vault secret and remove connection metadata.

All user-facing functions must verify the Supabase user JWT. The callback is the exception because Google calls it; it must instead validate the one-use OAuth state and all callback parameters. Keep Google client secret in Supabase Edge Function secrets.

## Storage model (implemented in the production migration)

Connection metadata includes:
- id and user_id
- Vault secret identifier (never the secret itself)
- accessible Google property URLs and permission levels
- granted scopes
- connected_at, updated_at, last_successful_sync_at
- connection status and last non-sensitive error code

Browser clients have no direct access to the connection or OAuth-state tables. The authenticated properties Edge Function returns only the current user's property metadata after deriving the user ID from verified JWT claims.

OAuth state storage should include:
- hashed state
- initiating user_id
- expiry and consumed_at
- intended redirect identifier (allow-listed; never accept an arbitrary redirect URL)

Enable RLS. Customers may read only their own non-secret connection metadata. Do not grant browser clients direct insert/update/delete access to token or OAuth-state storage. Server-side functions use narrowly scoped privileged operations and always filter by the authenticated user ID.

Before writing the migration, verify the Supabase Vault extension and permissions in the target project. Do not assume the extension or its decrypted view is safely restricted by default.

## First report and transparent recommendations

Initial report window: most recent complete 28 days, compared with the preceding 28 days when data is available. Keep current and comparison periods separate.

Initial explainable insight rules:
- High impressions with low CTR: review page title/description and query intent.
- Average position 5–20 with meaningful impressions: review page relevance, content usefulness and internal links.
- Strong-performing query/page: protect quality and explore genuinely related content.

Thresholds must be visible/configurable and recommendations must cite the observed metrics. These are heuristic suggestions, not guaranteed ranking improvements.

## Privacy, consent and user controls

Before enabling OAuth for customers:
- Update the published Privacy Policy to identify Google Search Console data, purposes, categories, storage, retention, deletion, sharing and contact details.
- Update Terms to explain the customer must have authority to connect the property and that reports are informational.
- Configure Google's OAuth consent screen with the public app name, support contact and published privacy policy URL.
- Request only the read-only scope.
- Provide a clear connection consent explanation, property selection, disconnect and deletion workflow.
- Review Google API Services User Data Policy and any verification requirements applicable to the production app and requested scopes.
- Do not use Search Console data for advertising, unrelated profiling or sale.

## Acceptance criteria

- OAuth state is random, short-lived, one-use and bound to the initiating user.
- No Google client secret, access token or refresh token reaches the browser or logs.
- One ProfitPilot account cannot read another account's connection metadata or reports.
- A property can only be queried if it is present in that connected user's Search Console property list.
- Reports preserve property, date range, dimensions, retrieval time and source.
- Empty or missing metrics remain unavailable; they are never converted to zero.
- API errors and quotas are shown clearly without inventing data.
- Disconnect removes stored tokens and connection metadata.
- Lint, build, Edge Function tests and an end-to-end test with a dedicated Search Console test property pass before merge or deployment.


## Deployment and release gate

The database migration is applied to the ProfitPilot production database and verified. The OAuth Edge Functions and UI are committed to the draft feature PR only; they have not been deployed. Before deployment, configure the Google OAuth consent screen and web client, add the exact callback URI, set the three Edge Function secrets, run lint/build and Edge Function checks, update the public privacy/terms pages, and test with a dedicated Search Console property. Google API data access remains disabled for customers until these checks pass.

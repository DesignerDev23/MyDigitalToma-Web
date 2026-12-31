# MyDigitalToma customer web app: implementation brief

You are building the customer-facing web application for **MyDigitalToma** ("Every mention, on record."). It is a Nigeria-first, multi-tenant media monitoring SaaS. A workspace tracks keywords across news and social media, collects mentions, analyses them with AI (sentiment, topic, language, relevance), raises alerts, compares competitors, and produces monthly PDF reports and CSV/XLSX exports. Billing is in Nigerian Naira through Paystack.

Build this in its own repository against the existing backend described below. Cover every customer endpoint listed here. Do not invent endpoints, fields, or features. Where the backend lacks something, follow the "Known backend limitations" section. Do not build any `/platform/*` admin screens and never call `/billing/webhooks/*`.

Stack: React + TypeScript (Vite or Next.js), Tailwind CSS, a data-fetching cache such as TanStack Query, a typed API client, and schema-validated forms. Keep a strict separation between the API layer, permission logic, and UI.

---

## 1. Connection and conventions

- Base URL: `VITE_API_URL` (or equivalent), defaulting to `https://mydigitaltoma-app-qlv8u.ondigitalocean.app/api/v1` locally. All paths below are relative to `/api/v1` unless marked as root.
- Root health: `GET /health` -> `{ status: "ok", service, process }`; `GET /ready` -> `{ status: "ready" }`. Use them only for a "service unavailable" banner.
- Swagger UI is at `/api/docs` on the backend. This brief is the source of truth for response shapes.
- Every request uses `credentials: "include"`. Send `Content-Type: application/json` only when there is a body. For POST calls without a body, send no body and no JSON content type (or send `{}`).
- Headers:
  - `Authorization: Bearer <accessToken>` on every authenticated call.
  - `X-Organization-Id: <workspace uuid>` on every tenant-scoped call.
  - `X-CSRF-Token: <csrfToken>` on `POST /auth/refresh` and `POST /auth/logout` only.
- Request bodies and query parameters use **camelCase**. Most responses return database rows in **snake_case**; some hand-built responses use camelCase. Use the exact names below.
- Success responses are raw JSON (an object or array) with no wrapper. POST returns 201 by default; other methods 200. Treat any 2xx as success.
- IDs are UUIDs. Timestamps are ISO-8601 strings. Postgres `date` columns (report periods, insights trend `day`) may arrive as an ISO timestamp at UTC midnight; format them in UTC.
- Omit empty optional fields. Do not send `""` for an optional email, code, URL, or query filter. Trim text inputs.
- Money is integer **kobo**. Display `(kobo / 100)` as NGN with the `₦` sign.
- Default locale `en-NG`; default timezone `Africa/Lagos`, or the workspace `timezone`.
- Rate limits: about 120 requests/minute per IP and 300/minute per workspace by default. Avoid aggressive polling. On `429`, back off and tell the user to wait.
- Never send secrets or provider keys from the frontend.

### Errors

Error body: `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`. Unexpected errors may use Nest's default `{ statusCode, message, error }`; handle both.

| HTTP | code | UI behaviour |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Show the message near the form. Multiple issues are joined by `; `. |
| 401 | `UNAUTHORIZED` | Refresh once on `Authentication required` / session errors, then retry. Do not refresh on form errors such as `Current password is incorrect`, `Invalid two-factor code`, or login failures. |
| 402 | `QUOTA_EXCEEDED` | Open an upgrade dialog linking to `/billing` and `/billing/addons`. |
| 402 | `PAYMENT_REQUIRED` | Prompt to choose or renew a plan at `/billing`. |
| 403 | `FORBIDDEN` | Show no-access state. For `Organization is suspended`, send the user to the workspace picker. |
| 403 | `CSRF_FAILED` | Fetch a new CSRF token and retry once. |
| 404 | `NOT_FOUND` | Not-found state. `Organization not found` from a tenant call means switch workspace. |
| 409 | `CONFLICT` | Show the message inline. |
| 429 | `RATE_LIMITED`, `ACCOUNT_LOCKED` | Explain the wait. Disable repeated submits. |
| 503 | `NOT_CONFIGURED` | Show "This feature is temporarily unavailable". Do not show raw env-var names to customers. |
| 5xx / network | | Generic retryable error state. |

---

## 2. Authentication and session

Keep the access token **in memory only**. The refresh token is an HttpOnly cookie (`mdt_rt`). Access tokens last 10 minutes by default; refresh tokens last 14 days.

### CSRF and refresh

- `GET /auth/csrf` (public) -> `{ csrfToken }`, and sets cookie `mdt_csrf`. Keep the returned value in memory; on another domain JavaScript cannot read that cookie. Fetch it on app start. Each call rotates it, so share one in-flight request.
- `POST /auth/refresh` (public, requires CSRF + cookie) -> `{ accessToken }`. The refresh cookie rotates and the old session id is revoked immediately.
- Refresh must be single-flight. Queue concurrent 401s behind one refresh. Coordinate across browser tabs (e.g. Web Locks or BroadcastChannel), because reusing an already rotated refresh token revokes the whole session family (`Refresh token reuse detected`). After one tab refreshes, other tabs must reuse the new access token for their in-flight requests.
- On app load: get CSRF, try refresh, then load `GET /users/me` and `GET /users/me/organizations`. Show a full-screen loader until this settles.
- Password rule for all new passwords: 12–128 chars, at least one uppercase, one lowercase, one number. Show a live checklist.

### Auth endpoints

User object: `{ id, email, fullName, emailVerified, totpEnabled }`.

- `POST /auth/register` (public) `{ email (max 320), password, fullName (2–120), organizationName (2–120), referralCode? (6–16 letters/digits) }` -> `{ userId, organizationId, message }`. Creates a workspace with the user as owner and starts a free trial. No tokens are returned; show "Check your email". Errors: 409 email exists, 403 `New signups are currently paused`, 400 invalid or paused referral code (the whole signup fails, so let the user remove the code).
- `POST /auth/verify-email` (public) `{ token }` -> `{ message }`. Single-use, valid 24 hours. Guard against double submission (React StrictMode).
- `POST /auth/resend-verification` (public) `{ email }` -> `{ message }`. Add a resend cooldown in the UI.
- `POST /auth/login` (public, with credentials) `{ email, password, totpCode? (6 digits) }` -> `{ accessToken, user }`.
  - 401 `Invalid email or password`
  - 401 `Two-factor code required`: reveal a 6-digit code field and resubmit the same email and password with `totpCode`.
  - 401 `Invalid two-factor code`
  - 403 `Verify your email before signing in`: offer resend verification.
  - 403 `Account is suspended`
  - 429 `ACCOUNT_LOCKED` after repeated failures, or `RATE_LIMITED`.
- `POST /auth/logout` (auth + CSRF) -> `{ message }`. Always clear local state even if the call fails.
- `POST /auth/forgot-password` (public) `{ email }` -> `{ message }`. Always show a neutral confirmation.
- `POST /auth/reset-password` (public) `{ token, password }` -> `{ message }`. Token lasts 1 hour. Revokes all sessions; redirect to login.
- `POST /auth/change-password` (auth) `{ currentPassword, newPassword }` -> `{ message }`.
- `GET /auth/sessions` (auth) -> `[{ id, user_agent, ip, created_at, last_used_at, expires_at, revoked_at }]`. Includes revoked history. Show only rows with `revoked_at == null` and future `expires_at`. Mark the current device by decoding `sid` from the access token payload (display only).
- `DELETE /auth/sessions/:id` (auth) -> `{ message }`. Revoking the current session signs the user out.
- `DELETE /auth/sessions` (auth) -> `{ message }`. Signs out everywhere including this device.
- `POST /auth/totp/setup` (auth) -> `{ secret, otpauthUrl }`. Render `otpauthUrl` as a QR code and show the secret for manual entry. 409 if already enabled.
- `POST /auth/totp/confirm` (auth) `{ code }` -> `{ message }`.
- `POST /auth/totp/disable` (auth) `{ password, code }` -> `{ message }`.
- `GET /users/me` (auth) -> User.
- `GET /users/me/organizations` (auth) -> `[{ id, name, slug, status ("active"|"suspended"), country_code, role }]`.

### Privacy (account-level, any signed-in user)

- `POST /privacy/export` -> `{ exportedAt, user{ id, email, full_name, email_verified_at, status, totp_enabled, created_at }, organizations[{ membership{organization_id, role, status}, organization{id, name, slug, status, country_code, created_at}, keywords[{phrase, kind, language, country_code}], mentions[{source, canonical_url, title, excerpt, author, published_at, sentiment, topic, discovery_method}] (up to 1000), competitors[{name, phrases, website, enabled, created_at}] }] }`. Save it client-side as a downloadable `.json` file.
- `POST /privacy/delete-account` `{ password, confirm: "DELETE" }` -> `{ message }`. This permanently deletes **every workspace the user owns**, cancels its billing, and anonymises the user. List the owned workspaces in the confirmation dialog and require typing `DELETE`. Sign out afterwards.

---

## 3. Deep links the backend generates

These exact frontend routes must exist, because emails and Paystack link to them:

| Route | Purpose |
|---|---|
| `/signup?ref=CODE` | Signup; prefill `referralCode` from `ref`. |
| `/verify-email?token=...` | Calls `POST /auth/verify-email`. |
| `/reset-password?token=...` | New password form -> `POST /auth/reset-password`. |
| `/invitations/accept?token=...` | Accept invitation -> `POST /invitations/accept`. |
| `/billing` | Billing overview. |
| `/billing?action=update-payment` | Highlight "Update payment method" and offer `GET /billing/manage-link`. |
| `/billing/success?reference=...&trxref=...` | Paystack return. Calls `POST /billing/verify/:reference`. |
| `/billing/cancel` | Payment was abandoned on Paystack. This page must **not** call the subscription-cancel API. Offer to return to billing or retry. |
| `/billing/addons` | Add-on packs. |
| `/billing/referrals` | Referral programme. |
| `/billing/invoices/:id` | Invoice / receipt detail. |
| `/reports/:id` | Report detail and download. |
| `/billing/stub/checkout?session=...&plan=...` | Local stub billing only. Explain that payments are simulated and link back to billing. |

If a protected deep link is opened while signed out, send the user to login and return them to the same URL afterwards.

Strip one-time tokens from the address bar after use and set a strict referrer policy on those pages.

---

## 4. Roles and permissions

Gate navigation and actions with this matrix. The backend enforces it regardless.

- **owner** and **admin**: all customer permissions.
- **analyst**: `org.read, members.read, invitations.read, billing.read, usage.read, keywords.read, keywords.write, sources.read, collection.read, collection.run, mentions.read, mentions.write, mentions.correct, dashboard.read, analysis.read, analysis.run, briefings.read, briefings.write, smart_search.read, smart_search.run, alerts.read, alerts.write, insights.read, reports.read, reports.write, exports.read, exports.write`.
- **viewer**: `org.read, members.read, billing.read, usage.read, keywords.read, sources.read, collection.read, mentions.read, dashboard.read, analysis.read, briefings.read, smart_search.read, alerts.read, insights.read, reports.read, exports.read`.
- Owner/admin only: `org.update, members.invite, members.update, members.remove, invitations.revoke, audit.read, billing.manage, sources.update`.

Take the role from `/users/me/organizations` for the active workspace. Hide write actions the user cannot perform, or show them disabled with an explanation.

---

## 5. App shell and workspace lifecycle

Suggested information architecture:

- **Monitor**: Dashboard `/`, Mentions `/mentions` and `/mentions/:id`, Insights `/insights`, Competitors `/competitors` and `/competitors/:id`
- **Intelligence**: Briefings `/briefings` and `/briefings/:id`, Smart search `/smart-search`, Alerts `/alerts`
- **Output**: Reports `/reports` and `/reports/:id`, Exports `/exports`
- **Setup**: Keywords `/settings/keywords`, Sources `/settings/sources`, Collection runs `/collection` and `/collection/:id`
- **Workspace**: Team `/settings/team`, Workspace settings `/settings/workspace`, Audit log `/settings/audit`, Billing `/billing/*`
- **Account**: Profile, Security, Sessions, Privacy under `/account`
- Top bar: workspace switcher, global search that opens mentions with `q`, notification bell, user menu.

Select the last used active workspace; persist only the workspace id. On switching, clear all workspace-scoped cached data. Every cache key includes the workspace id.

Load `/organizations/current`, `/subscription`, `/usage`, and `/notifications` in the shell.

Show a global billing banner based on `subscription.status`:
- `trialing`: countdown to `trial_ends_at` with "Choose a plan".
- `past_due`: payment failed, with "Update payment method".
- `active` with `cancel_at_period_end`: "Ends on <current_period_end>" with renew option.
- `expired` or `canceled`: monitoring is paused, data remains readable, with a renew call to action.
Disable or redirect collection, smart search, briefing, export, and competitor actions while monitoring is paused.

### Workspace endpoints

- `POST /organizations` (auth, no workspace header) `{ name }` -> `{ organizationId }`. Creates another workspace with its own trial. Always send a JSON body with a 2–120 char `name`.
- `GET /organizations/current` (`org.read`) -> `{ id, name, slug, status, country_code, default_language, brand_name, website, industry, timezone, languages[], onboarding_completed_at, auto_monthly_reports }`.
- `PATCH /organizations/current` (`org.update`) `{ name?, brandName? (2–120), website? (URL), industry? (max 120), timezone? (IANA name, max 64) }` -> updated workspace.
- `POST /onboarding/complete` (`org.update`) -> `{ message }`.

### Onboarding

When `onboarding_completed_at` is null and the user has `org.update`, show a guided setup:
1. Brand profile (`PATCH /organizations/current`)
2. Keywords to track and exclude (`/keywords`)
3. Sources, RSS feeds, Facebook pages
4. Optional competitors and alerts
5. Optional plan choice
6. Finish: `POST /onboarding/complete` and optionally `POST /collection/runs`.

### Team

- `GET /memberships` (`members.read`) -> `[{ id, role, status, created_at, user_id, email, full_name }]`.
- `PATCH /memberships/:id` (`members.update`) `{ role: "admin"|"analyst"|"viewer" }` -> `{ message }`.
- `DELETE /memberships/:id` (`members.remove`) -> `{ message }`.
- The owner cannot be changed or removed. Warn before a user changes or removes their own membership.
- `GET /invitations` (`invitations.read`) -> `[{ id, email, role, expires_at, accepted_at, revoked_at, created_at }]`. Derive status: accepted, revoked, expired, pending. Invitations last 7 days.
- `POST /invitations` (`members.invite`) `{ email, role }` -> `{ message }`. Uses a seat; seats count active members plus pending invitations.
- `DELETE /invitations/:id` (`invitations.revoke`) -> `{ message }`.
- `POST /invitations/accept` (public) `{ token, fullName (2–120), password }` -> `{ organizationId, message }`. Creates a verified account. Afterwards go to login with a success notice.
- `GET /audit` (`audit.read`) -> latest 100 `[{ id, actor_type ("customer"|"platform"|"system"), actor_id, action, resource_type, resource_id, created_at }]`. Map `actor_id` to member names where possible and humanise action names.

### Notifications

- `GET /notifications` (`org.read`) -> latest 100 `[{ id, type, title, body, metadata, read_at, created_at }]`. Read state is shared across the workspace.
- `POST /notifications/:id/read` (`org.read`) -> updated notification.
- Poll about every 60 seconds and show an unread count. "Mark all read" can call the endpoint per item.
- Types and behaviour:
  - `alert`: `metadata.alertId`, `metadata.mentionId` -> open the mention or alerts page.
  - `report.ready`: `metadata.reportId` -> `/reports/:id`.
  - `quota_80`, `quota_100`: `metadata{ metric, periodStart, used, limit, threshold }` -> `/billing/addons`.
  - `billing.payment_succeeded`, `billing.renewed`: `metadata.reference` -> `/billing`.
  - `billing.addon_activated`: `metadata{ reference, addonId }` -> `/billing/addons`.
  - Other `billing.*` (`payment_failed`, `payment_reminder`, `trial_ending`, `trial_ended`, `renewal_due`, `expired`, `addon_expired`, `addon_renewal_due`, `addon_renewal_failed`, `referral_reward`, `reward_applied`): `metadata{ key, url, invoiceId }`. Navigate to the path and query of `metadata.url`.
  - `platform.announcement`: informational.
  - Unknown types: render generically.

---

## 6. Monitoring setup

### Keywords

- `GET /keywords` (`keywords.read`) -> `[{ id, phrase, kind ("include"|"exclude"), exact_phrase, language, country_code, created_at, updated_at }]`.
- `POST /keywords` (`keywords.write`) `{ phrase (2–120), kind? (default include), exactPhrase? (default true), language? (2–8), countryCode? (2 letters) }` -> `{ id, phrase, kind, exact_phrase, language, country_code, created_at }`.
- `PATCH /keywords/:id` (`keywords.write`) `{ phrase?, exactPhrase?, language?, countryCode? }` -> updated keyword. `kind` cannot change.
- `DELETE /keywords/:id` (`keywords.write`) -> `{ message }`.
- Only `include` keywords use the `search_words` limit. Show two lists: "Track" and "Exclude".
- Collection uses the first keyword language and country found (defaults `en` and `NG`), so present these as advanced options.

### Sources

Connector codes: `newsapi` (Online news), `google_news` (Google News), `rss`, `youtube`, `x`, `instagram`, `facebook`. Mentions can also have source `tiktok` from smart search. Convert codes to friendly names and icons.

- `GET /sources` (`sources.read`) -> `[{ id, connector_code, enabled, status ("connected"|"not_set_up"|"limited"|"error"), status_message, last_checked_at }]`. When `last_checked_at` is null, show "Not checked yet" rather than an error.
- `PATCH /sources/:id` (`sources.update`) `{ enabled }` -> `{ id, connector_code, enabled, status, status_message }`.
- `POST /sources/:id/health-check` (`sources.read`) -> `{ id, connectorCode, status, message }`.
- Lock sources not in `usage.limits.allowed_sources` and offer an upgrade. `rss` is always allowed.
- Instagram coverage comes from hashtags built from the tracked keywords.

RSS:
- `GET /rss-feeds` (`sources.read`) -> `[{ id, organization_id, url, title, enabled, last_fetched_at, last_error, created_at }]`. `organization_id == null` is a built-in platform feed that cannot be deleted.
- `POST /rss-feeds` (`sources.update`) `{ url, title? (1–160) }` -> `{ id, url, title, enabled, created_at }`. Only public http(s) URLs.
- `DELETE /rss-feeds/:id` (`sources.update`) -> `{ message }`.

Facebook pages:
- `GET /facebook-pages` (`sources.read`) -> `[{ id, page_url, page_name, enabled, created_at, updated_at }]`.
- `POST /facebook-pages` (`sources.update`) `{ pageUrl (facebook.com), pageName? (1–160) }` -> `{ id, page_url, page_name, enabled, created_at }`.
- `PATCH /facebook-pages/:id` (`sources.update`) `{ enabled }` -> `{ id, page_url, page_name, enabled }`.
- `DELETE /facebook-pages/:id` (`sources.update`) -> `{ message }`.
- Explain that these pages supplement automatic keyword-based Facebook collection.

### Collection runs

Automatic searches follow the workspace schedule while the subscription is trialing or active. The default is the plan frequency. Owners and admins can turn automatic search off, choose a slower interval, or search once a day. Manual searches still work when automatic search is off. Results are cached for 30 minutes, so discourage repeated manual runs.

- `GET /collection/settings` (`collection.read`) -> `{ enabled, scheduleMode ("plan"|"interval"|"daily"), intervalMinutes, dailyTime, timezone, planFrequencyMinutes, effectiveIntervalMinutes, platformEnabled, lastRunAt, nextRunAt }`.
- `PATCH /collection/settings` (`org.update`) `{ enabled?, scheduleMode?, intervalMinutes?, dailyTime? }` -> the same settings.

- `POST /collection/runs` (`collection.run`) -> `{ id, status: "pending" }`. Require at least one include keyword in the UI first.
- `GET /collection/runs` (`collection.read`) -> latest 50 `[{ id, trigger ("manual"|"schedule"), status ("pending"|"running"|"completed"|"failed"), started_at, finished_at, mentions_saved, error_message, created_at }]`.
- `GET /collection/runs/:id` (`collection.read`) -> same fields plus `logs[{ id, connector_code, level ("info"|"warn"|"error"), message, created_at }]`.
- `GET /collection/runs/:id/events` (`collection.read`) is a Server-Sent Events stream emitting the run object every second for up to 30 seconds. It needs custom headers, so native `EventSource` cannot be used. It may also fail cross-origin. Prefer polling `GET /collection/runs/:id` every 2–3 seconds until `completed` or `failed`; treat SSE as optional via `fetch` streaming with a polling fallback.
- After completion, refresh dashboard, mentions, analysis status, and usage.

---

## 7. Mentions and analysis

Mention: `{ id, source, canonical_url, title, excerpt, author, published_at, language, country_code, discovery_method ("official"|"rss"|"smart_search"|"apify"), coverage ("full"|"partial"), analysis_status ("pending"|"analyzed"|"unanalysed"|"skipped"), relevant, sentiment, topic, entities[], summary, analyzed_at, analysis_error, bookmarked_at, tags[], corrected_fields[], created_at }`. Most content fields are nullable.

Sentiments: `positive`, `negative`, `neutral`, `mixed`. Null sentiment means pending. For summary visuals you may label neutral/mixed as "Fair" like the PDF report, but keep the four values distinct in filters and corrections.
Languages: `en` English, `ha` Hausa, `pcm` Nigerian Pidgin, `yo` Yoruba, `ig` Igbo, `other` Other.

- `GET /mentions` (`mentions.read`) -> `{ items: Mention[], nextCursor: string|null }`, newest first. Query (all optional): `cursor`, `limit` (1–100, default 20), `from`, `to` (ISO timestamps), `sentiment`, `topic` (1–80, case-insensitive match), `source` (1–40), `discoveryMethod`, `q` (1–200), `bookmarked` (`true`|`false`), `analysisStatus`, `tag` (1–40, lowercase). Keep filters in the URL and reset the cursor when filters change. Use "Load more" or infinite scroll.
- `GET /mentions/:id` (`mentions.read`) -> Mention plus `corrections[{ id, field, previous_value, new_value, user_id, created_at }]`.
- `POST /mentions/:id/bookmark` and `DELETE /mentions/:id/bookmark` (`mentions.write`) -> `{ id, bookmarked_at }`. Bookmarks are workspace-wide.
- `PUT /mentions/:id/tags` (`mentions.write`) `{ tags: string[] (max 20, each 1–40) }` -> `{ id, tags }`. Replaces the full list; tags are lowercased and deduplicated.
- `POST /mentions/:id/corrections` (`mentions.correct`) one or more of `{ sentiment, topic (1–80), relevant (bool), summary (1–600), language }` -> updated Mention. Send only changed fields. Mark fields listed in `corrected_fields` as manually corrected.
- Render mention text as plain text, never HTML. Open `canonical_url` in a new tab with `rel="noopener noreferrer"` and only for http(s) links. Use "Untitled mention" when `title` is null and fall back from `published_at` to `created_at`.
- Visually mute mentions with `relevant === false`.

Analysis:
- `GET /analysis/status` (`analysis.read`) -> `{ configured, analysisModel, briefingModel, pending, analyzed, unanalysed }`.
- `POST /analysis/run` (`analysis.run`) -> `{ processed, ...status }`. Processes up to 10 pending mentions synchronously; use a long timeout. The backend also analyses automatically every minute.
- If `configured` is false, show that AI analysis and briefings are unavailable.

---

## 8. Dashboard and insights

- `GET /dashboard` (`dashboard.read`) -> `{ totals{ mentions, analyzed, pending, bookmarked, relevant }, sentiment[{ sentiment (may be "unanalysed"), count }], topics[{ topic, count }], trend[{ day ("YYYY-MM-DD"), count }], topSources[{ source, count }], recent[{ id, source, canonical_url, title, excerpt, sentiment, topic, published_at, created_at }], lastRun{ id, status, mentions_saved, started_at, finished_at, created_at } | null }`. Totals are all-time; trend is the last 30 days.
- `GET /insights` (`insights.read`) -> `{ totals{ mentions, analyzed, relevant }, sentiment[{sentiment,count}], topics[{topic,count}], languages[{language,count}], sources[{source,count}], authors[{author,count}], discovery[{discovery_method,count}], trend[{day,count}] }`.
- Neither endpoint accepts filters. Fill missing trend days with 0.
- Make chart segments clickable into filtered `/mentions`.
- Dashboard extras: usage meters, recent alerts, analysis progress, "Collect now", and a first-run empty state guiding keyword setup.

---

## 9. Competitors

Competitor: `{ id, name, phrases[], website, enabled, last_collected_at, created_at, updated_at }`.

- `GET /competitors` (`keywords.read`) -> `{ limit, used, competitors: (Competitor & { mentions })[] }`. `used` counts enabled competitors.
- `POST /competitors` (`keywords.write`) `{ name (2–80), phrases? (1–8 items, each 2–80; defaults to name), website? (http(s) URL, max 300, nullable) }` -> Competitor.
- `PATCH /competitors/:id` (`keywords.write`) `{ name?, phrases?, website? (nullable), enabled? }` -> Competitor. No other keys.
- `DELETE /competitors/:id` (`keywords.write`) -> `{ message }`.
- `POST /competitors/:id/collect` (`collection.run`, 202) -> `{ status: "queued", message }`. Background only, 30-minute cooldown per competitor. Enforce the cooldown in the UI from `last_collected_at` and refetch after a delay.
- `GET /competitors/:id/mentions` (`mentions.read`) query `{ sentiment?, source?, limit? (1–100, default 50), offset? }` -> `[{ id, source, url, title, excerpt, author, published_at, analysis_status, relevant, sentiment, topic, summary, created_at }]`. Offset pagination; stop when fewer than `limit` return.
- `GET /competitors/comparison` (`dashboard.read`) query `{ days? (1–365, default 30), source? }` -> `{ days, source, totalMentions, brands[{ id ("self" or competitor id), name, own, mentions, shareOfVoice (%), previousMentions, changePercent|null, sentiment{positive,negative,neutral,mixed}, netSentiment (-100..100 or null), sources[{source, mentions}], topTopics[{topic, mentions}] }], trend[{ day, [brandId]: count }] }`.
- If `limit` is 0, show a locked feature page linking to the Growth plan and competitor add-ons instead of calling comparison.
- Competitor mentions consume the workspace's monthly mention allowance; mention this near the collect action.

---

## 10. Briefings, smart search, alerts

### Briefings
- `GET /briefings` (`briefings.read`) -> latest 50 `[{ id, title, body, period_start, period_end, model, created_at }]`.
- `GET /briefings/:id` -> same plus `input_tokens, output_tokens` (hide technical fields).
- `POST /briefings` (`briefings.write`) `{ days (1–30, default 7) }` -> new briefing. Synchronous AI call over up to 40 recent mentions; uses one `ai_briefings` credit. Long timeout, prevent double clicks, show remaining credits. Render body safely as text with paragraphs.

### Smart search
- `POST /smart-search` (`smart_search.run`) `{ query? (2–200; defaults to up to 5 tracked keywords), sites? (1–3 of "facebook","instagram","tiktok"; default all) }` -> `{ id, status: "completed", provider, mentionsSaved, query, sites }`. Synchronous, up to a minute or more. Results are saved as mentions with `discovery_method = smart_search`; link to `/mentions?discoveryMethod=smart_search`. Uses one `smart_searches` credit.
- `GET /smart-search/runs` (`smart_search.read`) -> latest 50 `[{ id, query, sites[], status ("pending"|"running"|"completed"|"failed"), provider, mentions_saved, error_message, created_at, finished_at }]`.
- `GET /smart-search/runs/:id` -> one run.

### Alerts
- `GET /alerts` (`alerts.read`) -> `[{ id, name, kind, phrase, threshold, email_enabled, in_app_enabled, enabled, created_at, updated_at }]`.
- `POST /alerts` (`alerts.write`) `{ name (2–120), kind: "watched_word"|"negative_spike", phrase? (2–80, required for watched_word), threshold? (1–1000, default 5), emailEnabled? (default true), inAppEnabled? (default true) }` -> alert.
- `PATCH /alerts/:id` (`alerts.write`) `{ name?, phrase?, threshold?, emailEnabled?, inAppEnabled?, enabled? }` -> alert. Kind cannot change. Do not send `phrase` for negative-spike alerts and never send it as null for watched-word alerts.
- `DELETE /alerts/:id` -> `{ message }`. Also deletes its history.
- `GET /alerts/events` (`alerts.read`) -> latest 100 `[{ id, alert_id, mention_id, title, body, created_at }]`.
- `POST /alerts/evaluate` (`alerts.write`) -> `{ fired }`. Runs checks now; the backend also checks every minute.
- Watched word: fires once per mention from the last 2 days containing the phrase. Hide threshold for this kind.
- Negative spike: fires at most daily when negative mentions in the last 24h reach `threshold` and exceed the previous 24h.
- Email alerts go to owners and admins.

---

## 11. Reports and exports

File downloads need auth headers: fetch as a `Blob`, read the filename from `Content-Disposition`, and save with an object URL. For a PDF preview, use the blob URL in an iframe.

### Reports
Report: `{ id, kind ("monthly"), trigger ("manual"|"schedule"|"platform"), period_start, period_end, status ("pending"|"generating"|"completed"|"failed"), error_message, delivered_at, created_at, finished_at }`.
- `GET /reports` (`reports.read`) -> latest 50.
- `GET /reports/:id` -> Report.
- `GET /reports/:id/file` -> PDF, only when `completed`.
- `POST /reports` (`reports.write`) `{ month? ("YYYY-MM", defaults to current month) }` -> Report. Generated during the request; still check `status === "failed"`.
- `GET /reports/settings` (`reports.read`) -> `{ autoMonthlyReports, platformEnabled, schedule }`.
- `PATCH /reports/settings` (`org.update`) `{ autoMonthlyReports }` -> updated settings. If `platformEnabled` is false, explain that automatic reports are paused platform-wide. Automatic reports are emailed to owners and admins.
- The `/reports/:id` page can combine the report metadata, an embedded PDF, and mentions filtered to that period.

### Exports
Export: `{ id, format ("csv"|"xlsx"), status ("pending"|"generating"|"completed"|"failed"), row_count, error_message, created_at, finished_at }`.
- `GET /exports` (`exports.read`) -> latest 50.
- `GET /exports/:id` -> Export.
- `GET /exports/:id/file` -> CSV or XLSX.
- `POST /exports` (`exports.write`) `{ format ("csv"|"xlsx", default csv), sentiment?, source? (1–40), q? (1–200) }` -> Export. Up to 5000 mentions. Columns: id, source, title, excerpt, url, author, published_at, sentiment, topic, language, discovery_method. Uses one `exports` credit.
- Offer "Export" from the mentions page, carrying over only these three filters and saying so if other filters are active.
- Poll any report or export left in `pending` or `generating`.

---

## 12. Plans, subscription, usage

- `GET /plans` (public, works for a marketing pricing page) -> `[{ id, code ("starter"|"growth"|"enterprise"), name, description, monthly_price_kobo, currency, monthly_mentions, search_words, seats, allowed_sources[], check_frequency_minutes, smart_searches_per_month, ai_briefings_per_month, exports_per_month, history_retention_days, competitors }]`. Never hardcode prices or limits.
- `GET /subscription` (`billing.read`) -> `{ id, status ("trialing"|"active"|"past_due"|"canceled"|"expired"), trial_ends_at, current_period_start, current_period_end, cancel_at_period_end, provider ("stub"|"paystack"|"manual"), plan_code, plan_name, monthly_price_kobo, recurring_amount_kobo, currency }`.
- `GET /usage` (`usage.read`) -> `{ periodStart ("YYYY-MM-01"), limits{ monthly_mentions, search_words, seats, smart_searches, ai_briefings, exports, competitors, addons{ [metric]: extra }, allowed_sources[], check_frequency_minutes, history_retention_days }, used{ monthly_mentions, smart_searches, ai_briefings, exports }, costs[{ provider, estimated_cost_usd_micros }] }`.
  - Usage resets each calendar month (UTC). Limits already include add-ons and overrides.
  - Compute `search_words` usage from include keywords, `seats` from members plus pending invitations, and `competitors` from `/competitors`.
  - Do not display `costs` to customers.
  - Show usage meters beside each metered action; warn at 80%.

---

## 13. Billing

Billing tabs: Overview, Add-ons, Invoices, Referrals, Billing details. Non-managers see read-only views.

- `GET /billing/config` (`billing.read`) -> `{ provider ("paystack"|"stub"), configured, mode ("test"|"live"), publicKey, currency }`. Show a test-mode badge when `mode === "test"`. Disable purchases if not configured. Add-ons and coupons need Paystack.
- `POST /billing/checkout` (`billing.manage`) `{ planCode, billingEmail?, couponCode? }` -> checkout result.
- `POST /billing/change-plan` (`billing.manage`) same body and result. Use checkout when there is no active paid plan, change-plan otherwise. Changing plans starts a new full-price monthly payment (no proration); say this before confirming.
- Checkout result: `{ provider, sessionId, reference, checkoutUrl, accessCode, amountKobo, discountKobo, activated? }`. Add-on purchases also include `invoiceId`.
  - If `activated === true` (`provider: "credit"`, fully covered by a coupon), show success immediately and refresh billing data. A fully discounted plan does not auto-renew.
  - Otherwise redirect the window to `checkoutUrl`. Before leaving, store `{ reference, organizationId }` in session/local storage so verification uses the right workspace on return.
  - Alternatively, an inline Paystack popup may resume with `accessCode`, then verify `reference`.
- `POST /billing/verify/:reference` (`billing.manage`) -> `{ reference, status, activated }`. Reference matches `[A-Za-z0-9.=-]{1,100}`. On `/billing/success`, wait for auth restoration, then verify. If `status` is `ongoing`, `pending`, `processing`, or `queued`, retry a few times. Never trust the redirect alone.
- `POST /billing/cancel` (`billing.manage`) -> `{ message }`. Cancels at period end; a trial is cancelled immediately. Require confirmation and explain the consequence.
- `GET /billing/manage-link` (`billing.manage`) -> `{ link }`. Opens Paystack to update the payment method. Offer it only when `subscription.provider === "paystack"`.

### Coupons
- `POST /billing/coupons/validate` (`billing.manage`) `{ code (3–40 of A-Z a-z 0-9 _ -), planCode }` or `{ code, addonCode, units }` -> `{ code, description, discountType ("percent"|"amount"), discountValue (percent or kobo), duration ("once"|"forever"), subtotalKobo, discountKobo, totalKobo, renewalKobo|null }`.
- Show the discount, today's total, and the renewal amount. Revalidate when the plan or units change. Pass the same code as `couponCode`. Each coupon works once per workspace. Limit is 20 validations per 10 minutes, so validate on button press only.

### Add-ons
- `GET /billing/addons/packs` (`billing.read`) -> `[{ id, code, name, description, metric, quantity, price_kobo, currency, billing_type ("one_time"|"monthly"), duration_days (null for monthly) }]`.
- `GET /billing/addons` (`billing.read`) -> `[{ id, organization_id, code, name, metric, quantity, units, renewal_price_kobo, billing_type, auto_renew, status ("active"|"expired"|"revoked"), starts_at, ends_at, renewal_attempts, complimentary }]`.
- `POST /billing/addons` (`billing.manage`) `{ code, units (1–10), couponCode?, billingEmail? }` -> checkout result. Requires an active or trialing subscription.
- `POST /billing/addons/:id/cancel` (`billing.manage`) -> `{ message, endsAt }`. Stops renewal; the allowance lasts until `endsAt`.
- Metrics: `monthly_mentions, search_words, seats, smart_searches, ai_briefings, exports, competitors`.
- Highlight a failed renewal when `renewal_attempts > 0`. Warn that add-ons bought during a trial may outlast the trial.

### Referrals
- `GET /billing/referrals` (`billing.read`) -> `{ enabled, code, link, referrerRewardMonths, referredRewardMonths, referredBy{ status }|null, referrals[{ id, organization_name, status ("pending"|"rewarded"|"rejected"), rewarded_at, created_at }], rewards[{ id, months, status ("available"|"applying"|"applied"|"void"), applied_at, created_at }] }`.
- `POST /billing/referrals/apply` (`billing.manage`) `{ code }` -> `{ message }`. Only once and only before the first payment. Hide the form when `referredBy` exists or a paid invoice exists.
- Provide copy and share actions for the code and link. Rewards extend an active subscription automatically after the referred workspace's first paid plan payment. If `enabled` is false, show that the programme is paused.

### Billing profile
- `GET /billing/profile` (`billing.read`) -> `{ billing_name, billing_address, billing_tax_id, usage_emails }`.
- `PATCH /billing/profile` (`billing.manage`) `{ billingName? (max 120, nullable), billingAddress? (max 300, nullable), billingTaxId? (max 60, nullable), usageEmails? (bool) }` -> updated profile. Rejects unknown keys. These details appear on future receipts.

### Invoices and receipts
- `GET /billing/invoices` (`billing.read`) -> `[{ id, number (null until paid), kind ("subscription"|"renewal"|"addon"|"manual"), description, amount_kobo, subtotal_kobo, discount_kobo, tax_kobo, coupon_code, payment_method, currency, status ("draft"|"open"|"paid"|"void"), provider, provider_invoice_id, period_start, period_end, paid_at, created_at, pdf_url }]`. Focus on paid items; put open and void attempts in a secondary filter. Offer "Check payment" on open Paystack invoices via `POST /billing/verify/:provider_invoice_id`.
- `GET /billing/invoices/:id` (`billing.read`) -> `{ id, kind, number, status, issuedAt, seller{ name, address, email, phone, registration, taxId }, buyer{ name, email, address, taxId }, lines[{ description, amountKobo }], periodStart, periodEnd, subtotalKobo, discountKobo, couponCode, taxKobo, taxRateBps, totalKobo, currency, paymentReference, paymentMethod }`. VAT is already included in the total; `taxRateBps` 750 means 7.5%.
- `GET /billing/invoices/:id/pdf` (`billing.read`) -> PDF download (authenticated blob).
- `POST /billing/invoices/:id/email` (`billing.manage`) -> `{ message }`. Emails a copy to owners, admins, and the billing email. Limited to once per 5 minutes; unavailable for void invoices.

---

## 14. Design system

Follow the brand guide `MyDigitalToma brand and system design.pdf` and the sample report. Logos and favicons are in the `Brand Identity` folder of the backend repository.

- Name: **MyDigitalToma** everywhere. Some backend messages say "MyDigitalTome"; normalise that in displayed copy.
- Colours: ink `#0E1B33`, blue `#2747D9`, amber `#F5A524`, paper `#F7F6F2`, slate `#5B6478`, line `#E4E1D8`, white cards.
- Sentiment: positive `#0F7B55`, negative `#C2362B`, fair/neutral `#8F5B00`, pending `#5B6478`. Never rely on colour alone.
- Supporting tones: body `#22304A`, soft `#3D4A63`, tint `#EEF2FD`, mist `#F6F8FD`, rule `#D6DDEE`.
- Dark mode: background `#0A1222`, card `#131F38`, accent `#8CA2FF`, text `#EEF0F6`.
- Fonts: Sora for headings, Outfit for body, Noto Sans as fallback for the ₦ sign and Nigerian characters.
- Icons: rounded outline icons inside soft rounded square tiles.
- Signature pattern: a dark gradient (`#0E1B33` -> `#14254A` -> `#1F3AA8`) with a faint grid and concentric rings. Use it on auth screens, onboarding, and a few hero panels.

UX requirements:
- Responsive from mobile to desktop, with a collapsible sidebar.
- Accessible: keyboard navigation, focus states, labels, WCAG AA contrast.
- Every screen has loading skeletons, a helpful empty state, and an error state with retry.
- Confirm destructive actions. Use toasts for results. Disable submits while pending.
- Mirror backend validation rules on the client.
- Keep raw technical errors (provider names, env var names) out of primary copy; put them behind a "Details" toggle if needed.

---

## 15. Known backend limitations

Design around these and do not build UI that pretends they work:
- `POST /invitations/accept` always treats the request as a new account. Someone who already has an account gets 409 `Sign in to accept this invitation`. Show a clear message.
- There is no endpoint to edit the user's name or email, upload avatars or logos, transfer ownership, leave a workspace as a non-admin, or delete a single workspace.
- `null` does not clear `website`/`industry` on `/organizations/current` or `language`/`countryCode` on `/keywords/:id`. Omit unchanged fields.
- A malformed id in many routes returns a 5xx. Check that route ids are valid UUIDs before calling the API, and show a not-found page otherwise.
- Duplicate keywords or RSS feeds, and invalid RSS URLs, can return a 5xx. Check for duplicates on the client and show a friendly error.
- There is no public endpoint for trial length or referral availability, and no endpoint to list corrections across mentions.
- There are no bulk mention actions, saved views, or tags catalogue. Suggest tags from mentions already loaded.
- Dashboard and insights accept no date range.
- Mentions do not include media images or engagement numbers.
- There is no resume-subscription endpoint; renewing means a new checkout.
- Changing a password does not revoke other sessions; offer "Sign out of all devices".
- Lists other than mentions and competitor mentions are capped by the server and have no pagination.

---

## 16. Delivery expectations

1. Set up the project, design tokens, typed API client, and models for every response above.
2. Build auth, session refresh, the workspace shell, and permission gating.
3. Build onboarding, dashboard, mentions, keywords, sources, and collection.
4. Build insights, analysis, competitors, briefings, smart search, and alerts.
5. Build reports, exports, notifications, and team/settings/account pages.
6. Build billing end to end.
7. Add tests for token refresh, permission gating, and the payment return flow. Verify the app builds and lints cleanly.
8. Provide a README explaining `API_URL` configuration and deployment, and a checklist mapping each endpoint above to the screen that uses it.

Do not finish with screens that silently do nothing. If an endpoint cannot be wired, list it explicitly.

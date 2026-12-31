# Decisions

Where `docs/brief.md`, `docs/brand.pdf` and the product prompt disagree, this file records what was chosen and why.

## Product behaviour

1. **Guide mockups.** The screens in the brand guide are visual direction with sample data. The brief decides what works.
2. **Facebook and Instagram.** Both are built fully and never labelled "Coming later". Each source shows its live API status, or a locked state when `usage.limits.allowed_sources` excludes it.
3. **Keyword types.** "Track" (`include`) and "Exclude" (`exclude`) replace the guide's Primary and Secondary.
4. **Payments.** Billing follows `GET /billing/config`. Paystack checkout is live, with a test badge when `mode` is `test`.
5. **Insights and briefings.** Insights use only `GET /insights`. Briefings render the returned text. No structured recommendations, drivers or recurring words.
6. **Super admin.** No `/platform/*` pages.
7. **Plans.** Prices and limits always come from `GET /plans`.
8. **Voice.** The guide's voice is preferred: "Search for mentions", "Found by search", "Not set up yet".
9. **Website attribution.** `ref` on `/signup` is a referral code, and an invalid one fails signup. Website links use a separate `src` parameter for attribution and pass `ref` only when the visitor arrived with one.
10. **Insights drill-down.** `/mentions` has no language or author filter. Those segments open a text search (`q`) and say so. Pending or unanalysed sentiment maps to `analysisStatus`. A grouped "Fair" segment offers Neutral or Mixed.
11. **Dashboard sparklines.** Only the overall 30-day trend exists, so only the mentions metric has a sparkline. Other metrics show proportions.
12. **No date ranges on Dashboard or Insights.** Neither endpoint accepts filters.
13. **Competitor detail.** There is no single-competitor endpoint. The page combines `GET /competitors`, comparison data and competitor mentions.
14. **Seat counts for viewers.** Viewers cannot read invitations, so their seat meter counts members only and says so.
15. **Mixed permissions.** Every action is gated by its own permission, for example `dashboard.read` for competitor comparison and `org.update` for automatic reports.
16. **Exporting from Mentions.** Only sentiment, source and search carry over, and the UI says so when other filters are active.
17. **Links from the API.** Notification `metadata.url` can be null or use an older domain, so only its path and query are followed. Payment redirects are limited to Paystack or the local stub checkout.
18. **Plan display.** Enterprise is a priced plan like the others. The `smart_search` entry in `allowed_sources` is not shown as a source; smart search availability follows its credit limit.
19. **Briefings copy.** Briefings are generated on demand for 1 to 30 days, so the website does not promise a fixed weekly schedule.
20. **Discovery labels.** `smart_search` and `apify` appear as "Found by search". The filter keeps every value with a friendly, distinct label and hides provider names.
21. **Sidebar.** The brief's five groups replace the guide's six navigation items. Mobile tabs follow the guide: Overview, Mentions, Insights and More.
22. **Screen states.** Loading, empty, error and offline apply everywhere. No-permission, plan-locked and paused apply where role, quota or suspension affects the screen.
23. **Component states.** Components implement each of default, hover, focus, active, disabled, loading and error where that state has meaning.

## Architecture and delivery

24. **Design gate.** The phase 2 design was approved, so the separate home and dashboard preview was skipped and work continued into phases 3 and 4.
25. **Health checks.** `/health` and `/ready` are on the API root. A failure is retried before the outage banner appears.
26. **API proxy.** The customer app and admin console call `/api/v1`, `/health` and `/ready` on their own origin. Vite does this in development, and Vercel rewrites do it in production, so the refresh cookie stays first-party while `COOKIE_SAMESITE` is `lax`.
27. **Credentials.** The app sends `credentials: "include"`. The website's public `GET /plans` request is sent without cookies.
28. **Website pricing.** Pricing is prerendered from `GET /plans` and refreshed in the browser. If neither works, a retry is shown; sample prices are never substituted.
29. **Hosting.** The website, customer app and admin console are three Vercel projects from this repository, with root directories `apps/web`, `apps/app` and `apps/admin`. Local ports stay for development. In production the customer app and admin console proxy `/api` so the refresh cookie stays first-party. The repository lives on GitHub and CI runs on GitHub Actions.
30. **Gallery.** The component gallery is a development tool in `packages/ui/gallery` and is not deployed.
31. **Analytics and monitoring.** Provider-neutral hooks only. No third-party service is added.
32. **TikTok.** Advertised on the website as available through smart search.
33. **About page.** Founder Ramadan Yusuf and Co-founder/CTO Musa Abdulkadir.
34. **Placeholders.** Legal company name, address, registration number and social links remain placeholders.

## Design

35. **Line colours.** `rule` (#D6DDEE) borders surfaces and controls; the warmer `line` (#E4E1D8) divides sections on paper.
36. **Dark sentiment.** The brand sentiment colours are about 3:1 on dark cards, so dark mode uses lighter versions of the same hues. Light chips use faint tints to hold 4.5:1.
37. **Accent contrast.** On the dark accent (#8CA2FF), labels use ink. Text on ink panels uses the dark palette with lifted muted text so it passes across the full gradient.
38. **Overlays.** Dialog, drawer and sheet frames are glass. The body inside is solid so forms and long text stay readable.
39. **Touch targets.** Controls are at least 44 px on touch screens, including in compact density.
40. **Fonts.** Sora and Outfit are subset to Latin. Noto Sans ships as a small subset for Nigerian characters and ₦ and downloads only when those characters appear.

## App foundation

41. **Session storage.** The access token and CSRF token stay in memory. Refreshing is serialised across tabs with the Web Locks API, and the new token is shared over a BroadcastChannel. Local storage holds only a generation counter.
42. **Development mocks.** `VITE_API_MOCKS=true` serves a sample backend in the Vite dev server. The mock code is excluded from production builds.
43. **Route table.** Every app route and its permission is declared in one table, which drives navigation, breadcrumbs and notification links.

## Monitoring and intelligence

44. **Full-screen routes.** Onboarding lives at `/onboarding` and the dashboard presentation view at `/present`. Both sit outside the app shell. Owners and admins of a workspace that has not finished setup are sent to onboarding.
45. **Collection progress.** A running search follows the event stream and polls every few seconds as a fallback. Starting another search within 30 minutes of the last one asks for confirmation.
46. **Onboarding plan choice.** Choosing a plan during setup finishes onboarding and opens checkout. Coupons and billing email are offered on the billing page.
47. **Analysis.** Analysis progress and "Analyse now" sit on the dashboard.

## Workspace and billing

48. **Report months.** The month picker offers the current UTC month and the 23 before it, matching how the backend reads `month`.
49. **Two-factor QR code.** The code is drawn in the browser from the setup link, so the secret is never sent to a third-party image service or stored.
50. **Checkout confirmation.** Plan and add-on purchases open a confirmation dialog with the billing email, coupon and charges. If the selection changes after a coupon is applied, the customer checks the coupon again with a button, which respects the validation limit.
51. **Renewing.** Manually granted plans and plans set to end can be renewed through a new checkout. `/billing?plan=<code>` reopens checkout for that plan.
52. **Mock checkout.** The development backend reports Paystack so coupons and add-ons can be tried, and sends checkout to the simulated checkout page. `SAVE20` and `FREE100` are its sample coupons.

## Admin console

53. **Separate app.** The staff console is `apps/admin` on port 5174. Admin endpoints are exported only from `@mdt/api/platform`, so they stay out of the customer bundle.
54. **Shared app components.** Panels, page states, navigation and lazy charts moved from `apps/app` into `@mdt/ui/app`. Both apps import them from there.
55. **Configurable API client.** `ApiClient` accepts refresh and logout paths, a default auth mode, a session name and a per-request bearer token. The defaults keep the customer app unchanged. The admin client uses `mdt-admin-session` names and never sends `X-Organization-Id`.
56. **Endpoint table.** Each admin endpoint declares its permission, body schema, accepted filters and timeout. Queries for endpoints the role cannot use are never sent, and request bodies are validated against strict schemas before sending.
57. **Admin forms.** Writes go through one confirmation dialog. Money is entered in naira and sent in kobo, and date-time inputs are read as Lagos time and sent as UTC.
58. **Pagination.** Lists without a total request one extra row to learn whether another page exists. Filters and the page number live in the URL.
59. **Latest-200 lists.** Search endpoints back the workspace, user and audit pages. The latest-200 workspace and user lists resolve names for ids, and the latest audit entries feed recent activity on the dashboard.
60. **Support access.** Support staff see a countdown for their grant. Workspace data is hidden when it expires, and the audited snapshot loads only when opened.

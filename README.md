# MyDigitalToma

Frontend for MyDigitalToma, “Every mention, on record.”

| Path | Purpose |
| --- | --- |
| `apps/web` | Public website (Next.js, static export) |
| `apps/app` | Customer app (React, Vite) |
| `apps/admin` | Staff admin console (React, Vite) |
| `packages/ui` | Design tokens, themes, components and motion |
| `packages/api` | API client and schemas |

## Setup

Requires Node 22 or later and pnpm 10.

```sh
pnpm install
cp apps/app/.env.example apps/app/.env.local
cp apps/admin/.env.example apps/admin/.env.local
cp apps/web/.env.example apps/web/.env.local
pnpm dev       # website at http://localhost:3000, app at http://localhost:5173 and admin at http://localhost:5174
pnpm dev:web   # website only
pnpm dev:app   # app only
pnpm dev:admin # admin console only
pnpm gallery   # design system at http://localhost:5180
```

Environment variables are described in each app's `.env.example`. Decisions are logged in `docs/decisions.md`.

## Checks

```sh
pnpm check                        # typecheck, lint, tests and build
pnpm check typecheck test         # only some steps
pnpm check test --only=app+api    # only some projects
```

## Sample data in development

Set `VITE_API_MOCKS=true` in `apps/app/.env.local` (or a `.env` at the repository root) to run the app against a sample backend. Sign in with any email and the password `Password12345`. An email starting with `totp` asks for the two-factor code `123456`. Sample handlers are left out of production builds.

For the admin console, set `VITE_API_MOCKS=true` in `apps/admin/.env.local` and sign in as `super@example.com`, `support@example.com` or `finance@example.com` with `Password12345` and the code `123456`. `new@example.com` goes through two-factor setup.

## Admin console

`apps/admin` is a separate app for staff. Its endpoints live in `packages/api/src/platform` and are imported from `@mdt/api/platform`. Every page is marked `noindex, nofollow`, and neither the website nor the customer app links to it. Add the admin origin to the backend's `CORS_ORIGINS` so staff sign-in and refresh work.

## Deploy on Vercel

Local ports are only for development. On Vercel, create three projects from this repository. Each project has its own URL.

| Project | Root Directory | Framework |
| --- | --- | --- |
| Public website | `apps/web` | Next.js |
| Customer app | `apps/app` | Vite |
| Admin console | `apps/admin` | Vite |

Leave the install and build commands from each app's `vercel.json`. The customer app and the admin console proxy `/api`, `/health` and `/ready` to the API, so the refresh cookie stays first-party.

Set these environment variables before the production build:

Website (`apps/web`):

- `NEXT_PUBLIC_SITE_URL` — the website URL
- `NEXT_PUBLIC_APP_URL` — the customer app URL
- `NEXT_PUBLIC_API_URL` — `https://mydigitaltoma-app-qlv8u.ondigitalocean.app/api/v1`
- `NEXT_PUBLIC_SUPPORT_EMAIL`

Customer app (`apps/app`):

- `VITE_API_URL=/api/v1`
- `VITE_WEBSITE_URL` — the website URL
- `VITE_APP_URL` — the customer app URL
- `VITE_SUPPORT_EMAIL`
- `VITE_API_MOCKS=false`

Admin console (`apps/admin`):

- `VITE_API_URL=/api/v1`
- `VITE_APP_URL` — the customer app URL
- `VITE_API_MOCKS=false`

The first production URLs are:

- Website: `https://mydigitaltoma.vercel.app`
- Customer app: `https://mydigitaltoma-app.vercel.app`
- Admin console: `https://mydigitaltoma-admin.vercel.app`

Add those three origins to the backend `CORS_ORIGINS` and set `APP_URL` to the customer app URL. The website loads plans from the API in the browser, so pricing stays on the retry state until the website origin is allowed. Email links such as verify and reset use `APP_URL`.

## Placeholders still to fill

- Legal company name
- Registered address
- Registration number
- Social links
- The `mydigitaltoma.com` domains, once you are ready to attach them to the Vercel projects
# MyDigitalToma-Web

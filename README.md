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

## Placeholders still to fill

- Legal company name
- Registered address
- Registration number
- Social links
- The `mydigitaltoma.com` domains
# MyDigitalToma-Web

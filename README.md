# MyDigitalToma

Frontend for MyDigitalToma, “Every mention, on record.”

| Path | Purpose |
| --- | --- |
| `apps/web` | Public website (Next.js, static export) |
| `apps/app` | Customer app (React, Vite) |
| `packages/ui` | Design tokens, themes, components and motion |
| `packages/api` | API client and schemas |

## Setup

Requires Node 22 or later and pnpm 10.

```sh
pnpm install
cp apps/app/.env.example apps/app/.env.local
cp apps/web/.env.example apps/web/.env.local
pnpm dev       # website at http://localhost:3000 and app at http://localhost:5173
pnpm dev:web   # website only
pnpm dev:app   # app only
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

## Placeholders still to fill

- Legal company name
- Registered address
- Registration number
- Social links
- The `mydigitaltoma.com` domains
# MyDigitalToma-Web

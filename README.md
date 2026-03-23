# Bombers Bar

Community website for [Bombers Bar](https://bombers-bar.org/), an NPSI (Not Purple Shoot It) group in EVE Online known for stealth bomber fleets and coordinated bombing runs.

Built by Kirk of [EC Trade](https://edencom.net/).

> This is the open-source release of the production site. Published as-is for reference.

## What it does

**Public pages** -- upcoming fleet calendar, active doctrines, FC feedback and application forms, community resources.

**Authenticated features** (role-based access for FCs, council, admins):

- **Fleet management** -- schedule fleets, attach doctrines, track participants, generate MOTDs
- **Ship Replacement Program (SRP)** -- submit loss claims with killmail data, automated fleet proximity matching, approval/payment workflow
- **Wallet tracking** -- corporation wallet journal across 7 divisions, linked to SRP payouts
- **Fleet Commander directory** -- FC profiles, ranks (SFC/JFC/FC/Support), alt tracking, application review
- **Doctrines** -- ship fitting templates organized by fleet type
- **Bombing intel** -- target intelligence submission
- **Mail processing** -- automated ingestion of in-game ESI mail for SRP workflows
- **Ban management** -- character, corporation, and alliance bans across multiple scopes
- **Resources** -- markdown-based knowledge base with public and FC-only sections
- **System admin** -- ESI health monitoring, database pool status, configuration

## Tech stack

- **Framework**: Next.js 16 / React 19 / TypeScript 5
- **Styling**: Tailwind CSS 4
- **Database**: PostgreSQL via `pg` (node-postgres)
- **State**: TanStack React Query 5, Zustand 5
- **Auth**: JWT sessions with role-based access control
- **Testing**: Vitest
- **Deployment**: Vercel

## External APIs

**EVE Online ESI** -- character auth, mail, wallet journal, ship/universe data, server status. Register your own apps at [developers.eveonline.com](https://developers.eveonline.com). CCP image URLs (`images.evetech.net`) are used for portraits, ship renders, and icons with no key required. Two separate ESI apps are needed:

- **User login** -- scopes: `publicData`
- **Mailer service account** (automated mail and wallet sync) -- scopes: `publicData`, `esi-mail.read_mail.v1`, `esi-mail.send_mail.v1`, `esi-wallet.read_corporation_wallets.v1`

**zKillboard** -- called on-demand when processing SRP claims. Fetches the killmail hash (if the pilot submitted a zKillboard URL) and drop value data for enrichment. No API key required, no polling.

**EC Trade** ([edencom.net](https://edencom.net)) -- killmail proximity API. Given a killmail, returns nearby kills within a time and space window. The SRP system uses this to match a pilot's loss to a Bombers Bar fleet. Requires `ECTRADE_API_KEY`. EC Trade API keys are for Bombers Bar's production use and won't be issued to third parties. Without the key, SRP proximity matching is skipped gracefully.

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+

### Install

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` with your values. See `.env.example` for the full list of required and optional environment variables.

### Database

Create a PostgreSQL database and run `schema.sql` to set up the `bb` schema and all 16 tables:

```bash
psql -h localhost -U your_user -d your_database -f schema.sql
```

Set `DATABASE_URL` in `.env.local` to your connection string:

```
DATABASE_URL=postgres://user:password@host:5432/database
```

### Run

```bash
npm run dev
```

### Test

```bash
npm test
```

Tests run without a database connection by default. Database-dependent tests require `DATABASE_URL` to be set.

## Project structure

```
app/            Next.js pages and API routes
  api/          Backend endpoints (admin, auth, cron, public)
components/     React UI components
hooks/          Custom React hooks
lib/            Shared logic
  auth/         JWT, sessions, permissions
  config/       Environment validation
  esi/          EVE Online ESI client
  mail/         Mail processing
  queries/      Database queries
providers/      React context providers
stores/         Zustand state stores
types/          TypeScript definitions
```

## License

[MIT](LICENSE)

## CCP copyright notice

EVE Online and all related assets are property of CCP hf. This project uses EVE Online data and images under the [EVE Online Third-Party Developer License Agreement](https://developers.eveonline.com/license-agreement).

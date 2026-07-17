# Sunday League Live ⚽

A live match tracker and admin panel for the Talksport Sunday League — manage competitions, teams, players, and matches, and record live match events (goals, cards, substitutions) in real time.

**Live site:** https://talksport-league.netlify.app

## Features

- **Public pages** — dashboard, standings, live matches, match details, and competition history
- **Admin panel** (`/admin`, auth-protected)
  - Full competition CRUD — create, rename, and delete competitions (with cascading cleanup of related teams/players/matches/events)
  - Team and player management, scoped to the active competition
  - Match creation (league and cup, with round/leg support for knockout stages)
  - Live match controls — start, pause, and finish matches
  - Event recording — goals (with optional assist), cards, and substitutions, with automatic score updates
- Data scoped per competition, so past seasons never mix with the current one

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **UI:** shadcn/ui (Radix primitives), Tailwind CSS, lucide-react icons
- **Data & state:** TanStack Query (React Query)
- **Backend:** Supabase (Postgres, Auth, Row Level Security)
- **Hosting:** Netlify

## Getting Started

### Prerequisites

- Node.js 18+
- A Supabase project (see [Database Setup](#database-setup))

### Installation

```bash
git clone https://github.com/<your-username>/sunday-league-live.git
cd sunday-league-live
npm install
```

### Environment Variables

Create a `.env` file in the project root:

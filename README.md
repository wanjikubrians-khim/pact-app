# Pact

Personal financial discipline, cashflow ledger, zero-based payday reset, active debt wipeout, and tiered vision board.

Built mobile-first as an installable Progressive Web App (PWA) for iOS and Android, designed to Apple Human Interface Guidelines standards for future native App Store packaging.

## Architecture

- **Framework:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Backend & Auth:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`) with strict Row Level Security
- **Standalone & Synk-Compatible:**
  - Connect Pact to the same Supabase project as Synk so one account signs into both apps via shared `auth.users` and `public.profiles`.
  - All Pact tables are isolated under the `pact_*` prefix with zero hard dependencies on Synk tables — either app operates completely standalone.
  - Optional Synk Wishlist Bridge (`public.get_synk_wishlist_bridge()`) safely checks for `public.wishlist_items` and degrades cleanly when Synk is not present.
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`) runs `typecheck`, `lint`, `test`, and `next build` automatically on pushes and pull requests to `main` and `dev`.

## Core Modules

1. **Pulse:** Cash-in-hand overview, automatic Survival Mode with daily safe-to-spend ceiling, outflow composition (isolating unplanned shocks from baseline essentials), and active Discipline Pacts.
2. **Ledger:** Fast inflow/outflow logging with classification tagging (`Essential`, `Tier Upgrade`, `Unplanned Shock`, `Family`, `Growth`, `Vault`, `Debt Repayment`, `Flex`), search, and filters.
3. **Payday Reset:** Zero-based priority allocator (`P1` through `P5`) with 100% balance enforcement, lock/unlock controls, and automatic line-item ceiling variance detection.
4. **Debt Wipeout:** Creditor and overdraft tracker that pins daily-fee facilities (such as Fuliza) to the top, supports partial or full payoffs, and automatically logs repayments to the ledger.
5. **Vision Board:** Tiered capital milestones (`Tier 1`–`Tier 4`) with funding progress, deferred/achieved lifecycle states, and optional Synk wishlist import.

## Branches

- `main` — Production release branch
- `dev` — Active integration and feature development branch

## Setup

1. Copy `.env.example` to `.env.local` and configure your Supabase project URL and publishable key:
   ```bash
   cp .env.example .env.local
   ```
2. Push database migrations using the Supabase CLI:
   ```bash
   supabase db push --include-all
   ```
3. Push to `dev` or `main` to trigger GitHub Actions verification (`typecheck`, `lint`, `test`, `build`).

## Mobile Installation (PWA)

- **iPhone (Safari):** Open the deployed URL -> tap **Share** -> **Add to Home Screen**.
- **Android (Chrome):** Open the deployed URL -> tap menu -> **Install App**.

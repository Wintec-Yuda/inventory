# Gudangku — inventory management demo

A multi-warehouse inventory app with an append-only stock ledger, approval workflow, stock counts, low-stock alerts and an audit trail. Built as a portfolio project: open the live demo, pick a role, and try it — no sign-up.

**Live demo:** _coming soon_ · data resets every night at 00:00 WIB

![Next.js](https://img.shields.io/badge/Next.js_15-black?logo=next.js) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black) ![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)

## Try it

| Role | What to try |
|---|---|
| **Staff** | Record a stock-out above 50 units — it waits for approval. Try taking more than is in stock: the database refuses it. |
| **Manager** | Open **Approvals**, approve one request and reject another with a reason. The requester is notified. |
| **Admin** | Add a product or supplier, then see the before/after values in the **Audit log**. Export CSV. |

Switch roles any time from the top-right menu.

## Features

- **Dashboard** — stock value, low-stock count, pending approvals, 30-day movement chart, top outgoing products, value per warehouse
- **Products** — live stock per warehouse, search and filters, CSV export, archive instead of delete
- **Stock card** — every movement of a product with a running balance, per warehouse or across all
- **Transactions** — stock in (with unit cost), stock out, transfers between warehouses, stock counts
- **Approvals** — stock-outs above 50 units and every stock count need a manager; nobody can approve their own request
- **Notifications** — approval requests, approval results, products dropping below minimum stock
- **Master data** — products, categories, suppliers, warehouses (admin only)
- **Audit log** — who changed what and when, with field-level before/after values
- **Responsive** — usable on a phone in the warehouse

## How stock stays correct

Stock is never a number that gets edited. It is the sum of an append-only ledger (`stock_movements`), exposed through the `stock_levels` view.

All posting goes through one Postgres function, `post_transaction(transaction_id, actor_id)` ([drizzle/0001_stock_logic.sql](drizzle/0001_stock_logic.sql)), which runs in a single database transaction:

1. **Locks** every product × warehouse pair the transaction touches with `pg_advisory_xact_lock`, always in the same order to avoid deadlocks. Stock is a sum over many rows, so there is no single row to `SELECT … FOR UPDATE`.
2. **Checks** the available quantity *after* taking the lock and raises `INSUFFICIENT_STOCK` if it is short. Everything rolls back, so a failed request leaves nothing behind.
3. **Writes** the movements: one row for in/out, two for a transfer (−source, +destination), and the difference between counted and system quantity for a stock count.
4. **Values** outgoing stock at the moving-average cost. Ledger costs keep 6 decimals: rounding to cents would leave a few rupiah of value behind when stock hits zero and skew the next average (a test caught this).

The test suite races 8 concurrent stock-outs for the same 10 units and checks that exactly 3 succeed and stock never goes negative.

## Tech stack

- **Next.js 15** (App Router, Server Components, Server Actions), **React 19**, **TypeScript**
- **PostgreSQL** — Supabase in production, Docker locally
- **Drizzle ORM** with SQL migrations; business-critical logic in a plpgsql function
- **Tailwind CSS 4**, **shadcn/ui** on Base UI, **Recharts**, **Zod**
- **Vitest** integration tests against a real Postgres
- **Vercel** hosting + Vercel Cron for the nightly demo reset

## Run locally

Requires Node 20+ and Docker.

```bash
cp .env.example .env.local     # then set CRON_SECRET to any random string
npm install
npm run db:up                  # Postgres 17 on localhost:54329
npm run db:reset               # migrate + seed 90 days of history
npm run dev
```

Open http://localhost:3000 and pick a role.

```bash
npm test                       # creates a separate inventory_test database
npm run typecheck
```

## Deploy (Supabase + Vercel)

1. Create a Supabase project (region: Singapore). Copy the **Session pooler** connection string (port 5432). The direct host is IPv6-only and the transaction pooler (6543) hangs on pipelined queries.
2. Run migrations and the seed against it once:
   ```bash
   DATABASE_URL="postgres://…:5432/postgres" npx drizzle-kit migrate
   DATABASE_URL="postgres://…:5432/postgres" npx tsx scripts/seed.ts
   ```
3. Import the repo in Vercel and set `DATABASE_URL` and `CRON_SECRET`.
4. [vercel.json](vercel.json) schedules `GET /api/cron/reset` at 17:00 UTC (00:00 WIB). Vercel sends `Authorization: Bearer $CRON_SECRET`; the route rejects anything else.

## Project structure

```
drizzle/                     SQL migrations (0001 = stock logic: view, numbering, post_transaction)
scripts/seed.ts              CLI wrapper around the demo reset
src/app/(app)/               dashboard, products, transactions, approvals, master data, audit
src/app/api/                 CSV export, nightly cron reset
src/server/transactions.ts   create / approve / reject workflow (framework-independent, tested)
src/server/queries/          read models for pages
src/server/seed/             deterministic 90-day history generator
tests/                       Vitest: rules + ledger integration and concurrency tests
docs/DESIGN.md               design decisions (Indonesian)
```

## Notes

- Authentication is deliberately a demo: the cookie only holds which of the three demo users you are. There are no passwords and no personal data.
- All company, supplier and person names are fictional.

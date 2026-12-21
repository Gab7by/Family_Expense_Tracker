# Family Expense Tracker: Design & Build Plan

## Context
The family wants one shared expense record. Any member logs a purchase from their phone in seconds (GH₵, Ghana time). Everyone sees the same dashboard, daily/weekly/monthly reports, filtered history, per-member breakdown and downloads. The repo (`Family_Expense_Tracker`) is empty, with no code and no commits, so this is a new build. The user has a Vercel account and a Supabase connection to deploy to.

**Decisions from the user:**
- **No login for anyone.** Whoever has the web address can use the whole app: add, view, edit and delete expenses, and manage members, categories and budgets.
- Each person picks their name once on their phone ("Who's recording?"), and that name is saved as **Recorded by**.
- **Anyone can edit or delete any expense.**
- Weeks start on **Monday**.
- **Simple monthly budgets per category are in v1.**

Because there is no login, this is a **single-family app**: one deployment holds one family's data. The original spec's "can't see another family's records" and "only authorised users edit" points are dropped by this decision.

## Approaches considered
1. **Next.js + Supabase Postgres on Vercel (chosen).** One TypeScript codebase. A free managed database with point-in-time safety, and free hosting on accounts the user already has. It can be installed on phones as a web app (PWA). All database access goes through the server, so the database key never reaches the browser.
2. A static single-page app with data in Google Sheets. It costs nothing, but it's slow and fragile. Sheets also has no constraints, so double-counting and bad amounts are easy to create. Rejected.
3. A traditional server (Express or Django) with its own database. More to host, secure and back up. Not justified here.

## Stack
- Next.js 15 (App Router, TypeScript, Server Actions)
- Tailwind CSS + shadcn/ui, with `next-themes` for light and dark mode
- Supabase Postgres, accessed only from server code with the service-role key. No Supabase Auth.
- Recharts for charts
- `date-fns` + `@date-fns/tz` for dates, pinned to `Africa/Accra`
- Zod for validation
- Exports: `exceljs` (Excel), hand-built CSV, `jspdf` + `jspdf-autotable` (PDF)
- Vitest for tests
- A PWA manifest so it installs from the browser

## "Who's recording?" (no login)
- On first visit the phone shows a grid of family member names. Tapping one stores that member's id in a long-lived cookie.
- The header shows "Recording as Ama · change", so anyone can switch name at any time.
- New expenses get `recorded_by` from that choice. Edits store `updated_by` from it too, so the history shows who last changed an entry.
- If no members exist yet, the first visit opens a short **Get started** screen: family name, then add the first few member names.

## Protecting the data (without login)
- **Deletes are reversible.** Deleting an expense marks it as deleted (soft delete) instead of erasing it. Deleted expenses drop out of every total and chart, and stay in Settings → **Recently deleted** for 30 days, where anyone can restore them.
- **The site is kept out of search engines** (`noindex` plus `robots.txt`), so it only spreads by people sharing the address. Share the Vercel address only within the family.
- **The database isn't exposed.** The browser never talks to Supabase directly, so having the web address doesn't give access to the raw database.
- **Backups:** Settings → **Download full backup** saves an Excel file of all expenses. The Supabase free plan has no automatic backups (those come with Pro, about $25/month).
- Note: if the address leaks outside the family, anyone holding it can see and change the records. A shared family password can be added later without restructuring the app.

## Database (`supabase/migrations/`)
- `family_settings` (one row): family name, currency `'GHS'`, timezone `'Africa/Accra'`.
- `members`: id, display_name (unique), color, active, sort_order, created_at.
  - Removing a member who has expenses only hides them from the picker, so their history stays.
- `categories`: id, name (unique), color, icon, sort_order, archived.
  - Seeded with the 15 categories from the spec.
  - A category that expenses already use is archived, not deleted.
- `expenses`:
  - id, description, `amount_pesewas bigint check (> 0)`, category_id, `expense_date date` (Accra calendar day)
  - recorded_by → members, purchased_by → members (nullable, "who it was for / who bought it"), notes
  - created_at, updated_at, updated_by, `deleted_at` (nullable)
  - `client_request_id uuid unique`: a save retried after a dropped connection can never create a duplicate.
- `budgets`: category_id (unique), monthly_limit_pesewas.
- Indexes on `expense_date`, `category_id` and `recorded_by`, all partial on `deleted_at is null`.

**Money is stored as whole pesewas (integers).** No floating-point rounding, so totals are exact.

## Date & report logic: `src/lib/` (pure, unit-tested)
- `money.ts`: parse "12.50" into 1250 pesewas, and format as `GH₵1,250.00`.
- `periods.ts`: today, Monday–Sunday week, calendar month and custom ranges. All are computed in Africa/Accra and returned as inclusive `[from, to]` dates, with previous/next navigation.
- `aggregate.ts`: total, by category, by day, by week of month, by member, top categories, budget vs actual, and a 6-month comparison.
- Server code fetches non-deleted expenses for a range in one query (a few thousand rows a year at family scale) and runs these functions on the result. The all-time total uses a SQL `sum`.

## Screens
Navigation: on mobile, a bottom tab bar with Dashboard · History · **＋ Add** (centre) · Reports · More, where More holds Members and Settings. On desktop, a sidebar.

- **Dashboard** `/`
  - Cards: Today, This Week, This Month, All-time.
  - This month's budget progress bars.
  - Category doughnut for this month.
  - Last-7-days bar chart.
  - Recent 10 expenses (description, category, amount, date, recorded by).
  - Floating Add button.
- **Add Expense** `/add`
  - Large amount field with a numeric keypad.
  - Description.
  - Category as a tappable chip grid.
  - Date (defaults to today in Accra).
  - Optional "for / bought by" and notes.
  - "Save" and "Save & add another". A toast confirms the save, and the dashboard updates (`revalidatePath`).
- **History** `/history`
  - Newest first: cards on mobile, a table on desktop.
  - Search by description.
  - Filters: category, member, date or date range.
  - Edit, and delete with confirmation and an "Undo" toast.
  - Export the current filtered set.
- **Reports** `/reports`
  - Tabs: Daily, Weekly, Monthly, Custom, each with ‹ › period arrows and a date picker.
  - Daily: total, list, category breakdown, who recorded each item.
  - Weekly: total, bars per day, categories, highest-spending day highlighted.
  - Monthly: total, bars per week, category table and doughnut, top categories, 6-month trend with % change vs last month, budget vs actual.
  - CSV, Excel and PDF downloads on every tab. Each file includes rows, the period total and per-category subtotals.
- **Family Members** `/members`
  - Per-member totals for today, this week, this month and all-time, plus their categories.
  - Add, rename and hide members.
- **Settings** `/settings`
  - Family name and theme (light, dark or system).
  - Manage categories: add, rename, recolour, archive.
  - Monthly budgets.
  - Recently deleted, with restore.
  - Download full backup.

## Reliability & errors
- Zod validation on both client and server.
- The form keeps what you typed when a save fails, and a retry is safe thanks to the idempotency key.
- An offline banner appears when the connection drops, and saving is disabled while offline.
- Friendly error boundaries.
- Data refreshes when the app regains focus, so everyone sees each other's new entries.

## Deployment
- Create a Supabase project in the user's account through the connector. Region: London (`eu-west-2`), the closest to Ghana; Supabase has no African region.
- Apply the migrations and seed the categories.
- Deploy to Vercel (team "Gabriel Owusu's projects") with env vars `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, both server-only.
- Free Supabase projects pause after 7 days with no activity. Daily use prevents this.

## Key files (to create)
- `src/app/{page,add,history,reports,members,settings,start}/…`
- `src/lib/{money,periods,aggregate,export-csv,export-xlsx,export-pdf,current-member}.ts`
- `src/lib/db.ts` (server-only Supabase client)
- `src/app/actions/{expenses,members,categories,budgets,settings}.ts`
- `supabase/migrations/0001_schema.sql`, `0002_seed.sql`

## Process after approval
1. Write the design to `docs/superpowers/specs/2026-12-21-family-expense-tracker-design.md` and commit it.
2. Use the writing-plans skill to break the work into tasks.
3. Build test-first for the `lib/` logic.

## Verification
- **Unit tests (Vitest):**
  - Money parsing and formatting.
  - Accra period edges: Sunday 23:59 vs Monday 00:00, month ends, leap years.
  - Aggregates: sums match the row total, deleted rows excluded, no double counting, empty periods.
- **Database checks:**
  - The same `client_request_id` saved twice gives one row.
  - Zero or negative amounts are rejected.
  - Archiving a category keeps its expenses.
- **End-to-end with Playwright, at phone size (390×844) and desktop:**
  1. Get started: create the family and members.
  2. Pick "Ama" and add an expense; check the dashboard cards and charts update.
  3. Switch to "Kofi", edit Ama's expense, and check that updated_by shows Kofi.
  4. Delete the expense and restore it from Recently deleted.
  5. Filter history.
  6. Switch between daily, weekly and monthly reports.
  7. Download CSV, Excel and PDF, and check the totals match the screen.
  8. Check dark mode.
- `npm run build` and `npm run lint` must run clean before deploying, then smoke-test the live Vercel URL.

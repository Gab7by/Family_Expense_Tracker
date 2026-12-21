# Family Expense Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A no-login, single-family, mobile-first web app. Family members record expenses in GH₵ and see dashboards, daily/weekly/monthly reports, history, per-member breakdowns, budgets and CSV/Excel/PDF exports, all on Africa/Accra time.

**Architecture:**
- A Next.js App Router app. Server Components read data, and Server Actions write it.
- All database access goes through one server-only module (`src/lib/db.ts`). It talks to Supabase Postgres over the pooled connection string, so the browser never sees a database credential.
- Money, period and aggregation logic lives in pure, unit-tested modules under `src/lib/`. Pages only wire data into components.

**Tech Stack:**
- Next.js 16 (latest stable; the spec said 15, and 16 is the current release), React 19, TypeScript
- Tailwind CSS 4 + shadcn/ui, `next-themes`, `sonner` (toasts)
- Supabase Postgres via the `postgres` driver
- Zod 4, `date-fns` 4 + `@date-fns/tz`, Recharts 3
- Exports: `exceljs`, `jspdf` + `jspdf-autotable`
- Vitest

**Spec:** `docs/superpowers/specs/2026-12-21-family-expense-tracker-design.md`

**Deviation from spec (implementer's call, tell the user):** the database is reached through a dedicated Postgres role, `app_server`, using a `DATABASE_URL` env var. The spec's `SUPABASE_URL` + service-role key would need the user to copy a secret from the Supabase dashboard. A role created through the Supabase connector does the same job without that step. RLS is enabled with no policies, so Supabase's public Data API exposes nothing.

## Global Constraints

- Timezone for every "today", week, month and default date: `Africa/Accra`. Never use the server's or browser's local timezone.
- Weeks run **Monday–Sunday**.
- Money is stored and computed as **integer pesewas** (`bigint`). Convert to cedis only at display time.
- UI money format: `GH₵1,250.00`. PDF money format: `GHS 1,250.00`, because the built-in PDF fonts have no ₵ glyph.
- No login anywhere. The current member is the `fet_member` cookie (member uuid, httpOnly, sameSite=lax, max-age 400 days).
- Deletes are soft (`deleted_at`). Every total, chart, report and export excludes deleted rows. "Recently deleted" shows the last 30 days. Older deleted rows are purged when the Settings page loads.
- The site is kept out of search engines: `robots.txt` disallows `/`, and root metadata sets `robots: { index: false, follow: false }`.
- No database credential in client bundles. Env vars are `DATABASE_URL` only, never prefixed with `NEXT_PUBLIC_`.
- The 15 seeded categories, in this order: Food and Groceries; Transportation and Fuel; Electricity; Water Bills; Internet and Airtime; Rent and Accommodation; School Fees and Education; Healthcare and Medical Expenses; Clothing and Personal Care; Household Items; Family Support; Entertainment and Recreation; Church and Donations; Repairs and Maintenance; Other Expenses.
- Mobile-first, checked at 390×844. Plain words in the UI, no accounting jargon.

## Review Focus

1. **Double-tap Save, or a retry after the network drops, makes exactly one expense.** The form keeps one `clientRequestId` until a save succeeds, and the insert is `on conflict (client_request_id) do nothing`. Tested in Task 5 (DB) and Task 7 (form keeps id after a failed save).
2. **Typed amounts like `1,200`, `12.5`, `GH₵ 20`, `0`, `-3`, `12.345` or `99999999999`** either parse to the right pesewas or show a clear error, and never save as a wrong number. Tested in Task 2.
3. **A server or test machine in another timezone, and entries made near midnight,** still land on the correct Accra day, week and month. Tested in Task 3 with the test process TZ forced to `Pacific/Kiritimati` (UTC+14).
4. **Editing an expense whose category is archived or whose member is hidden** still shows and keeps those values instead of blanking them. Tested in Task 7 (`categoriesForForm` keeps the expense's archived category).
5. **A `fet_member` cookie pointing at a hidden or deleted member, or no cookie at all,** sends the person to the name picker, and a save attempted without a valid member is refused with "Pick your name first". Tested in Task 6 (`resolveCurrentMember`).

Two more edge cases are handled in Task 5's `listExpenses`: a search text containing `%` or `_` is escaped before `ILIKE`, so "50%" finds "50% off" literally. Category totals must also always add up to the period total, which is a Task 4 test.

---

## File map

```
src/lib/money.ts            parse/format pesewas
src/lib/periods.ts          Accra dates, ranges, labels, navigation
src/lib/aggregate.ts        pure totals/breakdowns
src/lib/types.ts            shared domain types
src/lib/schemas.ts          Zod input schemas
src/lib/db.ts               server-only postgres client
src/lib/data.ts             server-only queries (rows → domain types)
src/lib/current-member.ts   cookie read + resolveCurrentMember
src/lib/export/rows.ts      report rows + CSV builder (pure)
src/lib/export/xlsx.ts      Excel workbook builder
src/lib/export/pdf.ts       PDF builder
src/app/actions/*.ts        server actions (expenses, members, categories, budgets, settings)
src/app/api/export/route.ts GET download endpoint
src/app/start, src/app/who  setup + name picker (outside the gated group)
src/app/(app)/…             gated pages: page.tsx (dashboard), add, expenses/[id]/edit, history, reports, members, settings
src/components/…            AppShell, BottomNav, Sidebar, ExpenseForm, ExpenseList, charts/*, OfflineBanner, RefreshOnFocus, PeriodNav, ExportButtons
supabase/migrations/0001_schema.sql, 0002_seed.sql
tests/*.test.ts
```

## Shared types (`src/lib/types.ts`, created in Task 2, used everywhere)

```ts
export type ISODate = string; // 'yyyy-MM-dd', an Accra calendar day
export type DateRange = { from: ISODate; to: ISODate }; // inclusive
export type PeriodKind = 'day' | 'week' | 'month';
export type Member = { id: string; displayName: string; color: string; active: boolean; sortOrder: number };
export type Category = { id: string; name: string; color: string; icon: string; sortOrder: number; archived: boolean };
export type Budget = { categoryId: string; monthlyLimitPesewas: number };
export type Expense = {
  id: string; description: string; amountPesewas: number; categoryId: string; expenseDate: ISODate;
  recordedBy: string; purchasedBy: string | null; notes: string | null;
  createdAt: string; updatedAt: string; updatedBy: string | null; deletedAt: string | null;
};
export type FamilySettings = { familyName: string; currency: 'GHS'; timezone: 'Africa/Accra' };
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
```

---

### Task 1: Project scaffold

**Files:**
- Create: the Next.js app at the repo root, plus `vitest.config.ts`, `tests/smoke.test.ts`, `.env.example`, `src/app/robots.ts`
- Modify: `.gitignore` (keep `.env*.local` ignored), root `src/app/layout.tsx` metadata

**Interfaces:**
- Produces: `npm test` (vitest run), `npm run build` and `npm run lint` all working, and the `@/` import alias pointing at `src/`.

- [ ] **Step 1:** Run `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack` in the repo. The existing `docs/` folder stays. If the CLI refuses a non-empty directory, scaffold into a temp folder and move the files in.
- [ ] **Step 2:** Install the dependencies.
  - Runtime: `postgres zod date-fns @date-fns/tz recharts exceljs jspdf jspdf-autotable next-themes sonner lucide-react server-only`
  - Dev: `vitest`
  - Run `npx shadcn@latest init` (neutral base colour), then add the components: `button card input label textarea select dialog sheet tabs badge progress dropdown-menu popover calendar table skeleton alert-dialog`.
- [ ] **Step 3:** Create `vitest.config.ts` with the `@` alias to `src`, `test.include: ['tests/**/*.test.ts']`, and `process.env.TZ = 'Pacific/Kiritimati'` set at the top of the file. Add `"test": "vitest run"` to `package.json`.
- [ ] **Step 4:** Write `tests/smoke.test.ts`, which asserts `new Date('2026-01-01T00:00:00Z').getTimezoneOffset() === -840`. This proves the TZ override reaches test workers. Run `npm test`; expected: PASS.
- [ ] **Step 5:** Add the search-engine blocks:
  - `src/app/robots.ts` returns `{ rules: { userAgent: '*', disallow: '/' } }`.
  - Root layout metadata: `title: 'Family Expenses'` and `robots: { index: false, follow: false }`.
  - `.env.example` contains `DATABASE_URL=`.
- [ ] **Step 6:** Run `npm run build && npm run lint`; expected: both succeed.
- [ ] **Step 7:** Commit: `chore: scaffold Next.js app with Tailwind, shadcn, Vitest`.

---

### Task 2: Money (`src/lib/money.ts`) + shared types

**Files:** Create `src/lib/types.ts` (exact content above), `src/lib/money.ts`, `tests/money.test.ts`

**Interfaces:**
- Produces:
  - `parseAmount(input: string): number | null` returns pesewas, or null if the input is invalid.
  - `formatGHS(pesewas: number, opts?: { ascii?: boolean }): string`
  - `pesewasToInput(pesewas: number): string`
  - `MAX_PESEWAS = 1_000_000_000` (GH₵10,000,000)

- [ ] **Step 1: Write failing tests**

```ts
expect(parseAmount('12.50')).toBe(1250);
expect(parseAmount('12.5')).toBe(1250);
expect(parseAmount('1,200')).toBe(120000);
expect(parseAmount(' 7 ')).toBe(700);
expect(parseAmount('GH₵ 20')).toBe(2000);
expect(parseAmount('GHS20.05')).toBe(2005);
expect(parseAmount('0.1')).toBe(10);
expect(parseAmount('0.29')).toBe(29);          // no float error
for (const bad of ['', '0', '0.00', '-3', 'abc', '12.345', '1.2.3', '99999999999'])
  expect(parseAmount(bad)).toBeNull();
expect(formatGHS(125000)).toBe('GH₵1,250.00');
expect(formatGHS(0)).toBe('GH₵0.00');
expect(formatGHS(123456789)).toBe('GH₵1,234,567.89');
expect(formatGHS(125000, { ascii: true })).toBe('GHS 1,250.00');
expect(pesewasToInput(1250)).toBe('12.50');
```

- [ ] **Step 2:** Run `npm test -- money`; expected: FAIL (module not found).
- [ ] **Step 3:** Implement the module.
  - `parseAmount`: strip `GH₵`, `GHS`, spaces and commas (case-insensitive), then match `^\d+(\.\d{1,2})?$`. Build the pesewas value from the integer and fraction strings; never multiply a float. Reject a result of 0 or anything over `MAX_PESEWAS`.
  - `formatGHS`: group thousands from integer arithmetic.
- [ ] **Step 4:** Run `npm test -- money`; expected: PASS.
- [ ] **Step 5:** Commit: `feat: pesewas money parsing and formatting`.

---

### Task 3: Periods (`src/lib/periods.ts`)

**Files:** Create `src/lib/periods.ts`, `tests/periods.test.ts`

**Interfaces:**
- Consumes: `ISODate`, `DateRange` and `PeriodKind` from Task 2.
- Produces:
  - `TZ = 'Africa/Accra'`
  - `todayInAccra(now?: Date): ISODate`
  - `toAccraDate(instant: Date): ISODate`
  - `periodRange(kind: PeriodKind, date: ISODate): DateRange`
  - `shiftPeriod(kind: PeriodKind, date: ISODate, step: number): ISODate`, which returns the anchor date of the shifted period.
  - `daysInRange(r: DateRange): ISODate[]`
  - `periodLabel(kind: PeriodKind, date: ISODate): string`
  - `isValidISODate(s: string): boolean`
  - `monthKey(date: ISODate): string` ('yyyy-MM')
  - `addMonths(date: ISODate, n: number): ISODate`

- [ ] **Step 1: Write failing tests** (TZ is forced to UTC+14 by the config, so a naive implementation fails)

```ts
expect(todayInAccra(new Date('2026-12-20T23:59:00Z'))).toBe('2026-12-20');
expect(todayInAccra(new Date('2026-12-21T00:00:00Z'))).toBe('2026-12-21');
expect(periodRange('week', '2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' }); // Sunday
expect(periodRange('week', '2026-12-21')).toEqual({ from: '2026-12-21', to: '2026-12-27' }); // Monday
expect(periodRange('week', '2026-12-31')).toEqual({ from: '2026-12-28', to: '2027-01-03' }); // crosses year
expect(periodRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' }); // leap
expect(periodRange('month', '2026-02-10').to).toBe('2026-02-28');
expect(periodRange('day', '2026-12-21')).toEqual({ from: '2026-12-21', to: '2026-12-21' });
expect(shiftPeriod('month', '2026-01-31', 1)).toBe('2026-02-01');
expect(shiftPeriod('week', '2026-12-23', -1)).toBe('2026-12-14');
expect(shiftPeriod('day', '2026-12-31', 1)).toBe('2027-01-01');
expect(daysInRange({ from: '2026-12-14', to: '2026-12-20' })).toHaveLength(7);
expect(periodLabel('day', '2026-12-21')).toBe('Mon 21 Dec 2026');
expect(periodLabel('week', '2026-12-21')).toBe('21–27 Dec 2026');
expect(periodLabel('week', '2026-12-31')).toBe('28 Dec 2026 – 3 Jan 2027');
expect(periodLabel('month', '2026-12-21')).toBe('December 2026');
expect(isValidISODate('2026-02-30')).toBe(false);
```

- [ ] **Step 2:** Run `npm test -- periods`; expected: FAIL.
- [ ] **Step 3:** Implement with `TZDate` from `@date-fns/tz` for `todayInAccra` and `toAccraDate`. Do all calendar arithmetic on plain `ISODate` strings, parsed at UTC noon so the local TZ can't shift them. Use `startOfWeek(..., { weekStartsOn: 1 })`.
  - The anchor `shiftPeriod` returns: for `day`, the day ±n; for `week`, the Monday of the shifted week; for `month`, the 1st of the shifted month.
  - Week labels: same month gives `d–d MMM yyyy`; different months in the same year give `d MMM – d MMM yyyy`; different years give `d MMM yyyy – d MMM yyyy`.
- [ ] **Step 4:** Run `npm test -- periods`; expected: PASS.
- [ ] **Step 5:** Commit: `feat: Accra-time period helpers`.

---

### Task 4: Aggregations (`src/lib/aggregate.ts`)

**Files:** Create `src/lib/aggregate.ts`, `tests/aggregate.test.ts`

**Interfaces:**
- Consumes: the types from Task 2, plus `daysInRange`, `periodRange`, `monthKey` and `addMonths` from Task 3.
- Produces (every function ignores rows with `deletedAt !== null`; `Row = Pick<Expense, 'amountPesewas'|'categoryId'|'expenseDate'|'recordedBy'|'deletedAt'>`):
  - `sumPesewas(rows: Row[]): number`
  - `byCategory(rows, categories: Category[]): { categoryId: string; name: string; color: string; total: number; share: number }[]`: sorted by total descending, zero totals omitted, `share` from 0 to 1. A category id missing from the list maps to name `'Unknown'`.
  - `byDay(rows, range: DateRange): { date: ISODate; total: number }[]`: one entry per day in range, zeros included.
  - `byWeekOfMonth(rows, monthDate: ISODate): { label: string; from: ISODate; to: ISODate; total: number }[]`: Monday-start weeks clipped to the month, labelled like `'1–6 Dec'`.
  - `byMember(rows, members: Member[]): { memberId: string; name: string; total: number; count: number }[]`: sorted by total descending.
  - `monthlyTrend(rows, endDate: ISODate, months = 6): { month: string; label: string; total: number }[]`: oldest first, labels like `'Jul'`.
  - `percentChange(current: number, previous: number): number | null`: null when previous is 0.
  - `budgetProgress(rows, budgets: Budget[], categories: Category[]): { categoryId: string; name: string; limit: number; spent: number; ratio: number }[]`
  - `topDay(days: { date: ISODate; total: number }[]): { date: ISODate; total: number } | null`: null when every day is 0.

- [ ] **Step 1: Write failing tests** with a fixture of 6 rows across 2 categories, 2 members and 3 days, including one row with `deletedAt` set.
  - `sumPesewas` excludes the deleted row.
  - The `byCategory` totals sum to `sumPesewas(rows)`, and the shares sum to 1 (±1e-9).
  - `byDay` over a Monday–Sunday range has length 7 with zeros on empty days.
  - The `byWeekOfMonth('2026-12-15')` labels are `['1–6 Dec','7–13 Dec','14–20 Dec','21–27 Dec','28–31 Dec']`.
  - `percentChange(150, 100) === 50` and `percentChange(5, 0) === null`.
  - `topDay` on all-zero input is `null`.
  - `budgetProgress` gives a ratio of 1.2 when spent is 120 against a limit of 100.
  - On an empty input array, every function returns a total of 0 or an empty or zero-filled array, without throwing.
- [ ] **Step 2:** Run `npm test -- aggregate`; expected: FAIL.
- [ ] **Step 3:** Implement as plain loops over a filtered array. No floats in totals; only `share` and `ratio` are fractions.
- [ ] **Step 4:** Run `npm test -- aggregate`; expected: PASS.
- [ ] **Step 5:** Commit: `feat: expense aggregation helpers`.

---

### Task 5: Database, Supabase project, data layer

**Files:** Create `supabase/migrations/0001_schema.sql`, `supabase/migrations/0002_seed.sql`, `src/lib/db.ts`, `src/lib/data.ts`, `tests/db.integration.test.ts`, `.env.local` (not committed)

**Interfaces:**
- Consumes: the types from Task 2.
- Produces (all server-only, imported with `import 'server-only'`):
  - `sql`: a `postgres` client created with `{ prepare: false, types: { bigint: postgres.BigInt } }` and a parser that turns int8 into a JS `number`.
  - `getSettings(): Promise<FamilySettings | null>`
  - `listMembers(opts?: { includeHidden?: boolean }): Promise<Member[]>`
  - `listCategories(opts?: { includeArchived?: boolean }): Promise<Category[]>`
  - `listBudgets(): Promise<Budget[]>`
  - `getExpense(id: string): Promise<Expense | null>`
  - `listExpenses(f: ExpenseFilter): Promise<Expense[]>`, where `ExpenseFilter = { range?: DateRange; categoryId?: string; memberId?: string; search?: string; deleted?: 'exclude' | 'only'; limit?: number }`. Defaults to `deleted: 'exclude'`. Ordered by `expense_date desc, created_at desc`. `memberId` matches `recorded_by` OR `purchased_by`. `search` uses `description ILIKE` with `%`, `_` and `\` escaped.
  - `allTimeTotal(): Promise<number>`
  - `insertExpenseIdempotent(row): Promise<string>`: `insert … on conflict (client_request_id) do nothing`, then select the id by `client_request_id`.

- [ ] **Step 1: Write `0001_schema.sql`** with the tables, columns and constraints from the spec's Database section:
  - `gen_random_uuid()` ids, and `family_settings` with `id int primary key default 1 check (id = 1)`.
  - Unique index on `lower(display_name)` for members, and on `lower(name)` for categories.
  - `amount_pesewas bigint not null check (amount_pesewas > 0 and amount_pesewas <= 1000000000)`, and `description text not null check (length(trim(description)) between 1 and 120)`.
  - FKs to `members` and `categories` with `on delete restrict`.
  - `client_request_id uuid not null unique`, plus the partial indexes.
  - An `updated_at` trigger.
  - `alter table … enable row level security` on every table, with no policies.
  - Role `app_server`: `create role app_server login password :'pw'` (password supplied at apply time, not committed). Grant it `select, insert, update, delete` on all tables, and `usage` on schema public.
- [ ] **Step 2: Write `0002_seed.sql`.** It inserts the 15 categories in Global Constraints order (`sort_order` 1–15), each with a distinct colour from one fixed palette and a lucide icon name, using `on conflict do nothing`.
- [ ] **Step 3: Provision.**
  - Use the Supabase connector: list organizations, then `create_project` named `family-expense-tracker` in region `eu-west-2`, confirming the cost is $0 first. Wait until the project is `ACTIVE_HEALTHY`.
  - `apply_migration` for 0001, with a 32-character random password substituted in, then for 0002.
  - Build `DATABASE_URL` as the transaction pooler: `postgresql://app_server.<ref>:<pw>@<pooler-host>:6543/postgres`, with the pooler host taken from the project's connection info. Write it to `.env.local`.
- [ ] **Step 4: Write `tests/db.integration.test.ts`.** Wrap it in `describe.skipIf(!process.env.DATABASE_URL)` and load `.env.local` with `process.loadEnvFile`. Run everything inside a transaction that rolls back. Tests:
  - Inserting the same `client_request_id` twice through `insertExpenseIdempotent` returns the same id, and the row count is 1.
  - Inserting `amount_pesewas = 0`, and separately `-5`, throws a check violation.
  - An archived category keeps its expenses: archive, then `listExpenses` still returns the row.
  - `listExpenses({ search: '50%' })` matches "50% off rice" but not "500 cedis".
  - `listExpenses({ deleted: 'only' })` returns only the soft-deleted rows.
  - The Data API is locked: run `execute_sql` once with `set role anon; select * from expenses;`. It should fail or return 0 rows. Record the result in the commit message body.
- [ ] **Step 5:** Run `npm test -- db`; expected: PASS. Run `npm test` for the whole suite; expected: PASS.
- [ ] **Step 6:** Commit `supabase/`, `src/lib/db.ts`, `src/lib/data.ts` and the test: `feat: schema, seed and server data layer`. Never commit `.env.local`.

---

### Task 6: App shell, setup and "Who's recording?"

**Files:**
- Create: `src/lib/current-member.ts`, `src/app/actions/settings.ts`, `src/app/actions/members.ts`
- Create: `src/app/start/page.tsx`, `src/app/who/page.tsx`, `src/app/(app)/layout.tsx`
- Create: `src/components/{AppShell,BottomNav,Sidebar,ThemeProvider,OfflineBanner,RefreshOnFocus,MemberPicker}.tsx`
- Create: `src/app/(app)/error.tsx`, `src/app/global-error.tsx`
- Test: `tests/current-member.test.ts`

**Interfaces:**
- Consumes: `getSettings` and `listMembers` from Task 5.
- Produces:
  - `MEMBER_COOKIE = 'fet_member'`
  - `resolveCurrentMember(cookieValue: string | undefined, members: Member[]): Member | null`: pure; returns null when the value is missing, unknown, or points at an inactive member.
  - `getCurrentMember(): Promise<Member | null>`: server; reads `cookies()` and calls `listMembers({ includeHidden: true })`.
  - Actions:
    - `completeSetup(input: { familyName: string; memberNames: string[] }): Promise<ActionResult>`: 1–20 unique names. Upserts `family_settings` and inserts the members.
    - `chooseMember(memberId: string): Promise<ActionResult>`: sets the cookie.
    - `addMember(name)`, `renameMember(id, name)`, `setMemberActive(id, active)`, each returning `ActionResult`. Name rules: trimmed, 1–40 characters, unique ignoring case. The duplicate-name error is "Someone in the family already has that name".
    - `saveFamilyName(name)`.
- Gating, in `(app)/layout.tsx`: no settings → `redirect('/start')`; `getCurrentMember()` returns null → `redirect('/who')`. `/start` redirects to `/` when settings already exist.

- [ ] **Step 1:** Write the failing `tests/current-member.test.ts` for `resolveCurrentMember`: `undefined` → null; an unknown id → null; an inactive member's id → null; an active member's id → that member.
- [ ] **Step 2:** Run it; expected: FAIL. Implement `resolveCurrentMember`; run again; expected: PASS.
- [ ] **Step 3:** Implement the actions above. Every action is `'use server'`, validates with Zod and returns `ActionResult`, catching DB errors into plain messages. Mutations call `revalidatePath('/', 'layout')`.
- [ ] **Step 4:** Build `/start` with a family name input and a repeatable "Add a family member" row (at least one name), then a "Start" button. On success it goes to `/who`.
- [ ] **Step 5:** Build `/who` as a big tappable grid of active member names with "Who's recording?". Tapping calls `chooseMember`, then `router.replace('/')`. A small link reads "Not on the list? Add yourself" (an inline `addMember` input).
- [ ] **Step 6:** Build the shell.
  - Mobile: a bottom nav with Dashboard · History · centre **＋ Add** (raised, primary) · Reports · More. More opens a sheet with Members and Settings.
  - Desktop (≥ md): a sidebar with the same items.
  - Header: "Recording as {name} · change" (links to `/who`) and a theme toggle (light, dark, system via `next-themes`).
  - `<OfflineBanner/>` listens to `online`/`offline` events and shows "You're offline — changes can't be saved until you reconnect."
  - `<RefreshOnFocus/>` calls `router.refresh()` on `visibilitychange` to visible.
  - Mount the `sonner` Toaster.
  - `error.tsx` shows "Something went wrong" with a "Try again" button.
- [ ] **Step 7:** Run `npm run dev` and check at 390×844:
  - A fresh DB goes to `/start`; Start goes to `/who`; picking a name goes to `/`.
  - Clearing cookies goes back to `/who`.
  - Hiding the current member (via SQL) goes back to `/who`.
- [ ] **Step 8:** Commit: `feat: setup, member picker and app shell`.

---

### Task 7: Add and edit expense

**Files:**
- Create: `src/lib/schemas.ts`, `src/app/actions/expenses.ts`
- Create: `src/components/ExpenseForm.tsx`, `src/app/(app)/add/page.tsx`, `src/app/(app)/expenses/[id]/edit/page.tsx`
- Test: `tests/schemas.test.ts`

**Interfaces:**
- Consumes: `parseAmount`, `pesewasToInput` (Task 2); `todayInAccra`, `isValidISODate` (Task 3); `insertExpenseIdempotent`, `getExpense`, `listCategories`, `listMembers` (Task 5); `getCurrentMember` (Task 6).
- Produces:
  - `expenseInputSchema`, whose input fields are: `{ clientRequestId: uuid; description: string; amount: string; categoryId: uuid; expenseDate: string; purchasedBy: uuid | '' ; notes: string }`. It transforms into `ExpenseInput = { clientRequestId; description; amountPesewas: number; categoryId; expenseDate: ISODate; purchasedBy: string | null; notes: string | null }`. Rules: description trimmed, 1–120 characters; amount via `parseAmount`; `expenseDate` a valid date not after `todayInAccra()`; notes ≤ 500 characters, empty → null.
  - Error copy, which the tests pin exactly: "Enter what the money was spent on", "Enter an amount like 25 or 12.50", "Pick a category", "The date can't be in the future".
  - `categoriesForForm(all: Category[], currentCategoryId?: string): Category[]`: active categories, plus the current one even if archived.
  - Actions:
    - `createExpense(input: unknown): Promise<ActionResult<{ id: string }>>`: requires a current member, otherwise "Pick your name first". Sets `recorded_by` and `updated_by` to the current member.
    - `updateExpense(id: string, input: unknown): Promise<ActionResult>`: sets `updated_by`, and never changes `recorded_by` or `client_request_id`.
    - `deleteExpense(id)`: sets `deleted_at = now()`.
    - `restoreExpense(id)`: sets `deleted_at = null`.
    - All four call `revalidatePath('/', 'layout')`.

- [ ] **Step 1:** Write the failing `tests/schemas.test.ts`:
  - A valid input transforms to `amountPesewas: 1250` and `purchasedBy: null`.
  - Each invalid field yields its exact error copy above.
  - A future date (tomorrow in Accra) is rejected, and today is accepted.
  - `categoriesForForm` keeps an archived current category and drops other archived ones.
- [ ] **Step 2:** Run; expected: FAIL. Implement `schemas.ts`; run; expected: PASS.
- [ ] **Step 3:** Implement the actions in `expenses.ts`.
- [ ] **Step 4:** Build `ExpenseForm` (client component; props `{ mode: 'create' | 'edit'; expense?: Expense; categories: Category[]; members: Member[]; today: ISODate }`).
  - Amount: a big input with `inputMode="decimal"` and the GH₵ prefix, autofocused on create.
  - Description input.
  - Category: a chip grid (icon + name) that keeps the selection.
  - Date: defaults to `today`, with a max of `today`.
  - A collapsible "More details" with "For / bought by" (a member select, optional) and notes.
  - Buttons: "Save", plus "Save & add another" on create only.
  - `clientRequestId` comes from `crypto.randomUUID()` once per new entry. It stays the same across failed or retried submits and is regenerated only after a success.
  - The submit button is disabled while pending and while `navigator.onLine` is false.
  - On error the form keeps all values, shows a toast and puts field errors inline.
  - On success: toast "Saved GH₵25.00 — Groceries". "Save" goes to `/`; "Save & add another" clears the form but keeps the date and category.
- [ ] **Step 5:** `/add` renders the form. `/expenses/[id]/edit` loads the expense, or `notFound()` if it's missing or deleted. Categories come from `categoriesForForm`, members from `listMembers({ includeHidden: true })` filtered to active members plus the current `purchasedBy`.
- [ ] **Step 6:** Manually check at 390×844:
  - Add an expense, and it appears in the DB with `recorded_by` set to you.
  - Throttle to offline in devtools: Save is disabled and the banner shows.
  - A double-click on Save creates one row.
- [ ] **Step 7:** Commit: `feat: add and edit expenses`.

---

### Task 8: Dashboard

**Files:** Create `src/app/(app)/page.tsx`, `src/components/{SummaryCards,BudgetBars,ExpenseList}.tsx`, `src/components/charts/{CategoryDonut,DailyBars}.tsx`

**Interfaces:**
- Consumes: `listExpenses`, `allTimeTotal`, `listCategories({ includeArchived: true })`, `listMembers({ includeHidden: true })` and `listBudgets` (Task 5); `todayInAccra`, `periodRange`, `daysInRange` (Task 3); `sumPesewas`, `byCategory`, `byDay`, `budgetProgress` (Task 4); `formatGHS`.
- Produces:
  - `ExpenseList` props: `{ expenses: Expense[]; categories: Category[]; members: Member[]; showActions?: boolean }`. It renders cards on mobile and a table on md+. Each entry shows description, category chip, amount, date ("Today" / "Yesterday" / `d MMM`), "by {recorder}" and "for {purchasedBy}" when set. With `showActions`, each entry gets Edit and Delete (Delete is wired in Task 9).
  - Chart props take pesewas, and each chart formats its own tooltips: `CategoryDonut { data: ReturnType<typeof byCategory> }`, `DailyBars { data: { label: string; total: number; highlight?: boolean }[] }`.

- [ ] **Step 1:** Build the page.
  - Fetch the current month's expenses once, and derive Today and This Week from them. The current week may start in the previous month, so fetch `min(weekStart, monthStart)` to the end of the month.
  - Fetch the last 7 days for the bars, plus `allTimeTotal`.
  - Summary cards: Today, This Week, This Month, All-time.
  - Budget bars (only when budgets exist): amber at ratio ≥ 0.8, red at ≥ 1, with text like "GH₵1,200.00 of GH₵1,500.00".
  - Category donut for this month, with a legend of amounts.
  - Last-7-days bars.
  - The 10 most recent expenses (`limit: 10`), with a "See all" link to `/history`.
  - Empty state: "No expenses yet — tap ＋ to add the first one."
- [ ] **Step 2:** Add a floating "＋ Add expense" button on md+. On mobile the centre nav button covers it.
- [ ] **Step 3:** Manual check:
  - Add an expense dated today, and all four cards and both charts include it.
  - Add one dated last month, and only All-time changes.
  - Soft-delete one via SQL, and it disappears everywhere.
- [ ] **Step 4:** Commit: `feat: dashboard`.

---

### Task 9: Expense history

**Files:** Create `src/app/(app)/history/page.tsx`, `src/components/{HistoryFilters,DeleteExpenseButton}.tsx`

**Interfaces:**
- Consumes: `listExpenses` (Task 5); `ExpenseList` (Task 8); `deleteExpense`, `restoreExpense` (Task 7); `isValidISODate` (Task 3).
- Produces: the URL contract `/history?q=&category=&member=&from=&to=`, which Task 11's export also reads. Invalid params are ignored, and `from > to` is swapped.

- [ ] **Step 1:** Build the page.
  - Read `searchParams`, build an `ExpenseFilter`, and render the count and filtered total ("12 expenses · GH₵2,340.00") above an `ExpenseList showActions`.
  - The cap is 500 rows; above that, show "Showing the latest 500 — narrow the dates to see more."
- [ ] **Step 2:** Build `HistoryFilters` (client component):
  - A search box, debounced 300 ms.
  - A category select (including archived categories, labelled "(archived)").
  - A member select.
  - From/to date inputs, plus quick chips: Today, This week, This month, Clear.
  - It writes the URL with `router.replace`.
- [ ] **Step 3:** Build `DeleteExpenseButton`:
  - An `AlertDialog` "Delete '{description}'? You can restore it from Settings for 30 days."
  - On confirm it calls `deleteExpense`, then shows a toast with an **Undo** action that calls `restoreExpense`.
- [ ] **Step 4:** Manual check:
  - Each filter alone and combined, and searching "50%".
  - Delete then Undo restores the row and totals.
  - Edit goes to `/expenses/[id]/edit` and returns to history with the change visible.
- [ ] **Step 5:** Commit: `feat: expense history with search, filters, delete/undo`.

---

### Task 10: Reports

**Files:** Create `src/app/(app)/reports/page.tsx`, `src/components/{PeriodNav,ReportTabs,CategoryTable}.tsx`, `src/components/charts/TrendBars.tsx`

**Interfaces:**
- Consumes: Tasks 3, 4, 5 and 8 (`ExpenseList`, the charts).
- Produces: the URL contract `/reports?view=day|week|month|custom&date=yyyy-MM-dd&from=&to=`. The default is `view=month`, `date=todayInAccra()`. Task 11 reads the same params.

- [ ] **Step 1:** Build `PeriodNav`:
  - ‹ and › buttons using `shiftPeriod`, with › disabled when the next period starts after today.
  - The `periodLabel`, plus a date input to jump to any date.
  - For `custom`: from/to inputs instead.
  - `ReportTabs` switches `view` and keeps `date`.
- [ ] **Step 2:** Implement the views, all fed by one `listExpenses({ range })` call. The monthly trend also needs a second call covering the last 6 months.
  - **Daily:** total, `CategoryTable`, then `ExpenseList` (the recorder is shown).
  - **Weekly:** total, `DailyBars` for Mon–Sun with `topDay` highlighted and captioned "Highest: Saturday, GH₵420.00", then `CategoryTable`.
  - **Monthly:**
    - Total with "↑ 12% vs November" or "↓ …" from `percentChange`; when that is null, show "No spending last month to compare".
    - Bars per week (`byWeekOfMonth`), `CategoryDonut` + `CategoryTable`, and "Top 3 categories".
    - `TrendBars` (6 months).
    - Budget vs actual.
    - By member (`byMember`).
  - **Custom:** total, category breakdown, per-day bars when the range is ≤ 62 days, and the list.
- [ ] **Step 3:** `CategoryTable` shows columns category · amount · % share, plus a total row equal to the period total.
- [ ] **Step 4:** Manual check:
  - Week navigation across a year boundary (28 Dec 2026 – 3 Jan 2027).
  - February 2028 shows 29 days.
  - The category table total equals the period headline.
- [ ] **Step 5:** Commit: `feat: daily, weekly, monthly and custom reports`.

---

### Task 11: Exports and backup

**Files:**
- Create: `src/lib/export/rows.ts`, `src/lib/export/xlsx.ts`, `src/lib/export/pdf.ts`, `src/lib/export/params.ts`, `src/app/api/export/route.ts`, `src/components/ExportButtons.tsx`
- Test: `tests/export.test.ts`

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces:
  - `ReportRow = { date: ISODate; description: string; category: string; amountPesewas: number; recordedBy: string; purchasedBy: string; notes: string }`
  - `toReportRows(expenses, categories, members): ReportRow[]`, sorted by date ascending.
  - `buildCsv(title: string, rows: ReportRow[], categoryTotals: { name: string; total: number }[], total: number): string`
  - `buildXlsx(same args): Promise<Buffer>`
  - `buildPdf(same args + { familyName: string }): Buffer`
  - `exportParams(searchParams): { range: DateRange | null; filter: ExpenseFilter; title: string; filenameBase: string }`: accepts the Reports params (Task 10), or the History params (Task 9) when `source=history`, or `scope=all`.
  - `GET /api/export?format=csv|xlsx|pdf&…` returns the file with `Content-Disposition: attachment; filename="family-expenses-<filenameBase>.<ext>"`.

- [ ] **Step 1:** Write the failing `tests/export.test.ts`.
  - `buildCsv`:
    - Starts with a UTF-8 BOM.
    - The header is `Date,Description,Category,Amount (GHS),Recorded by,For / bought by,Notes`.
    - Amounts are plain decimals (`12.50`).
    - A description containing a comma, a quote or a newline is quoted RFC-4180 style.
    - A value starting with `=`, `+`, `-` or `@` gets a leading `'`, to block spreadsheet formula injection.
    - It ends with a blank line, a "Category totals" block and `Total,,,<total>`.
  - The sum of the row amounts equals the `total` argument.
  - `exportParams` for `view=week&date=2026-12-23` gives the range 21–27 Dec and filename base `week-2026-12-21`.
- [ ] **Step 2:** Run; expected: FAIL. Implement `rows.ts` and `params.ts`; run; expected: PASS.
- [ ] **Step 3:** Implement `buildXlsx`:
  - Sheet "Expenses": bold frozen header, date cells, amount as a number in cedis with format `"GH₵"#,##0.00`, autofit-ish widths, and a total row.
  - Sheet "By category".
- [ ] **Step 4:** Implement `buildPdf` with jsPDF + autotable, A4 portrait:
  - Title "{Family name} — Expense report", the period label and "Generated {date} (Ghana time)".
  - A summary box with the total and the top categories.
  - The expense table, with amounts as `formatGHS(x, { ascii: true })`.
  - The category totals table, and page numbers.
- [ ] **Step 5:** Implement the route handler (`runtime = 'nodejs'`). Unknown formats and invalid dates return 400 with a plain-text message.
- [ ] **Step 6:** Build `ExportButtons` (CSV · Excel · PDF links built from the current params). Place it on every Reports view and on History (`source=history` plus the current filters). In Settings, add "Download full backup" → `/api/export?format=xlsx&scope=all`, which includes soft-deleted rows in a third sheet called "Deleted".
- [ ] **Step 7:** Manual check: download all three formats for one month. The CSV opens correctly in Excel/Sheets (₵ and names intact), and the totals in all three match the Reports screen.
- [ ] **Step 8:** Commit: `feat: CSV, Excel and PDF exports and full backup`.

---

### Task 12: Members page and Settings

**Files:**
- Create: `src/app/(app)/members/page.tsx`, `src/app/(app)/settings/page.tsx`
- Create: `src/app/actions/{categories,budgets}.ts`
- Create: `src/components/{MemberManager,CategoryManager,BudgetEditor,RecentlyDeleted}.tsx`

**Interfaces:**
- Consumes: Tasks 4–7 and 11.
- Produces actions, each returning `ActionResult`:
  - `addCategory({ name, color })`
  - `updateCategory(id, { name, color })`
  - `removeCategory(id)`: deletes it if no expense references it, otherwise archives it. Returns `data: 'deleted' | 'archived'`, and the toast says which.
  - `unarchiveCategory(id)`
  - `setBudget(categoryId, amount: string)`: an empty string removes the budget; otherwise the amount goes through `parseAmount`.
  - `purgeOldDeleted()`: deletes rows with `deleted_at < now() - interval '30 days'` and returns the count. It is called at the top of the Settings page render.

- [ ] **Step 1:** Members page.
  - A card per member with the total and count for Today, This Week, This Month and All-time (totals by `recorded_by`), and their top 3 categories this month.
  - A toggle "Count by: Recorded by / Bought for". The second option uses `purchased_by` and puts expenses with none under "Not specified".
  - `MemberManager`: add, rename (inline), hide/unhide. Hidden members are listed under "Hidden".
- [ ] **Step 2:** Settings page sections:
  - Family name.
  - Appearance (theme).
  - Categories (`CategoryManager`): reorder isn't required; rename, recolour (from the fixed palette), remove/archive, and show archived categories with a Restore button.
  - Monthly budgets (`BudgetEditor`): one amount input per active category, saved on blur, with a toast.
  - Recently deleted (`RecentlyDeleted`): `listExpenses({ deleted: 'only' })` with a Restore button on each row and "Deleted {n} days ago".
  - Backup (from Task 11).
- [ ] **Step 3:** Manual check:
  - Removing an unused category deletes it; removing a used one archives it. That expense still shows its category in History and on the edit form.
  - A budget appears on the Dashboard.
  - Restoring from Recently deleted brings totals back.
- [ ] **Step 4:** Commit: `feat: members analysis and settings`.

---

### Task 13: PWA, end-to-end verification and deploy

**Files:** Create `src/app/manifest.ts`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `README.md`

- [ ] **Step 1:** PWA setup.
  - `manifest.ts` with name "Family Expenses", `display: 'standalone'`, `start_url: '/'`, and theme/background colours from the theme.
  - Simple generated icons (a ₵ glyph on the primary colour). Generate them with a small script using `sharp` if it's available (it ships with Next), otherwise use an SVG-to-PNG step.
  - The `viewport` export sets `themeColor` for light and dark.
- [ ] **Step 2:** Run `npm test`, `npm run lint` and `npm run build`; expected: all pass with 0 errors.
- [ ] **Step 3:** Run the spec's Verification E2E steps 1–8 with the Playwright MCP against `npm run start`, at 390×844 and then 1280×800. Use a throwaway set of members, and remove the test data afterwards with SQL, keeping the categories. Take a screenshot of the dashboard and the reports page in each theme.
- [ ] **Step 4:** Deploy.
  - Create the Vercel project from the repo under the team "Gabriel Owusu's projects" via the Vercel connector, or `npx vercel` if needed.
  - Set `DATABASE_URL` as a sensitive production env var, with function region `lhr1`.
  - Deploy to production and wait for READY.
- [ ] **Step 5:** Smoke-test the live URL:
  - `/robots.txt` disallows `/`.
  - `/start` completes, an expense saves and shows on the dashboard.
  - The CSV download works.
  - View-source contains no `DATABASE_URL` or pooler host.
- [ ] **Step 6:** Write `README.md`: what the app is, how to run it locally (`.env.local` with `DATABASE_URL`, `npm run dev`), where data lives, how to take a backup, and the "share the link only within the family" note.
- [ ] **Step 7:** Commit: `feat: installable PWA, README; deployed`.

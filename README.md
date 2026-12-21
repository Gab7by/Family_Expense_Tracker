# Family Expenses

A shared expense tracker for one family. Anyone in the family records spending in Ghana cedis from their phone. Everyone sees the same dashboard, reports, history and downloads. All dates follow Ghana time (Africa/Accra), and weeks run Monday to Sunday.

There is no login. The first time someone opens the app on a phone, they tap their name. After that, each expense they add is saved as **Recorded by** them.

## What it does

- **Dashboard:** this month's total, today, this week, all time, a category chart, the last 7 days, budgets, and recent expenses.
- **Add expense:** amount, description, category, date, and optionally who it was for and notes. A second tap on Save, or a retry after the connection drops, never saves twice.
- **History:** search, filter by category, person or date, then edit or delete. A deleted expense can be undone straight away, or restored from Settings for 30 days.
- **Reports:** daily, weekly, monthly or custom dates. They show category breakdowns, the highest-spending day, a comparison with last month, and the last six months.
- **Family members:** totals per person, counted either by who recorded each expense or by who it was for. Add, rename or hide people here.
- **Settings:**
  - family name and light/dark theme;
  - categories (add, rename, recolour, remove);
  - monthly budgets;
  - recently deleted expenses;
  - a full backup download.
- **Downloads:** CSV, Excel and PDF for any report or filtered History view.
- **Install on a phone:** open the site, then use "Add to Home screen". It opens like an app.

## Keep the link in the family

Anyone who has the web address can see and change the records. Share it only with family members.

The site asks search engines not to list it. The database itself is never exposed to the browser. If the link ever leaks, a shared family password can be added later.

## Where the data lives

- The data lives in Supabase Postgres, in its own schema, `family_expenses`, inside the existing project.
- The app connects as a dedicated database role, `fet_app`. That role can reach only this schema and nothing else in the project.
- Money is stored as whole pesewas (GH₵12.50 is stored as `1250`), so totals are always exact.
- Deleting an expense only marks it deleted. It stops counting everywhere at once, and is permanently removed 30 days later, the next time someone opens Settings.

## Backups

Settings → **Download full backup** saves an Excel file with every expense. Deleted ones are on a separate "Deleted" sheet. The free Supabase plan has no automatic backups, so download one now and then and keep it somewhere safe.

## Running it locally

You need Node.js 20 or newer.

1. Create `.env.local` in the project folder with the database connection string:
   ```
   DATABASE_URL=postgresql://fet_app.<project-ref>:<password>@aws-1-eu-north-1.pooler.supabase.com:5432/postgres
   ```
   Use the **session pooler** (port 5432), not the transaction pooler (port 6543). Never commit this file. It is already in `.gitignore`.
2. Run:
   ```
   npm install
   npm run dev
   ```
3. Open http://localhost:3000.

The database tables are created by `supabase/migrations/0001_schema.sql`. The 15 starting categories come from `0002_seed.sql`.

## Checks

```
npm test        # unit tests, plus database tests when DATABASE_URL is set
npm run lint
npm run build
```

The tests run with the clock set to a far-off time zone (UTC+14). That way, any code that accidentally uses the computer's own time zone instead of Ghana time fails.

## Deploying

The app runs on Vercel. Set `DATABASE_URL` (the same session-pooler connection string) as a **sensitive** environment variable, and pick a function region in Europe, close to the database. Never give it a `NEXT_PUBLIC_` prefix.

App icons are made by `node scripts/make-icons.mjs`.

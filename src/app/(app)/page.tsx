import Link from "next/link";
import { BalanceCard } from "@/components/BalanceCard";
import { BudgetBars } from "@/components/BudgetBars";
import { CategoryDonut } from "@/components/charts/CategoryDonut";
import { DailyBars } from "@/components/charts/DailyBars";
import { ExpenseList } from "@/components/ExpenseList";
import { IncomeList } from "@/components/IncomeList";
import { MonthHero } from "@/components/MonthHero";
import { Panel } from "@/components/Panel";
import { budgetProgress, byCategory, byDay, sumPesewas } from "@/lib/aggregate";
import { availableBalance, sumIncome } from "@/lib/balance";
import { allTimeIncomeTotal, allTimeTotal, getSettings, listBudgets, listCategories, listExpenses, listIncome, listIncomeSources, listMembers } from "@/lib/data";
import { formatGHS } from "@/lib/money";
import { addDays, longDate, monthLongLabel, periodRange, todayInAccra, weekdayShort } from "@/lib/periods";

export default async function DashboardPage() {
  const today = todayInAccra();
  const week = periodRange("week", today);
  const month = periodRange("month", today);
  const last7 = { from: addDays(today, -6), to: today };
  const from = [week.from, month.from, last7.from].sort()[0];

  const [rows, recent, allTime, categories, members, budgets, settings, incomeAllTime, monthIncome, recentIncome, sources] = await Promise.all([
    listExpenses({ range: { from, to: month.to } }),
    listExpenses({ limit: 10 }),
    allTimeTotal(),
    listCategories({ includeArchived: true }),
    listMembers({ includeHidden: true }),
    listBudgets(),
    getSettings(),
    allTimeIncomeTotal(),
    listIncome({ range: month }),
    listIncome({ limit: 5 }),
    listIncomeSources({ includeArchived: true }),
  ]);
  const opening = settings?.openingBalancePesewas ?? 0;

  const inRange = (r: { from: string; to: string }) => rows.filter((e) => e.expenseDate >= r.from && e.expenseDate <= r.to);
  const monthRows = inRange(month);
  const todayTotal = sumPesewas(inRange({ from: today, to: today }));
  const weekTotal = sumPesewas(inRange(week));
  const monthTotal = sumPesewas(monthRows);
  const monthCats = byCategory(monthRows, categories);
  const budgetLines = budgetProgress(monthRows, budgets, categories);
  const days = byDay(inRange(last7), last7).map((d) => ({
    label: d.date === today ? "Today" : weekdayShort(d.date),
    total: d.total,
    tooltipLabel: longDate(d.date),
  }));

  return (
    <div className="space-y-6">
      <BalanceCard
        balance={availableBalance(opening, incomeAllTime, allTime)}
        totalIncome={incomeAllTime}
        totalExpenses={allTime}
        opening={opening}
        monthLabel={monthLongLabel(today)}
        monthIn={sumIncome(monthIncome)}
        monthOut={monthTotal}
      />

      <MonthHero monthLabel={monthLongLabel(today)} total={monthTotal} categories={monthCats} />

      <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-card">
        {[
          ["Today", todayTotal],
          ["This week", weekTotal],
          ["All time", allTime],
        ].map(([label, value]) => (
          <div key={label as string} className="min-w-0 px-2.5 py-3 sm:px-5">
            <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
            <dd className="tabular mt-0.5 font-heading text-sm font-bold whitespace-nowrap min-[400px]:text-base sm:text-xl">{formatGHS(value as number)}</dd>
          </div>
        ))}
      </dl>

      {rows.length === 0 && recent.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">No expenses yet</p>
          <p className="mt-1 text-muted-foreground">Tap the ＋ button to add the first one.</p>
        </div>
      ) : (
        <>
          {budgetLines.length > 0 && (
            <Panel title="Budgets this month" action={<Link href="/settings#budgets" className="text-sm font-medium text-primary">Edit</Link>}>
              <BudgetBars lines={budgetLines} />
            </Panel>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Where the money went this month">
              <CategoryDonut data={monthCats} total={monthTotal} />
            </Panel>
            <Panel title="Last 7 days">
              <DailyBars data={days} />
            </Panel>
          </div>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold">Recent expenses</h2>
              <Link href="/history" className="text-sm font-medium text-primary">
                See all
              </Link>
            </div>
            <ExpenseList expenses={recent} categories={categories} members={members} today={today} />
          </section>
        </>
      )}

      {recentIncome.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold">Recent income</h2>
            <Link href="/history?type=income" className="text-sm font-medium text-primary">
              See all
            </Link>
          </div>
          <IncomeList income={recentIncome} sources={sources} members={members} today={today} />
        </section>
      )}
    </div>
  );
}

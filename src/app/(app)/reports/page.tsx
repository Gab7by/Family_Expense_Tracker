import { CategoryTable } from "@/components/CategoryTable";
import { CategoryDonut } from "@/components/charts/CategoryDonut";
import { DailyBars } from "@/components/charts/DailyBars";
import { BudgetBars } from "@/components/BudgetBars";
import { ExpenseList } from "@/components/ExpenseList";
import { ExportButtons } from "@/components/ExportButtons";
import { IncomeReport } from "@/components/IncomeReport";
import { MemberTable } from "@/components/MemberTable";
import { Panel } from "@/components/Panel";
import { PeriodNav } from "@/components/PeriodNav";
import {
  budgetProgress,
  byCategory,
  byDay,
  byMember,
  byWeekOfMonth,
  monthlyTrend,
  percentChange,
  sumPesewas,
  topDay,
} from "@/lib/aggregate";
import { incomeByMember, incomeBySource, monthlyFlow, periodFlow } from "@/lib/balance";
import { listBudgets, listCategories, listExpenses, listIncome, listIncomeSources, listMembers } from "@/lib/data";
import { formatGHS } from "@/lib/money";
import { addMonths, daysInRange, longDate, monthLongLabel, periodLabel, rangeLabel, todayInAccra, WEEKDAYS_LONG, weekday, weekdayShort, shortDate } from "@/lib/periods";
import { parseReportParams } from "@/lib/report-params";

export const metadata = { title: "Reports · Family Expenses" };

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const today = todayInAccra();
  const { view, date, range } = parseReportParams(await searchParams, today);
  const trendFrom = view === "month" ? addMonths(range.from, -5) : range.from;

  const [fetched, categories, members, budgets, fetchedIncome, sources] = await Promise.all([
    listExpenses({ range: { from: trendFrom, to: range.to } }),
    listCategories({ includeArchived: true }),
    listMembers({ includeHidden: true }),
    view === "month" ? listBudgets() : Promise.resolve([]),
    listIncome({ range: { from: trendFrom, to: range.to } }),
    listIncomeSources({ includeArchived: true }),
  ]);
  const incomeRows = fetchedIncome.filter((i) => i.receivedDate >= range.from && i.receivedDate <= range.to);
  const rows = fetched.filter((e) => e.expenseDate >= range.from && e.expenseDate <= range.to);
  const total = sumPesewas(rows);
  const cats = byCategory(rows, categories);
  const people = byMember(rows, members);
  const title = view === "custom" ? rangeLabel(range) : periodLabel(view, date);

  const exportQuery = new URLSearchParams(view === "custom" ? { view, from: range.from, to: range.to } : { view, date }).toString();

  let headline: React.ReactNode = null;
  let body: React.ReactNode = null;

  if (view === "day") {
    body = (
      <>
        <Panel title="By category">
          <CategoryTable rows={cats} total={total} />
        </Panel>
        <section>
          <h2 className="mb-3 font-heading text-lg font-semibold">Expenses on {longDate(date)}</h2>
          <ExpenseList expenses={rows} categories={categories} members={members} today={today} showActions />
        </section>
      </>
    );
  }

  if (view === "week") {
    const days = byDay(rows, range);
    const top = topDay(days);
    body = (
      <>
        <Panel title="Day by day">
          <DailyBars
            data={days.map((d) => ({ label: weekdayShort(d.date), total: d.total, highlight: top?.date === d.date, tooltipLabel: longDate(d.date) }))}
          />
          {top && (
            <p className="mt-3 text-sm text-muted-foreground">
              Highest: <span className="font-semibold text-foreground">{WEEKDAYS_LONG[weekday(top.date)]}</span>, {formatGHS(top.total)}
            </p>
          )}
        </Panel>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="By category">
            <CategoryTable rows={cats} total={total} />
          </Panel>
          <Panel title="Recorded by">
            <MemberTable rows={people} />
          </Panel>
        </div>
      </>
    );
  }

  if (view === "month") {
    const trend = monthlyTrend(fetched, range.from, 6);
    const previous = trend[trend.length - 2];
    const change = percentChange(total, previous.total);
    const prevName = monthLongLabel(addMonths(range.from, -1)).split(" ")[0];
    headline =
      change === null ? (
        <p className="text-sm text-muted-foreground">No spending in {prevName} to compare with.</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          <span className={change > 0 ? "font-semibold text-destructive" : "font-semibold text-primary"}>
            {change > 0 ? "↑" : change < 0 ? "↓" : ""} {Math.abs(Math.round(change))}%
          </span>{" "}
          {change > 0 ? "more" : change < 0 ? "less" : "the same"} than {prevName} ({formatGHS(previous.total)})
        </p>
      );
    const weeks = byWeekOfMonth(rows, range.from);
    const budgetLines = budgetProgress(rows, budgets, categories);
    body = (
      <>
        {cats.length > 0 && (
          <Panel title="Where the most money goes">
            <ol className="grid gap-3 sm:grid-cols-3">
              {cats.slice(0, 3).map((c, i) => (
                <li key={c.categoryId} className="rounded-xl border p-3">
                  <span className="text-xs text-muted-foreground">#{i + 1}</span>
                  <div className="flex items-center gap-2 font-medium">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                    {c.name}
                  </div>
                  <div className="tabular mt-1 font-heading text-xl font-bold">{formatGHS(c.total)}</div>
                  <div className="text-xs text-muted-foreground">{Math.round(c.share * 100)}% of the month</div>
                </li>
              ))}
            </ol>
          </Panel>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Week by week">
            <DailyBars data={weeks.map((w) => ({ label: w.label, total: w.total, tooltipLabel: `${shortDate(w.from)} to ${shortDate(w.to)}` }))} />
          </Panel>
          <Panel title="Last 6 months">
            <DailyBars data={trend.map((m, i) => ({ label: m.label, total: m.total, highlight: i === trend.length - 1, tooltipLabel: m.label }))} />
          </Panel>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="By category">
            <CategoryDonut data={cats} total={total} />
          </Panel>
          <Panel title="Category totals">
            <CategoryTable rows={cats} total={total} />
          </Panel>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {budgetLines.length > 0 && (
            <Panel title="Budget vs actual">
              <BudgetBars lines={budgetLines} />
            </Panel>
          )}
          <Panel title="Recorded by">
            <MemberTable rows={people} />
          </Panel>
        </div>
      </>
    );
  }

  if (view === "custom") {
    const span = daysInRange(range).length;
    body = (
      <>
        {span <= 62 && (
          <Panel title="Day by day">
            <DailyBars
              data={byDay(rows, range).map((d) => ({
                label: span <= 8 ? weekdayShort(d.date) : String(Number(d.date.slice(8))),
                total: d.total,
                tooltipLabel: longDate(d.date),
              }))}
            />
          </Panel>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="By category">
            <CategoryTable rows={cats} total={total} />
          </Panel>
          <Panel title="Recorded by">
            <MemberTable rows={people} />
          </Panel>
        </div>
        <section>
          <h2 className="mb-3 font-heading text-lg font-semibold">Expenses</h2>
          <ExpenseList expenses={rows} categories={categories} members={members} today={today} showActions />
        </section>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold tracking-tight">Reports</h1>
        <ExportButtons query={exportQuery} />
      </div>
      <PeriodNav view={view} date={date} range={range} today={today} />
      <section aria-labelledby="period-total">
        <p id="period-total" className="text-sm font-medium text-muted-foreground">
          Spent, {title}
        </p>
        <p className="tabular mt-1 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">{formatGHS(total)}</p>
        <div className="mt-1">{headline}</div>
        <p className="mt-1 text-sm text-muted-foreground">
          {rows.length} {rows.length === 1 ? "expense" : "expenses"}
        </p>
      </section>
      <IncomeReport
        title={title}
        flow={periodFlow(incomeRows, rows)}
        sources={incomeBySource(incomeRows, sources)}
        receivers={incomeByMember(incomeRows, members)}
        months={view === "month" ? monthlyFlow(fetchedIncome, fetched, range.from, 6) : undefined}
      />
      {body}
    </div>
  );
}

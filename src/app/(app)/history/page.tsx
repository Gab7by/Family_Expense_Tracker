import { Suspense } from "react";
import { ExpenseList } from "@/components/ExpenseList";
import { ExportButtons } from "@/components/ExportButtons";
import { HistoryFilters } from "@/components/HistoryFilters";
import { IncomeList } from "@/components/IncomeList";
import { TypeSwitch } from "@/components/TypeSwitch";
import { sumPesewas } from "@/lib/aggregate";
import { sumIncome } from "@/lib/balance";
import { listCategories, listExpenses, listIncome, listIncomeSources, listMembers } from "@/lib/data";
import { HISTORY_LIMIT, historyType, parseHistoryParams, parseIncomeHistoryParams, type SearchParams } from "@/lib/history-params";
import { formatGHS } from "@/lib/money";
import { todayInAccra } from "@/lib/periods";

export const metadata = { title: "History · Family Expenses" };

function exportQueryFor(sp: SearchParams, income: boolean): string {
  const q = new URLSearchParams({ source: "history" });
  if (income) q.set("type", "income");
  for (const k of ["q", "category", "member", "from", "to"]) {
    const v = sp[k];
    if (typeof v === "string" && v) q.set(k, v);
  }
  return q.toString();
}

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const sp = await searchParams;
  const type = historyType(sp);
  const today = todayInAccra();

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-heading text-3xl font-bold tracking-tight">History</h1>
        <TypeSwitch
          label="Show expenses or income"
          items={[
            { href: "/history", label: "Expenses", current: type === "expense" },
            { href: "/history?type=income", label: "Income", current: type === "income" },
          ]}
        />
      </div>
      <ExportButtons query={exportQueryFor(sp, type === "income")} />
    </div>
  );
  const limitNote = (n: number) =>
    n >= HISTORY_LIMIT && (
      <p className="rounded-lg bg-muted px-3 py-2 text-sm">Showing the latest {HISTORY_LIMIT}. Narrow the dates to see older ones.</p>
    );

  if (type === "income") {
    const [income, sources, members] = await Promise.all([
      listIncome(parseIncomeHistoryParams(sp)),
      listIncomeSources({ includeArchived: true }),
      listMembers({ includeHidden: true }),
    ]);
    return (
      <div className="space-y-5">
        {header}
        <Suspense>
          <HistoryFilters
            key="income"
            kind="income"
            categories={sources}
            members={members.filter((m) => m.active || income.some((i) => i.recordedBy === m.id || i.receivedBy === m.id))}
            today={today}
          />
        </Suspense>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {income.length} income {income.length === 1 ? "entry" : "entries"}, totalling{" "}
          <span className="tabular font-semibold text-foreground">{formatGHS(sumIncome(income))}</span>
        </p>
        {limitNote(income.length)}
        <IncomeList income={income} sources={sources} members={members} today={today} showActions />
      </div>
    );
  }

  const [expenses, categories, members] = await Promise.all([
    listExpenses(parseHistoryParams(sp)),
    listCategories({ includeArchived: true }),
    listMembers({ includeHidden: true }),
  ]);
  return (
    <div className="space-y-5">
      {header}
      <Suspense>
        <HistoryFilters
          key="expense"
          categories={categories}
          members={members.filter((m) => m.active || expenses.some((e) => e.recordedBy === m.id))}
          today={today}
        />
      </Suspense>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}, totalling{" "}
        <span className="tabular font-semibold text-foreground">{formatGHS(sumPesewas(expenses))}</span>
      </p>
      {limitNote(expenses.length)}
      <ExpenseList expenses={expenses} categories={categories} members={members} today={today} showActions />
    </div>
  );
}

import type { CategoryTotal } from "@/lib/aggregate";
import { topWithOther } from "@/lib/chart-data";
import { formatGHS } from "@/lib/money";

/** The dashboard's signature: this month's total in large type over a strip showing how it splits. */
export function MonthHero({ monthLabel, total, categories }: { monthLabel: string; total: number; categories: CategoryTotal[] }) {
  const slices = topWithOther(categories, 5);
  return (
    <section aria-labelledby="month-total">
      <p id="month-total" className="text-sm font-medium text-muted-foreground">
        Spent in {monthLabel}
      </p>
      <p className="tabular mt-1 font-heading text-5xl font-extrabold tracking-tight sm:text-6xl">{formatGHS(total)}</p>
      <div className="mt-4 flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {slices.map((s) => (
          <span key={s.categoryId} title={`${s.name}: ${formatGHS(s.total)}`} style={{ width: `${s.share * 100}%`, backgroundColor: s.color }} />
        ))}
      </div>
    </section>
  );
}

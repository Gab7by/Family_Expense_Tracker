import Link from "next/link";
import { formatGHS } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  balance: number;
  totalIncome: number;
  totalExpenses: number;
  opening: number;
  monthLabel: string;
  monthIn: number;
  monthOut: number;
};

/** Money the family has now: opening balance + all income − all expenses, with the parts underneath. */
export function BalanceCard({ balance, totalIncome, totalExpenses, opening, monthLabel, monthIn, monthOut }: Props) {
  const negative = balance < 0;
  return (
    <section aria-labelledby="balance-label" className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p id="balance-label" className="text-sm font-medium text-muted-foreground">
            Available balance
          </p>
          <p className={cn("tabular mt-1 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl", negative && "text-destructive")}>
            {formatGHS(balance)}
          </p>
          {negative && <p className="mt-1 text-sm text-destructive">More has gone out than came in.</p>}
        </div>
        <Link
          href="/add?type=income"
          className="inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold text-primary hover:border-primary"
        >
          Add income
        </Link>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Total income</dt>
          <dd className="tabular font-heading text-base font-bold text-primary sm:text-lg">{formatGHS(totalIncome)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Total expenses</dt>
          <dd className="tabular font-heading text-base font-bold sm:text-lg">{formatGHS(totalExpenses)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">
        In {monthLabel} you received <span className="tabular font-semibold text-foreground">{formatGHS(monthIn)}</span> and spent{" "}
        <span className="tabular font-semibold text-foreground">{formatGHS(monthOut)}</span>.
        {opening > 0 && (
          <>
            {" "}
            The balance includes the <span className="tabular font-semibold text-foreground">{formatGHS(opening)}</span> you already had.
          </>
        )}
      </p>
    </section>
  );
}

import { AlertTriangle } from "lucide-react";
import type { BudgetLine } from "@/lib/aggregate";
import { formatGHS } from "@/lib/money";

export function BudgetBars({ lines }: { lines: BudgetLine[] }) {
  return (
    <ul className="space-y-4">
      {lines.map((b) => {
        const over = b.ratio >= 1;
        const near = !over && b.ratio >= 0.8;
        return (
          <li key={b.categoryId}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium">{b.name}</span>
              <span className="tabular shrink-0 text-muted-foreground">
                <span className="font-semibold text-foreground">{formatGHS(b.spent)}</span> of {formatGHS(b.limit)}
              </span>
            </div>
            <div
              className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`${b.name} budget`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.min(b.ratio, 1) * 100)}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(b.ratio, 1) * 100}%`,
                  backgroundColor: over ? "var(--destructive)" : near ? "var(--warn)" : "var(--primary)",
                }}
              />
            </div>
            {(over || near) && (
              <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${over ? "text-destructive" : "text-warn"}`}>
                <AlertTriangle className="size-3.5" aria-hidden />
                {over ? `Over budget by ${formatGHS(b.spent - b.limit)}` : `${Math.round(b.ratio * 100)}% used`}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

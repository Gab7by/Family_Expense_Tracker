import type { CategoryTotal } from "@/lib/aggregate";
import { formatGHS } from "@/lib/money";

export function CategoryTable({
  rows,
  total,
  heading = "Category",
  emptyText = "Nothing spent in this period.",
}: {
  rows: CategoryTotal[];
  total: number;
  heading?: string;
  emptyText?: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-muted-foreground">
        <tr>
          <th className="pb-2 font-medium">{heading}</th>
          <th className="pb-2 text-right font-medium">Amount</th>
          <th className="w-14 pb-2 text-right font-medium">Share</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((r) => (
          <tr key={r.categoryId}>
            <td className="py-2 pr-2">
              <span className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                {r.name}
              </span>
            </td>
            <td className="tabular py-2 text-right font-medium whitespace-nowrap">{formatGHS(r.total)}</td>
            <td className="tabular py-2 text-right text-muted-foreground">{Math.round(r.share * 100)}%</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2">
          <td className="pt-2 font-semibold">Total</td>
          <td className="tabular pt-2 text-right font-bold whitespace-nowrap">{formatGHS(total)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

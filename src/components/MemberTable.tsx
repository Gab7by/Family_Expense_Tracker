import type { MemberTotal } from "@/lib/aggregate";
import { formatGHS } from "@/lib/money";

export function MemberTable({ rows, noun = ["expense", "expenses"] }: { rows: MemberTotal[]; noun?: [string, string] }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Nothing recorded in this period.</p>;
  return (
    <ul className="divide-y text-sm">
      {rows.map((r) => (
        <li key={r.memberId} className="flex items-baseline justify-between gap-3 py-2">
          <span className="font-medium">{r.name}</span>
          <span className="text-muted-foreground">
            {r.count} {r.count === 1 ? noun[0] : noun[1]}
          </span>
          <span className="tabular ml-auto font-semibold">{formatGHS(r.total)}</span>
        </li>
      ))}
    </ul>
  );
}

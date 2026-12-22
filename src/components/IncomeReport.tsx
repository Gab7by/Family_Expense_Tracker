import { CategoryTable } from "@/components/CategoryTable";
import { MemberTable } from "@/components/MemberTable";
import { Panel } from "@/components/Panel";
import { percentChange } from "@/lib/aggregate";
import type { CategoryTotal, MemberTotal } from "@/lib/aggregate";
import type { Flow, MonthFlow } from "@/lib/balance";
import { formatGHS } from "@/lib/money";
import { cn } from "@/lib/utils";

const signed = (n: number) => (n > 0 ? `+${formatGHS(n)}` : formatGHS(n));

/** Income, expenses and what was left for one report period, with income by source and by who received it. */
export function IncomeReport({ title, flow, sources, receivers, months }: { title: string; flow: Flow; sources: CategoryTotal[]; receivers: MemberTotal[]; months?: MonthFlow[] }) {
  return (
    <>
      <Panel title="Income and balance">
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Income</dt>
            <dd className="tabular font-heading text-base font-bold text-primary sm:text-xl">{formatGHS(flow.in)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Expenses</dt>
            <dd className="tabular font-heading text-base font-bold sm:text-xl">{formatGHS(flow.out)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Net</dt>
            <dd className={cn("tabular font-heading text-base font-bold sm:text-xl", flow.net < 0 && "text-destructive")}>{signed(flow.net)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          {flow.net >= 0 ? `Money in was more than money out for ${title}.` : `More went out than came in for ${title}.`}
        </p>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Income by source">
          <CategoryTable rows={sources} total={flow.in} heading="Source" emptyText="No income recorded in this period." />
        </Panel>
        <Panel title="Income by who received it">
          {receivers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No income recorded in this period.</p>
          ) : (
            <MemberTable rows={receivers} noun={["entry", "entries"]} />
          )}
        </Panel>
      </div>
      {months && <MonthsTable months={months} />}
    </>
  );
}

function MonthsTable({ months }: { months: MonthFlow[] }) {
  const current = months[months.length - 1];
  const previous = months[months.length - 2];
  const change = previous ? percentChange(current.in, previous.in) : null;
  return (
    <Panel title="Income and expenses, last 6 months">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="pb-2 font-medium">Month</th>
            <th className="pb-2 text-right font-medium">Income</th>
            <th className="pb-2 text-right font-medium">Expenses</th>
            <th className="pb-2 text-right font-medium">Net</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {months.map((m) => (
            <tr key={m.month} className={m === current ? "font-semibold" : undefined}>
              <td className="py-2">{m.label}</td>
              <td className="tabular py-2 text-right whitespace-nowrap">{formatGHS(m.in)}</td>
              <td className="tabular py-2 text-right whitespace-nowrap">{formatGHS(m.out)}</td>
              <td className={cn("tabular py-2 text-right whitespace-nowrap", m.net < 0 && "text-destructive")}>{signed(m.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {previous && (
        <p className="mt-3 text-sm text-muted-foreground">
          {change === null
            ? `No income in ${previous.label} to compare with.`
            : `Income is ${Math.abs(Math.round(change))}% ${change > 0 ? "more" : change < 0 ? "less" : "the same"} than ${previous.label} (${formatGHS(previous.in)}).`}
        </p>
      )}
    </Panel>
  );
}

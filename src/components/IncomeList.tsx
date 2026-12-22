import { Pencil } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/CategoryIcon";
import { DeleteExpenseButton } from "@/components/DeleteExpenseButton";
import { formatGHS } from "@/lib/money";
import type { Income, IncomeSource, ISODate, Member } from "@/lib/types";
import { dayLabel } from "@/components/ExpenseList";

type Props = {
  income: Income[];
  sources: IncomeSource[];
  members: Member[];
  today: ISODate;
  showActions?: boolean;
};

/** Income entries: compact rows on phones, a table on wider screens. Mirrors ExpenseList. */
export function IncomeList({ income, sources, members, today, showActions }: Props) {
  const cat = new Map(sources.map((c) => [c.id, c]));
  const who = new Map(members.map((m) => [m.id, m.displayName]));

  if (income.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No income to show.</p>;
  }

  return (
    <>
      {/* Phones: compact rows */}
      <ul className="divide-y rounded-2xl border bg-card md:hidden">
        {income.map((e) => {
          const c = cat.get(e.sourceId);
          return (
            <li key={e.id} className="flex items-start gap-3 px-4 py-3">
              <span
                className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: c?.color ?? "#9aa5a0" }}
              >
                <CategoryIcon icon={c?.icon ?? "tag"} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium">{e.description}</span>
                  <span className="tabular shrink-0 font-semibold text-primary">+{formatGHS(e.amountPesewas)}</span>
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {c?.name ?? "Unknown"}, {dayLabel(e.receivedDate, today)}, by {who.get(e.recordedBy) ?? "someone"}
                  {e.receivedBy && `, received by ${who.get(e.receivedBy) ?? "someone"}`}
                  {e.updatedBy && e.updatedBy !== e.recordedBy && `. Edited by ${who.get(e.updatedBy) ?? "someone"}`}
                </div>
                {showActions && (
                  <div className="mt-2 flex gap-1">
                    <Link
                      href={`/income/${e.id}/edit`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent"
                    >
                      <Pencil className="size-3.5" aria-hidden /> Edit
                    </Link>
                    <DeleteExpenseButton id={e.id} description={e.description} kind="income" />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Tablets and desktops: table */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Date</th>
              <th className="px-4 py-2.5 font-medium">Description</th>
              <th className="px-4 py-2.5 font-medium">Source</th>
              <th className="px-4 py-2.5 font-medium">Recorded by</th>
              <th className="px-4 py-2.5 text-right font-medium">Amount</th>
              {showActions && <th className="px-2 py-2.5"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {income.map((e) => {
              const c = cat.get(e.sourceId);
              return (
                <tr key={e.id} className="align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{dayLabel(e.receivedDate, today)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{e.description}</div>
                    {(e.receivedBy || e.notes) && (
                      <div className="text-xs text-muted-foreground">
                        {e.receivedBy && `Received by ${who.get(e.receivedBy) ?? "someone"}`}
                        {e.receivedBy && e.notes && ". "}
                        {e.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c?.color ?? "#9aa5a0" }} aria-hidden />
                      {c?.name ?? "Unknown"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {who.get(e.recordedBy) ?? "Unknown"}
                    {e.updatedBy && e.updatedBy !== e.recordedBy && (
                      <div className="text-xs text-muted-foreground">Edited by {who.get(e.updatedBy) ?? "someone"}</div>
                    )}
                  </td>
                  <td className="tabular px-4 py-3 text-right font-semibold whitespace-nowrap text-primary">+{formatGHS(e.amountPesewas)}</td>
                  {showActions && (
                    <td className="px-2 py-2 whitespace-nowrap">
                      <Link
                        href={`/income/${e.id}/edit`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent"
                      >
                        <Pencil className="size-3.5" aria-hidden /> Edit
                      </Link>
                      <DeleteExpenseButton id={e.id} description={e.description} kind="income" />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

import Link from "next/link";
import { MemberAvatar } from "@/components/MemberAvatar";
import { MemberManager } from "@/components/MemberManager";
import { Panel } from "@/components/Panel";
import { getCurrentMember } from "@/lib/current-member.server";
import { listCategories, listExpenses, listMembers } from "@/lib/data";
import { first } from "@/lib/history-params";
import { memberSummaries, type CountBy, type PeriodStat } from "@/lib/member-stats";
import { formatGHS } from "@/lib/money";
import { monthLongLabel, todayInAccra } from "@/lib/periods";

export const metadata = { title: "Family members · Family Expenses" };

const COUNT_BY: { by: CountBy; label: string; note: string }[] = [
  { by: "recorded", label: "Recorded by", note: "Totals count each expense under the person who recorded it." },
  { by: "bought", label: "Bought for", note: "Totals count each expense under the person it was for or who bought it." },
];

function Stat({ label, stat }: { label: string; stat: PeriodStat }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular mt-0.5 font-heading text-base font-semibold leading-tight">{formatGHS(stat.total)}</dd>
      <dd className="text-xs text-muted-foreground">
        {stat.count} {stat.count === 1 ? "expense" : "expenses"}
      </dd>
    </div>
  );
}

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  const sp = await searchParams;
  const by: CountBy = first(sp.by) === "bought" ? "bought" : "recorded";
  const today = todayInAccra();
  const [expenses, categories, members, current] = await Promise.all([
    listExpenses({}),
    listCategories({ includeArchived: true }),
    listMembers({ includeHidden: true }),
    getCurrentMember(),
  ]);
  const cards = memberSummaries(expenses, members, categories, today, by);

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Family members</h1>

      <div className="space-y-2">
        <nav aria-label="Count by" className="grid grid-cols-2 rounded-xl border bg-card p-1 sm:max-w-sm">
          {COUNT_BY.map((o) => (
            <Link
              key={o.by}
              href={o.by === "recorded" ? "/members" : "/members?by=bought"}
              aria-current={o.by === by ? "page" : undefined}
              className="flex h-10 items-center justify-center rounded-lg text-sm font-medium text-muted-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {o.label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted-foreground">{COUNT_BY.find((o) => o.by === by)!.note}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <section key={c.memberId ?? "none"} className="rounded-2xl border bg-card p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-3">
              <MemberAvatar name={c.name} color={c.color} className="size-10 text-base" />
              <h2 className="font-heading text-lg font-semibold">{c.name}</h2>
              {!c.active && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Hidden</span>}
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <Stat label="Today" stat={c.today} />
              <Stat label="This week" stat={c.week} />
              <Stat label="This month" stat={c.month} />
              <Stat label="All time" stat={c.allTime} />
            </dl>
            <h3 className="mt-4 mb-1.5 text-sm font-medium text-muted-foreground">Top categories in {monthLongLabel(today)}</h3>
            {c.topCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing yet this month.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {c.topCategories.map((t) => (
                  <li key={t.categoryId} className="flex items-center gap-2">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
                    <span className="min-w-0 flex-1">{t.name}</span>
                    <span className="tabular font-medium">{formatGHS(t.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <Panel title="Manage people">
        <MemberManager members={members} currentId={current?.id ?? ""} />
      </Panel>
    </div>
  );
}

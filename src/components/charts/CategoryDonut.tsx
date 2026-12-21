"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryTotal } from "@/lib/aggregate";
import { topWithOther } from "@/lib/chart-data";
import { formatGHS } from "@/lib/money";
import { ChartTooltip } from "./ChartTooltip";

/** Doughnut of the top 5 categories + Other, always with a labelled legend beside it. */
export function CategoryDonut({ data, total }: { data: CategoryTotal[]; total: number }) {
  const slices = topWithOther(data, 5);
  if (slices.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">Nothing spent in this period yet.</p>;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-1 2xl:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="relative mx-auto size-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="total"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              cornerRadius={4}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((s) => (
                <Cell key={s.categoryId} fill={s.color} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground">Total</span>
          <span className="tabular font-heading text-base font-bold">{formatGHS(total)}</span>
        </div>
      </div>
      <ul className="min-w-0 space-y-2 text-sm">
        {slices.map((s) => (
          <li key={s.categoryId} className="flex items-center gap-3">
            <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate" title={s.name}>{s.name}</span>
            <span className="tabular font-semibold">{formatGHS(s.total)}</span>
            <span className="tabular w-10 text-right text-muted-foreground">{Math.round(s.share * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

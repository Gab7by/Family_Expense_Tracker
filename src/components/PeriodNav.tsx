"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { periodLabel, rangeLabel, shiftPeriod } from "@/lib/periods";
import type { ReportView } from "@/lib/report-params";
import type { DateRange, ISODate } from "@/lib/types";
import { cn } from "@/lib/utils";

const VIEWS: { view: ReportView; label: string }[] = [
  { view: "day", label: "Daily" },
  { view: "week", label: "Weekly" },
  { view: "month", label: "Monthly" },
  { view: "custom", label: "Custom" },
];

const arrow = "inline-flex size-11 items-center justify-center rounded-xl border bg-card hover:border-primary";

export function PeriodNav({ view, date, range, today }: { view: ReportView; date: ISODate; range: DateRange; today: ISODate }) {
  const router = useRouter();
  const go = (params: Record<string, string>) => router.push(`/reports?${new URLSearchParams(params).toString()}`);

  return (
    <div className="space-y-3">
      <nav aria-label="Report type" className="grid grid-cols-4 rounded-xl border bg-card p-1">
        {VIEWS.map((v) => (
          <Link
            key={v.view}
            href={`/reports?view=${v.view}&date=${date}`}
            aria-current={v.view === view ? "page" : undefined}
            className="flex h-10 items-center justify-center rounded-lg text-sm font-medium text-muted-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {view === "custom" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            From
            <input
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => e.target.value && go({ view, from: e.target.value, to: range.to })}
              className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            To
            <input
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => e.target.value && go({ view, from: range.from, to: e.target.value })}
              className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            />
          </label>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Link href={`/reports?view=${view}&date=${shiftPeriod(view, date, -1)}`} className={arrow} aria-label={`Previous ${view}`}>
            <ChevronLeft className="size-5" />
          </Link>
          <label className="relative flex h-11 flex-1 items-center justify-center rounded-xl border bg-card px-3 text-center font-heading font-semibold hover:border-primary">
            {periodLabel(view, date)}
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && go({ view, date: e.target.value })}
              aria-label="Jump to a date"
              onClick={(e) => e.currentTarget.showPicker?.()}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          {shiftPeriod(view, date, 1) > today ? (
            <span className={cn(arrow, "opacity-40")} aria-disabled>
              <ChevronRight className="size-5" />
            </span>
          ) : (
            <Link href={`/reports?view=${view}&date=${shiftPeriod(view, date, 1)}`} className={arrow} aria-label={`Next ${view}`}>
              <ChevronRight className="size-5" />
            </Link>
          )}
        </div>
      )}
      {view === "custom" && <p className="text-sm text-muted-foreground">{rangeLabel(range)}</p>}
    </div>
  );
}

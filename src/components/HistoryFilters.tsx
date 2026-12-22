"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { periodRange } from "@/lib/periods";
import type { Category, ISODate, Member } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = { categories: Category[]; members: Member[]; today: ISODate; kind?: "expense" | "income" };

const selectClass = "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm";

export function HistoryFilters({ categories, members, today, kind = "expense" }: Props) {
  const groupLabel = kind === "income" ? "Source" : "Category";
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Debounced search: wait until typing pauses.
  useEffect(() => {
    if ((params.get("q") ?? "") === q.trim()) return;
    const t = setTimeout(() => update({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const quick = [
    { label: "Today", range: periodRange("day", today) },
    { label: "This week", range: periodRange("week", today) },
    { label: "This month", range: periodRange("month", today) },
  ];
  const hasFilters = ["q", "category", "member", "from", "to"].some((k) => params.get(k));

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by description"
          aria-label="Search by description"
          className="h-11 bg-card pl-9 text-base"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <select aria-label={groupLabel} className={selectClass} value={params.get("category") ?? ""} onChange={(e) => update({ category: e.target.value || null })}>
          <option value="">{kind === "income" ? "All sources" : "All categories"}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.archived ? " (archived)" : ""}
            </option>
          ))}
        </select>
        <select aria-label="Family member" className={selectClass} value={params.get("member") ?? ""} onChange={(e) => update({ member: e.target.value || null })}>
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          From
          <input type="date" className={selectClass} value={from} max={to || undefined} onChange={(e) => update({ from: e.target.value || null })} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          To
          <input type="date" className={selectClass} value={to} min={from || undefined} onChange={(e) => update({ to: e.target.value || null })} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {quick.map(({ label, range }) => {
          const active = from === range.from && to === range.to;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => update({ from: range.from, to: range.to })}
              className={cn(
                "h-9 rounded-full border bg-card px-3.5 text-sm font-medium hover:border-primary",
                active && "border-primary bg-accent text-accent-foreground",
              )}
            >
              {label}
            </button>
          );
        })}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              router.replace(kind === "income" ? `${pathname}?type=income` : pathname, { scroll: false });
            }}
            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden /> Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

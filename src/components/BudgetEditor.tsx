"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { setBudget } from "@/app/actions/budgets";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatGHS, parseAmount, pesewasToInput } from "@/lib/money";
import type { Budget, Category } from "@/lib/types";

function BudgetRow({ category, limit }: { category: Category; limit: number | null }) {
  const router = useRouter();
  const saved = limit === null ? "" : pesewasToInput(limit);
  const [value, setValue] = useState(saved);
  const [busy, setBusy] = useState(false);
  const inputId = `budget-${category.id}`;

  const save = async () => {
    const next = value.trim();
    // Unchanged (including "1500" vs "1,500.00"): nothing to save.
    if (next === saved || (next !== "" && parseAmount(next) === limit)) return;
    setBusy(true);
    const res = await callAction(() => setBudget(category.id, next));
    setBusy(false);
    if (!res.ok) {
      toast.error(`${category.name}: ${res.error}`);
      return;
    }
    toast.success(res.data === null ? `Removed the budget for ${category.name}` : `${category.name} budget set to ${formatGHS(res.data)} a month`);
    setValue(res.data === null ? "" : pesewasToInput(res.data));
    router.refresh();
  };

  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: category.color }}>
        <CategoryIcon icon={category.icon} className="size-4" />
      </span>
      <label htmlFor={inputId} className="min-w-0 flex-1 text-sm font-medium">
        {category.name}
      </label>
      <div className="flex h-11 w-36 shrink-0 items-center rounded-lg border border-input bg-card pl-3 focus-within:ring-2 focus-within:ring-ring/50">
        <span className="text-sm text-muted-foreground" aria-hidden>
          GH₵
        </span>
        <input
          id={inputId}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder="No budget"
          disabled={busy}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="tabular h-full w-full min-w-0 bg-transparent px-2 text-right text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
    </li>
  );
}

/** One monthly limit per active category, saved when the box loses focus. Clear a box to remove its budget. */
export function BudgetEditor({ categories, budgets }: { categories: Category[]; budgets: Budget[] }) {
  const limits = new Map(budgets.map((b) => [b.categoryId, b.monthlyLimitPesewas]));
  return (
    <ul className="divide-y">
      {categories
        .filter((c) => !c.archived)
        .map((c) => (
          <BudgetRow key={c.id} category={c} limit={limits.get(c.id) ?? null} />
        ))}
    </ul>
  );
}

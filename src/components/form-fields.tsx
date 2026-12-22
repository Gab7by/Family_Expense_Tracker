"use client";

import type { Ref } from "react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Label } from "@/components/ui/label";
import { formatGHS, parseAmount } from "@/lib/money";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The big GH₵ amount box shared by the expense and income forms. */
export function AmountField({
  value,
  onChange,
  error,
  autoFocus,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const preview = parseAmount(value);
  return (
    <div>
      <Label htmlFor="amount" className="text-sm text-muted-foreground">
        Amount
      </Label>
      <div
        className={cn(
          "mt-1 flex items-baseline gap-2 border-b-2 border-input pb-1 focus-within:border-primary",
          error && "border-destructive focus-within:border-destructive",
        )}
      >
        <span className="font-heading text-3xl font-semibold text-muted-foreground">GH₵</span>
        <input
          ref={inputRef}
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "amount-error" : undefined}
          className="tabular min-w-0 flex-1 bg-transparent font-heading text-5xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/40"
        />
      </div>
      {error ? (
        <p id="amount-error" className="mt-1 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : (
        preview !== null && <p className="mt-1 text-sm text-muted-foreground">{formatGHS(preview)}</p>
      )}
    </div>
  );
}

/** Tappable coloured chips for picking one category or income source. */
export function ChipPicker({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: Category[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map((c) => {
          const selected = value === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(c.id)}
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm font-medium transition-colors hover:border-foreground/30",
                selected && "border-transparent text-white",
              )}
              style={selected ? { backgroundColor: c.color } : undefined}
            >
              <CategoryIcon icon={c.icon} className="size-4 shrink-0" />
              <span className="text-left">
                {c.name}
                {c.archived && " (archived)"}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
    </fieldset>
  );
}

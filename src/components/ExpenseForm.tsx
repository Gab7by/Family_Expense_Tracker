"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createExpense, updateExpense } from "@/app/actions/expenses";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOnline } from "@/hooks/use-online";
import { callAction } from "@/lib/call-action";
import { effectiveDate, valuesAfterSave } from "@/lib/expense-form-state";
import { formatGHS, parseAmount, pesewasToInput } from "@/lib/money";
import { expenseInputSchema, type ExpenseFormValues } from "@/lib/schemas";
import type { Category, Expense, ISODate, Member } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  mode: "create" | "edit";
  expense?: Expense;
  categories: Category[];
  members: Member[];
  today: ISODate;
};

type Field = keyof ExpenseFormValues;

const newId = () => crypto.randomUUID();

function initialValues(expense: Expense | undefined, today: ISODate): ExpenseFormValues {
  return {
    clientRequestId: newId(),
    description: expense?.description ?? "",
    amount: expense ? pesewasToInput(expense.amountPesewas) : "",
    categoryId: expense?.categoryId ?? "",
    expenseDate: expense?.expenseDate ?? today,
    purchasedBy: expense?.purchasedBy ?? "",
    notes: expense?.notes ?? "",
  };
}

export function ExpenseForm({ mode, expense, categories, members, today }: Props) {
  const router = useRouter();
  const online = useOnline();
  const [values, setValues] = useState<ExpenseFormValues>(() => initialValues(expense, today));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [pending, start] = useTransition();
  // A new entry's date follows "today" until the person changes it (see effectiveDate).
  const [dateTouched, setDateTouched] = useState(mode === "edit");
  const dateValue = effectiveDate(values.expenseDate, dateTouched, today);
  const [moreOpen, setMoreOpen] = useState(Boolean(expense?.purchasedBy || expense?.notes));
  const amountRef = useRef<HTMLInputElement>(null);

  const set = <K extends Field>(key: K, value: ExpenseFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (addAnother: boolean) => {
    const toSave = { ...values, expenseDate: dateValue };
    const check = expenseInputSchema.safeParse(toSave);
    if (!check.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of check.error.issues) {
        const key = issue.path[0] as Field;
        next[key] ??= issue.message;
      }
      setErrors(next);
      toast.error(check.error.issues[0].message);
      return;
    }
    start(async () => {
      // callAction: a dropped connection comes back as an error here instead of the error screen,
      // so everything typed stays, including the same clientRequestId, and a retry can't double-save.
      const res = await callAction(() =>
        mode === "edit" && expense ? updateExpense(expense.id, toSave) : createExpense(toSave),
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const categoryName = categories.find((c) => c.id === values.categoryId)?.name ?? "";
      const amount = formatGHS(check.data.amountPesewas);
      if (mode === "edit") {
        toast.success(`Updated ${amount} for ${categoryName}`);
        router.back();
        return;
      }
      toast.success(`Saved ${amount} for ${categoryName}`);
      if (addAnother) {
        setValues(valuesAfterSave(toSave, { dateTouched, today, newId }));
        setErrors({});
        amountRef.current?.focus();
      } else {
        router.push("/");
      }
    });
  };

  const preview = parseAmount(values.amount);
  const disabled = pending || !online;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      className="space-y-6"
    >
      <div>
        <Label htmlFor="amount" className="text-sm text-muted-foreground">
          Amount
        </Label>
        <div
          className={cn(
            "mt-1 flex items-baseline gap-2 border-b-2 border-input pb-1 focus-within:border-primary",
            errors.amount && "border-destructive focus-within:border-destructive",
          )}
        >
          <span className="font-heading text-3xl font-semibold text-muted-foreground">GH₵</span>
          <input
            ref={amountRef}
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            autoFocus={mode === "create"}
            placeholder="0.00"
            value={values.amount}
            onChange={(e) => set("amount", e.target.value)}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? "amount-error" : undefined}
            className="tabular min-w-0 flex-1 bg-transparent font-heading text-5xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/40"
          />
        </div>
        {errors.amount ? (
          <p id="amount-error" className="mt-1 text-sm font-medium text-destructive">
            {errors.amount}
          </p>
        ) : (
          preview !== null && <p className="mt-1 text-sm text-muted-foreground">{formatGHS(preview)}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">What was it for?</Label>
        <Input
          id="description"
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="e.g. Rice, oil and tomatoes"
          maxLength={120}
          className="h-12 text-base"
          aria-invalid={Boolean(errors.description)}
        />
        {errors.description && <p className="text-sm font-medium text-destructive">{errors.description}</p>}
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Category</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
          {categories.map((c) => {
            const selected = values.categoryId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set("categoryId", c.id)}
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
        {errors.categoryId && <p className="text-sm font-medium text-destructive">{errors.categoryId}</p>}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="date">Date</Label>
        <Input
          id="date"
          type="date"
          value={dateValue}
          max={today}
          onChange={(e) => {
            setDateTouched(true);
            set("expenseDate", e.target.value);
          }}
          className="h-12 w-auto text-base"
          aria-invalid={Boolean(errors.expenseDate)}
        />
        {errors.expenseDate && <p className="text-sm font-medium text-destructive">{errors.expenseDate}</p>}
      </div>

      <div className="rounded-xl border bg-card">
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium"
        >
          More details (optional)
          <ChevronDown className={cn("size-4 transition-transform", moreOpen && "rotate-180")} aria-hidden />
        </button>
        {moreOpen && (
          <div className="space-y-4 border-t px-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="purchasedBy">Who was it for, or who bought it?</Label>
              <select
                id="purchasedBy"
                value={values.purchasedBy}
                onChange={(e) => set("purchasedBy", e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base"
              >
                <option value="">Not specified</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={values.notes}
                onChange={(e) => set("notes", e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Anything else worth remembering"
                className="text-base"
              />
              {errors.notes && <p className="text-sm font-medium text-destructive">{errors.notes}</p>}
            </div>
          </div>
        )}
      </div>

      {!online && <p className="text-sm font-medium text-warn">You&apos;re offline. Reconnect to save.</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" className="h-12 text-base sm:flex-1" disabled={disabled}>
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Save"}
        </Button>
        {mode === "create" && (
          <Button type="button" variant="outline" className="h-12 text-base sm:flex-1" disabled={disabled} onClick={() => submit(true)}>
            Save &amp; add another
          </Button>
        )}
        {mode === "edit" && (
          <Button type="button" variant="ghost" className="h-12 text-base" onClick={() => router.back()}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

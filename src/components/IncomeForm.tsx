"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createIncome, updateIncome } from "@/app/actions/income";
import { AmountField, ChipPicker } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOnline } from "@/hooks/use-online";
import { callAction } from "@/lib/call-action";
import { effectiveDate, incomeValuesAfterSave } from "@/lib/expense-form-state";
import { formatGHS, pesewasToInput } from "@/lib/money";
import { incomeInputSchema, type IncomeFormValues } from "@/lib/schemas";
import type { Income, IncomeSource, ISODate, Member } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  mode: "create" | "edit";
  income?: Income;
  sources: IncomeSource[];
  members: Member[];
  today: ISODate;
};

type Field = keyof IncomeFormValues;

const newId = () => crypto.randomUUID();

function initialValues(income: Income | undefined, today: ISODate): IncomeFormValues {
  return {
    clientRequestId: newId(),
    description: income?.description ?? "",
    amount: income ? pesewasToInput(income.amountPesewas) : "",
    sourceId: income?.sourceId ?? "",
    receivedDate: income?.receivedDate ?? today,
    receivedBy: income?.receivedBy ?? "",
    notes: income?.notes ?? "",
  };
}

export function IncomeForm({ mode, income, sources, members, today }: Props) {
  const router = useRouter();
  const online = useOnline();
  const [values, setValues] = useState<IncomeFormValues>(() => initialValues(income, today));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [pending, start] = useTransition();
  const [dateTouched, setDateTouched] = useState(mode === "edit");
  const dateValue = effectiveDate(values.receivedDate, dateTouched, today);
  const [notesOpen, setNotesOpen] = useState(Boolean(income?.notes));
  const amountRef = useRef<HTMLInputElement>(null);

  const set = <K extends Field>(key: K, value: IncomeFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (addAnother: boolean) => {
    const toSave = { ...values, receivedDate: dateValue };
    const check = incomeInputSchema.safeParse(toSave);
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
      // Same safety as expenses: a dropped connection keeps the form and its request id.
      const res = await callAction(() => (mode === "edit" && income ? updateIncome(income.id, toSave) : createIncome(toSave)));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const sourceName = sources.find((s) => s.id === values.sourceId)?.name ?? "";
      const amount = formatGHS(check.data.amountPesewas);
      if (mode === "edit") {
        toast.success(`Updated ${amount} income from ${sourceName}`);
        router.back();
        return;
      }
      toast.success(`Saved ${amount} income from ${sourceName}`);
      if (addAnother) {
        setValues(incomeValuesAfterSave(toSave, { dateTouched, today, newId }));
        setErrors({});
        amountRef.current?.focus();
      } else {
        router.push("/");
      }
    });
  };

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
      <AmountField
        value={values.amount}
        onChange={(v) => set("amount", v)}
        error={errors.amount}
        autoFocus={mode === "create"}
        inputRef={amountRef}
      />

      <div className="space-y-2">
        <Label htmlFor="description">Where did it come from?</Label>
        <Input
          id="description"
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="e.g. December salary"
          maxLength={120}
          className="h-12 text-base"
          aria-invalid={Boolean(errors.description)}
        />
        {errors.description && <p className="text-sm font-medium text-destructive">{errors.description}</p>}
      </div>

      <ChipPicker legend="Source" options={sources} value={values.sourceId} onChange={(id) => set("sourceId", id)} error={errors.sourceId} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="date">Date received</Label>
          <Input
            id="date"
            type="date"
            value={dateValue}
            max={today}
            onChange={(e) => {
              setDateTouched(true);
              set("receivedDate", e.target.value);
            }}
            className="h-12 w-auto text-base"
            aria-invalid={Boolean(errors.receivedDate)}
          />
          {errors.receivedDate && <p className="text-sm font-medium text-destructive">{errors.receivedDate}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="receivedBy">Received by (optional)</Label>
          <select
            id="receivedBy"
            value={values.receivedBy}
            onChange={(e) => set("receivedBy", e.target.value)}
            className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base"
          >
            <option value="">Not specified</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <button
          type="button"
          onClick={() => setNotesOpen((o) => !o)}
          aria-expanded={notesOpen}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium"
        >
          Notes (optional)
          <ChevronDown className={cn("size-4 transition-transform", notesOpen && "rotate-180")} aria-hidden />
        </button>
        {notesOpen && (
          <div className="space-y-2 border-t px-4 py-4">
            <Label htmlFor="notes" className="sr-only">
              Notes
            </Label>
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
        )}
      </div>

      {!online && <p className="text-sm font-medium text-warn">You&apos;re offline. Reconnect to save.</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" className="h-12 text-base sm:flex-1" disabled={disabled}>
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Save income"}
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

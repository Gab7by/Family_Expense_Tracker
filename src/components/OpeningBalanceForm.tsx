"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setOpeningBalance } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callAction } from "@/lib/call-action";
import { formatGHS, pesewasToInput } from "@/lib/money";

export function OpeningBalanceForm({ initialPesewas }: { initialPesewas: number }) {
  const router = useRouter();
  const [value, setValue] = useState(initialPesewas > 0 ? pesewasToInput(initialPesewas) : "");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await callAction(() => setOpeningBalance(value));
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.data > 0 ? `Opening balance set to ${formatGHS(res.data)}` : "Opening balance cleared");
          router.refresh();
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="opening-balance">Amount (GH₵)</Label>
        <Input
          id="opening-balance"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="tabular h-11 w-44 text-base"
        />
      </div>
      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

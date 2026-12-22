"use client";

import { Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { restoreExpense } from "@/app/actions/expenses";
import { restoreIncome } from "@/app/actions/income";
import { Button } from "@/components/ui/button";

export type DeletedItem = { id: string; kind: "expense" | "income"; description: string; amount: string; category: string; date: string; deletedAgo: string };

function DeletedRow({ item }: { item: DeletedItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.description}</p>
        <p className="text-xs text-muted-foreground">
          {item.kind === "income" ? `Income from ${item.category}` : item.category}, {item.date}. {item.deletedAgo}
        </p>
      </div>
      <span className={item.kind === "income" ? "tabular text-sm font-semibold text-primary" : "tabular text-sm font-semibold"}>
        {item.kind === "income" ? `+${item.amount}` : item.amount}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await callAction(() => (item.kind === "income" ? restoreIncome(item.id) : restoreExpense(item.id)));
            if (!res.ok) return void toast.error(res.error);
            toast.success(`Restored "${item.description}"`);
            router.refresh();
          })
        }
      >
        <Undo2 className="size-4" /> Restore
      </Button>
    </li>
  );
}

export function RecentlyDeleted({ items }: { items: DeletedItem[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Nothing deleted in the last 30 days.</p>;
  return (
    <>
      <p className="mb-1 text-sm text-muted-foreground">Deleted expenses and income stay here for 30 days and don&apos;t count in any total.</p>
      <ul className="divide-y">
        {items.map((i) => (
          <DeletedRow key={`${i.kind}-${i.id}`} item={i} />
        ))}
      </ul>
    </>
  );
}

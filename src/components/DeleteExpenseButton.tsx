"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { deleteExpense, restoreExpense } from "@/app/actions/expenses";
import { deleteIncome, restoreIncome } from "@/app/actions/income";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Delete with confirmation and an Undo toast, for an expense or (kind="income") an income entry. */
export function DeleteExpenseButton({ id, description, kind = "expense" }: { id: string; description: string; kind?: "expense" | "income" }) {
  const remove = kind === "income" ? deleteIncome : deleteExpense;
  const restore = kind === "income" ? restoreIncome : restoreExpense;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const undo = async () => {
    const res = await callAction(() => restore(id));
    if (res.ok) {
      toast.success(`Restored "${description}"`);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  const confirm = () =>
    start(async () => {
      const res = await callAction(() => remove(id));
      setOpen(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast(`Deleted "${description}"`, { action: { label: "Undo", onClick: undo }, duration: 8000 });
      router.refresh();
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="size-3.5" aria-hidden /> Delete
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{description}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              It stops counting in totals right away. You can restore it from Settings for 30 days.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirm();
              }}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

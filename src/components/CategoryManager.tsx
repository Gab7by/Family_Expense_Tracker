"use client";

import { ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { addCategory, removeCategory, unarchiveCategory, updateCategory } from "@/app/actions/categories";
import { addIncomeSource, removeIncomeSource, unarchiveIncomeSource, updateIncomeSource } from "@/app/actions/income-sources";
import { CategoryIcon } from "@/components/CategoryIcon";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORY_COLORS } from "@/lib/schemas";
import type { Category } from "@/lib/types";

/** The same manager runs expense categories and income sources; this holds what differs. */
const KINDS = {
  category: {
    add: addCategory,
    update: updateCategory,
    remove: removeCategory,
    unarchive: unarchiveCategory,
    noun: "category",
    Noun: "Category",
    plural: "categories",
    entry: "expense",
    entries: "expenses",
  },
  source: {
    add: addIncomeSource,
    update: updateIncomeSource,
    remove: removeIncomeSource,
    unarchive: unarchiveIncomeSource,
    noun: "source",
    Noun: "Source",
    plural: "sources",
    entry: "income entry",
    entries: "income entries",
  },
};
type Kind = keyof typeof KINDS;

function ColorPicker({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {CATEGORY_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={`Colour ${c}`}
          onClick={() => onChange(c)}
          className="size-8 rounded-full ring-offset-2 ring-offset-card aria-checked:ring-2 aria-checked:ring-foreground"
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}

function CategoryEditor({
  kind,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  kind: Kind;
  initial: { name: string; color: string };
  submitLabel: string;
  onSubmit: (v: { name: string; color: string }) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [color, setColor] = useState(initial.color);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          if (await onSubmit({ name, color })) {
            setName(initial.name);
            setColor(initial.color);
          }
        });
      }}
    >
      <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={`${KINDS[kind].Noun} name`} aria-label={`${KINDS[kind].Noun} name`} className="h-11" />
      <ColorPicker value={color} onChange={setColor} label={`${KINDS[kind].Noun} colour`} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || !name.trim()} className="h-10">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} className="h-10">
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function CategoryRow({ category, kind }: { category: Category; kind: Kind }) {
  const k = KINDS[kind];
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();

  const remove = () =>
    start(async () => {
      const res = await callAction(() => k.remove(category.id));
      setConfirming(false);
      if (!res.ok) return void toast.error(res.error);
      toast.success(
        res.data === "deleted"
          ? `Deleted "${category.name}"`
          : `Archived "${category.name}". Past ${k.entries} keep it; it's gone from the Add form.`,
      );
      router.refresh();
    });

  if (editing) {
    return (
      <li className="py-3">
        <CategoryEditor
          kind={kind}
          initial={{ name: category.name, color: category.color }}
          submitLabel="Save"
          onCancel={() => setEditing(false)}
          onSubmit={async (v) => {
            const res = await callAction(() => k.update(category.id, v));
            if (!res.ok) {
              toast.error(res.error);
              return false;
            }
            toast.success(`Saved "${v.name.trim()}"`);
            setEditing(false);
            router.refresh();
            return true;
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: category.color }}>
        <CategoryIcon icon={category.icon} className="size-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium">{category.name}</span>
      <Button variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label={`Edit ${category.name}`}>
        <Pencil className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setConfirming(true)} aria-label={`Remove ${category.name}`} className="text-destructive">
        <Trash2 className="size-4" />
      </Button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove &ldquo;{category.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              If no {k.entry} uses it, it is deleted. If some do, it is archived instead: those {k.entries} keep it, and it leaves the Add form. You can
              bring archived {k.plural} back below.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                remove();
              }}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function ArchivedRow({ category, kind }: { category: Category; kind: Kind }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5">
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
      <span className="min-w-0 flex-1 text-sm text-muted-foreground">{category.name}</span>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await callAction(() => KINDS[kind].unarchive(category.id));
            if (!res.ok) return void toast.error(res.error);
            toast.success(`"${category.name}" is back on the Add form`);
            router.refresh();
          })
        }
      >
        <ArchiveRestore className="size-4" /> Restore
      </Button>
    </li>
  );
}

export function CategoryManager({ categories, kind = "category" }: { categories: Category[]; kind?: Kind }) {
  const k = KINDS[kind];
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);
  const used = new Set(categories.map((c) => c.color));
  const freshColor = CATEGORY_COLORS.find((c) => !used.has(c)) ?? CATEGORY_COLORS[0];

  return (
    <div className="space-y-4">
      <ul className="divide-y">
        {active.map((c) => (
          <CategoryRow key={c.id} category={c} kind={kind} />
        ))}
      </ul>
      {adding ? (
        <div className="rounded-xl border p-3">
          <CategoryEditor
            kind={kind}
            initial={{ name: "", color: freshColor }}
            submitLabel={`Add ${k.noun}`}
            onCancel={() => setAdding(false)}
            onSubmit={async (v) => {
              const res = await callAction(() => k.add(v));
              if (!res.ok) {
                toast.error(res.error);
                return false;
              }
              toast.success(`Added "${v.name.trim()}"`);
              setAdding(false);
              router.refresh();
              return true;
            }}
          />
        </div>
      ) : (
        <Button variant="outline" onClick={() => setAdding(true)} className="h-11">
          <Plus className="size-4" /> Add a {k.noun}
        </Button>
      )}
      {archived.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">Archived</h3>
          <ul className="divide-y">
            {archived.map((c) => (
              <ArchivedRow key={c.id} category={c} kind={kind} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

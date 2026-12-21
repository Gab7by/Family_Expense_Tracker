"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { saveFamilyName } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function FamilyNameForm({ initial }: { initial: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await callAction(() => saveFamilyName(name));
          if (!res.ok) return void toast.error(res.error);
          toast.success("Family name saved");
          router.refresh();
        });
      }}
    >
      <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Family name" className="h-11" />
      <Button type="submit" className="h-11" disabled={pending || !name.trim() || name.trim() === initial}>
        Save
      </Button>
    </form>
  );
}

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match phone", icon: Monitor },
] as const;

const subscribe = () => () => {};

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const current = mounted ? (theme ?? "system") : null;
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 rounded-xl border bg-card p-1 sm:max-w-sm">
      {THEMES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={current === value}
          onClick={() => setTheme(value)}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground aria-checked:bg-primary aria-checked:text-primary-foreground"
        >
          <Icon className="size-4 max-sm:hidden" aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}

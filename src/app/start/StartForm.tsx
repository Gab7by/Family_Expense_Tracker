"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { completeSetup } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function StartForm() {
  const router = useRouter();
  const [familyName, setFamilyName] = useState("");
  const [names, setNames] = useState<string[]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await callAction(() => completeSetup({ familyName, memberNames: names }));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success("Your family is set up");
      router.replace("/who");
    });
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      <div className="space-y-2">
        <Label htmlFor="family">Family name</Label>
        <Input id="family" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="The Mensah family" className="h-12 text-base" autoFocus />
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Who will record expenses?</legend>
        {names.map((n, i) => (
          <div key={i} className="flex gap-2">
            <Input
              aria-label={`Family member ${i + 1}`}
              value={n}
              onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={i === 0 ? "Your name" : "Name"}
              className="h-12 text-base"
            />
            {names.length > 1 && (
              <Button type="button" variant="ghost" size="icon-lg" className="size-12" aria-label={`Remove name ${i + 1}`} onClick={() => setNames(names.filter((_, j) => j !== i))}>
                <X className="size-5" />
              </Button>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => setNames([...names, ""])} disabled={names.length >= 20}>
          <Plus /> Add another person
        </Button>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Setting up…" : "Start"}
      </Button>
    </form>
  );
}

"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { addMember } from "@/app/actions/members";
import { chooseMember } from "@/app/actions/settings";
import { MemberAvatar } from "@/components/MemberAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Member } from "@/lib/types";

export function MemberPicker({ members, currentId }: { members: Member[]; currentId: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [choosing, setChoosing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  const choose = (id: string) => {
    setChoosing(id);
    start(async () => {
      const res = await callAction(() => chooseMember(id));
      if (!res.ok) {
        toast.error(res.error);
        setChoosing(null);
        return;
      }
      router.replace("/");
    });
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await callAction(() => addMember(newName));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const chosen = await callAction(() => chooseMember(res.data.id));
      if (!chosen.ok) {
        toast.error(chosen.error);
        return;
      }
      router.replace("/");
    });
  };

  return (
    <div className="mt-8">
      <ul className="grid grid-cols-2 gap-3">
        {members.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => choose(m.id)}
              disabled={pending}
              className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border bg-card text-base font-semibold transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 aria-[current=true]:border-primary"
              aria-current={m.id === currentId}
            >
              <span className="relative">
                <MemberAvatar name={m.displayName} color={m.color} className="size-10 text-base" />
                {m.id === currentId && <Check className="absolute -right-2 -bottom-1 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" aria-label="current" />}
              </span>
              <span className="max-w-full truncate px-2">{choosing === m.id ? "Opening…" : m.displayName}</span>
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form onSubmit={add} className="mt-6 flex gap-2">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Your name" aria-label="Your name" className="h-11 text-base" autoFocus />
          <Button type="submit" className="h-11" disabled={pending}>
            Add me
          </Button>
        </form>
      ) : (
        <Button variant="link" className="mt-6 px-0" onClick={() => setAdding(true)}>
          Not on the list? Add yourself
        </Button>
      )}
    </div>
  );
}

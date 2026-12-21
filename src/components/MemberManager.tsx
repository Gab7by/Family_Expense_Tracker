"use client";

import { Check, Eye, EyeOff, Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { callAction } from "@/lib/call-action";
import { addMember, renameMember, setMemberActive } from "@/app/actions/members";
import { MemberAvatar } from "@/components/MemberAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Member } from "@/lib/types";

function MemberRow({ member, currentId, canHide }: { member: Member; currentId: string; canHide: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(member.displayName);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      if (name.trim() === member.displayName) return setEditing(false);
      const res = await callAction(() => renameMember(member.id, name));
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Renamed to ${name.trim()}`);
      setEditing(false);
      router.refresh();
    });

  const toggle = () =>
    start(async () => {
      const res = await callAction(() => setMemberActive(member.id, !member.active));
      if (!res.ok) return void toast.error(res.error);
      toast.success(member.active ? `${member.displayName} is hidden from the name list` : `${member.displayName} is back on the name list`);
      router.refresh();
    });

  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <MemberAvatar name={member.displayName} color={member.color} />
      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoFocus
            aria-label={`New name for ${member.displayName}`}
            className="h-10 min-w-0 flex-1"
          />
          <Button type="submit" size="icon" disabled={pending} aria-label="Save name">
            <Check className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => {
              setName(member.displayName);
              setEditing(false);
            }}
            aria-label="Cancel"
          >
            <X className="size-4" />
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate font-medium">
            {member.displayName}
            {member.id === currentId && <span className="ml-1.5 text-sm font-normal text-muted-foreground">(this phone)</span>}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label={`Rename ${member.displayName}`}>
            <Pencil className="size-4" /> <span className="max-sm:sr-only">Rename</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggle}
            disabled={pending || (member.active && !canHide)}
            title={member.active && !canHide ? "Keep at least one person on the list" : undefined}
            aria-label={member.active ? `Hide ${member.displayName}` : `Show ${member.displayName} again`}
          >
            {member.active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            <span className="max-sm:sr-only">{member.active ? "Hide" : "Show"}</span>
          </Button>
        </>
      )}
    </li>
  );
}

/** Add, rename and hide family members. Hidden people keep their history but leave the name picker. */
export function MemberManager({ members, currentId }: { members: Member[]; currentId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const active = members.filter((m) => m.active);
  const hidden = members.filter((m) => !m.active);

  const add = () =>
    start(async () => {
      const res = await callAction(() => addMember(name));
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Added ${name.trim()}`);
      setName("");
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <ul className="divide-y">
        {active.map((m) => (
          <MemberRow key={m.id} member={m} currentId={currentId} canHide={active.length > 1} />
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New person's name" maxLength={40} aria-label="New person's name" className="h-11" />
        <Button type="submit" className="h-11" disabled={pending || !name.trim()}>
          <Plus className="size-4" /> Add
        </Button>
      </form>
      {hidden.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">Hidden</h3>
          <p className="mb-2 text-sm text-muted-foreground">Not on the name list. Their past expenses still count.</p>
          <ul className="divide-y">
            {hidden.map((m) => (
              <MemberRow key={m.id} member={m} currentId={currentId} canHide />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

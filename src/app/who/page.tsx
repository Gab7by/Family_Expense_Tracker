import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/current-member.server";
import { getSettings, listMembers } from "@/lib/data";
import { MemberPicker } from "./MemberPicker";

export const metadata = { title: "Who's recording? · Family Expenses" };

export default async function WhoPage() {
  const settings = await getSettings();
  if (!settings) redirect("/start");
  const [members, current] = await Promise.all([listMembers(), getCurrentMember()]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <p className="text-sm font-medium text-muted-foreground">{settings.familyName}</p>
      <h1 className="mt-1 font-heading text-4xl font-bold tracking-tight">Who&apos;s recording?</h1>
      <p className="mt-2 text-muted-foreground">Tap your name. This phone will remember it.</p>
      <MemberPicker members={members} currentId={current?.id ?? null} />
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav, SideNav } from "@/components/AppNav";
import { MemberAvatar } from "@/components/MemberAvatar";
import { OfflineBanner } from "@/components/OfflineBanner";
import { RefreshOnFocus } from "@/components/RefreshOnFocus";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCurrentMember } from "@/lib/current-member.server";
import { getSettings } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  if (!settings) redirect("/start");
  const member = await getCurrentMember();
  if (!member) redirect("/who");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r bg-sidebar md:block">
        <div className="sticky top-0 flex h-dvh flex-col px-3 py-5">
        <Link href="/" className="px-4 font-heading text-xl font-bold leading-tight text-primary">
          {settings.familyName}
        </Link>
        <div className="mt-4">
          <SideNav />
        </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <OfflineBanner />
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
            <span className="truncate font-heading text-lg font-bold text-primary md:hidden">{settings.familyName}</span>
            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/who"
                className="flex items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1 text-sm hover:border-primary"
                title="Change who is recording"
              >
                <MemberAvatar name={member.displayName} color={member.color} className="size-7 text-xs" />
                <span className="max-w-36 truncate">
                  <span className="hidden text-muted-foreground sm:inline">Recording as </span>
                  <span className="font-semibold">{member.displayName}</span>
                </span>
                <span className="sr-only">. Tap to change.</span>
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 md:pb-10">{children}</main>
      </div>
      <BottomNav />
      <RefreshOnFocus />
    </div>
  );
}

"use client";

import { Ellipsis, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { isActive, NAV } from "./nav-items";

/** Sidebar links for tablets and desktops. */
export function SideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) =>
        href === "/add" ? (
          <Link
            key={href}
            href={href}
            className="my-3 flex h-11 items-center gap-3 rounded-xl bg-gold px-4 font-semibold text-gold-foreground transition-transform hover:brightness-105 active:translate-y-px"
          >
            <Icon className="size-5" aria-hidden /> {label}
          </Link>
        ) : (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className="flex h-11 items-center gap-3 rounded-xl px-4 font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground aria-[current=page]:font-semibold"
          >
            <Icon className="size-5" aria-hidden /> {label}
          </Link>
        ),
      )}
    </nav>
  );
}

const TAB_CLASS =
  "flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground aria-[current=page]:text-primary";

/** Bottom tab bar for phones. */
export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const tab = (i: number) => {
    const { href, label, icon: Icon } = NAV[i];
    return (
      <Link href={href} aria-current={isActive(pathname, href) ? "page" : undefined} className={TAB_CLASS}>
        <Icon className="size-6" aria-hidden />
        {label === "Dashboard" ? "Home" : label}
      </Link>
    );
  };
  const moreActive = isActive(pathname, "/members") || isActive(pathname, "/settings");
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        {tab(0)}
        {tab(1)}
        <div className="flex flex-1 items-start justify-center">
          <Link
            href="/add"
            aria-label="Add expense"
            className="-mt-5 flex size-15 items-center justify-center rounded-full bg-gold text-gold-foreground shadow-[0_6px_16px_-6px_rgba(120,80,0,0.55)] ring-4 ring-background active:translate-y-px"
          >
            <Plus className="size-8" strokeWidth={2.5} aria-hidden />
          </Link>
        </div>
        {tab(3)}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger className={cn(TAB_CLASS)} aria-current={moreActive ? "page" : undefined}>
            <Ellipsis className="size-6" aria-hidden />
            More
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <SheetHeader>
              <SheetTitle>More</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-1 px-4">
              {[NAV[4], NAV[5]].map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className="flex h-12 items-center gap-3 rounded-xl px-3 text-base font-medium hover:bg-accent aria-[current=page]:bg-accent"
                >
                  <Icon className="size-5" aria-hidden /> {label}
                </Link>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}

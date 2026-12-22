import Link from "next/link";
import { cn } from "@/lib/utils";

/** A two-way switch made of links, e.g. Expense | Income. The current choice is marked for screen readers. */
export function TypeSwitch({ label, items }: { label: string; items: { href: string; label: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-full border bg-card p-1">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          replace
          aria-current={it.current ? "page" : undefined}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
            it.current && "bg-primary text-primary-foreground hover:text-primary-foreground",
          )}
        >
          {it.label}
        </Link>
      ))}
    </nav>
  );
}

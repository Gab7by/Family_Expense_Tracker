"use client";

import { WifiOff } from "lucide-react";
import { useOnline } from "@/hooks/use-online";

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-2 bg-gold px-4 py-2 text-sm font-medium text-gold-foreground">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      You&apos;re offline. Changes can&apos;t be saved until you reconnect.
    </div>
  );
}

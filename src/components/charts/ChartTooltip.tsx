import { formatGHS } from "@/lib/money";

type Payload = { name?: string; value?: number; payload?: Record<string, unknown> };

/** Shared tooltip: plain text inks on the card surface. */
export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Payload[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const title = (p.payload?.tooltipLabel as string | undefined) ?? label ?? p.name;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
      {title && <div className="text-muted-foreground">{title}</div>}
      <div className="tabular font-semibold">{formatGHS(Number(p.value ?? 0))}</div>
    </div>
  );
}

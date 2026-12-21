import type { CategoryTotal } from "./aggregate";

export const OTHER_COLOR = "#9aa5a0";

/** Top N categories plus one grey "Other" slice, so charts never need more than N+1 colours. */
export function topWithOther(rows: CategoryTotal[], n = 5): CategoryTotal[] {
  if (rows.length <= n + 1) return rows;
  const top = rows.slice(0, n);
  const rest = rows.slice(n);
  const total = rest.reduce((s, r) => s + r.total, 0);
  const share = rest.reduce((s, r) => s + r.share, 0);
  return [...top, { categoryId: "other", name: `Other (${rest.length} categories)`, color: OTHER_COLOR, total, share }];
}

/** Axis ticks in cedis: 350, 1.4k, 12k. */
export function cedisTick(pesewas: number): string {
  const cedis = pesewas / 100;
  if (cedis >= 10000) return `${Math.round(cedis / 1000)}k`;
  if (cedis >= 1000) return `${(cedis / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(cedis));
}

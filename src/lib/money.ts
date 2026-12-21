/** Largest amount accepted for a single expense: GH₵10,000,000. */
export const MAX_PESEWAS = 1_000_000_000;

const AMOUNT_RE = /^(\d+)(?:\.(\d{1,2}))?$/;
// Commas are only accepted as thousands separators ("1,200", "1,234,567.50"). "12,50" is refused
// rather than read as 1,250: a comma typed as a decimal mark must never save 100x the amount.
const GROUPED_RE = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;

/**
 * Parse a typed amount ("12.50", "1,200", "GH₵ 20") into whole pesewas.
 * Returns null for anything that is not a positive amount with at most two
 * decimal places. Never multiplies floats, so there is no rounding error.
 */
export function parseAmount(input: string): number | null {
  let cleaned = input.replace(/gh₵|ghs|₵/gi, "").replace(/\s/g, "");
  if (cleaned.includes(",")) {
    if (!GROUPED_RE.test(cleaned)) return null;
    cleaned = cleaned.replace(/,/g, "");
  }
  const m = AMOUNT_RE.exec(cleaned);
  if (!m) return null;
  const cedis = m[1].replace(/^0+(?=\d)/, "");
  if (cedis.length > 9) return null;
  const fraction = (m[2] ?? "").padEnd(2, "0");
  const pesewas = Number(cedis) * 100 + Number(fraction);
  if (pesewas <= 0 || pesewas > MAX_PESEWAS) return null;
  return pesewas;
}

function groupThousands(n: number): string {
  const digits = String(n);
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return out;
}

/** Format pesewas as "GH₵1,250.00" (or "GHS 1,250.00" with ascii). */
export function formatGHS(pesewas: number, opts?: { ascii?: boolean }): string {
  const negative = pesewas < 0;
  const abs = Math.abs(Math.round(pesewas));
  const cedis = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, "0");
  const body = `${groupThousands(cedis)}.${rest}`;
  const prefix = opts?.ascii ? "GHS " : "GH₵";
  return `${negative ? "-" : ""}${prefix}${body}`;
}

/** Pesewas to the plain decimal shown in an edit form: 1250 -> "12.50". */
export function pesewasToInput(pesewas: number): string {
  const cedis = Math.floor(pesewas / 100);
  return `${cedis}.${String(pesewas % 100).padStart(2, "0")}`;
}

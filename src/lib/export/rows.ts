import { pesewasToInput } from "../money";
import type { Category, Expense, ISODate, Member } from "../types";

export type ReportRow = {
  date: ISODate;
  description: string;
  category: string;
  amountPesewas: number;
  recordedBy: string;
  purchasedBy: string;
  notes: string;
};

export type NamedTotal = { name: string; total: number };

export const REPORT_HEADERS = ["Date", "Description", "Category", "Amount (GHS)", "Recorded by", "For / bought by", "Notes"];

/** Expenses to flat, human-readable rows, oldest first. */
export function toReportRows(expenses: Expense[], categories: Category[], members: Member[]): ReportRow[] {
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const mem = new Map(members.map((m) => [m.id, m.displayName]));
  return [...expenses]
    .sort((a, b) => (a.expenseDate === b.expenseDate ? a.createdAt.localeCompare(b.createdAt) : a.expenseDate.localeCompare(b.expenseDate)))
    .map((e) => ({
      date: e.expenseDate,
      description: e.description,
      category: cat.get(e.categoryId) ?? "Unknown category",
      amountPesewas: e.amountPesewas,
      recordedBy: mem.get(e.recordedBy) ?? "Unknown",
      purchasedBy: e.purchasedBy ? (mem.get(e.purchasedBy) ?? "Unknown") : "",
      notes: e.notes ?? "",
    }));
}

/** A typed value a spreadsheet could run as a formula gets a leading apostrophe. */
function guardFormula(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

function csvCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const text = (v: string) => csvCell(guardFormula(v));

/** CSV (UTF-8 with BOM, CRLF) with a category totals block and the grand total at the end. */
export function buildCsv(title: string, rows: ReportRow[], categoryTotals: NamedTotal[], total: number): string {
  const lines: string[] = [REPORT_HEADERS.join(",")];
  for (const r of rows) {
    lines.push(
      [r.date, text(r.description), text(r.category), pesewasToInput(r.amountPesewas), text(r.recordedBy), text(r.purchasedBy), text(r.notes)].join(","),
    );
  }
  lines.push("");
  lines.push(text(`Category totals for ${title}`));
  for (const c of categoryTotals) lines.push(`${text(c.name)},,,${pesewasToInput(c.total)}`);
  lines.push(`Total,,,${pesewasToInput(total)}`);
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

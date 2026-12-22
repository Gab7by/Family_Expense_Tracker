import { pesewasToInput } from "../money";
import type { Category, Expense, Income, ISODate, Member } from "../types";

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

/** Plain decimal for CSV, with a single leading minus for negative amounts (a net can be negative). */
export function signedInput(pesewas: number): string {
  return pesewas < 0 ? `-${pesewasToInput(-pesewas)}` : pesewasToInput(pesewas);
}

export type IncomeReportRow = {
  date: ISODate;
  description: string;
  source: string;
  amountPesewas: number;
  receivedBy: string;
  recordedBy: string;
  notes: string;
};

/** Income rows with their per-source totals and grand total, as one block of a download. */
export type IncomeSection = { rows: IncomeReportRow[]; sourceTotals: NamedTotal[]; total: number };

export const INCOME_HEADERS = ["Date", "Description", "Source", "Amount (GHS)", "Received by", "Recorded by", "Notes"];

/** Income to flat, human-readable rows, oldest first. */
export function toIncomeRows(income: Income[], sources: Category[], members: Member[]): IncomeReportRow[] {
  const src = new Map(sources.map((c) => [c.id, c.name]));
  const mem = new Map(members.map((m) => [m.id, m.displayName]));
  return [...income]
    .sort((a, b) => (a.receivedDate === b.receivedDate ? a.createdAt.localeCompare(b.createdAt) : a.receivedDate.localeCompare(b.receivedDate)))
    .map((i) => ({
      date: i.receivedDate,
      description: i.description,
      source: src.get(i.sourceId) ?? "Unknown source",
      amountPesewas: i.amountPesewas,
      receivedBy: i.receivedBy ? (mem.get(i.receivedBy) ?? "Unknown") : "",
      recordedBy: mem.get(i.recordedBy) ?? "Unknown",
      notes: i.notes ?? "",
    }));
}

function incomeLines(title: string, income: IncomeSection): string[] {
  const lines = [INCOME_HEADERS.join(",")];
  for (const r of income.rows) {
    lines.push(
      [r.date, text(r.description), text(r.source), pesewasToInput(r.amountPesewas), text(r.receivedBy), text(r.recordedBy), text(r.notes)].join(","),
    );
  }
  lines.push("");
  lines.push(text(`Income by source for ${title}`));
  for (const c of income.sourceTotals) lines.push(`${text(c.name)},,,${pesewasToInput(c.total)}`);
  lines.push(`Total income,,,${pesewasToInput(income.total)}`);
  return lines;
}

const finish = (lines: string[]) => "\uFEFF" + lines.join("\r\n") + "\r\n";

/** CSV of income only (History, Income tab). */
export function buildIncomeCsv(title: string, income: IncomeSection): string {
  return finish(incomeLines(title, income));
}

/**
 * CSV (UTF-8 with BOM, CRLF) with a category totals block and the grand total, then optionally
 * an income block and a summary (e.g. Income / Expenses / Net) at the end.
 */
export function buildCsv(
  title: string,
  rows: ReportRow[],
  categoryTotals: NamedTotal[],
  total: number,
  opts: { income?: IncomeSection; summary?: NamedTotal[] } = {},
): string {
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
  if (opts.income) {
    lines.push("", text(`Income for ${title}`), ...incomeLines(title, opts.income));
  }
  if (opts.summary) {
    lines.push("", text(`Summary for ${title}`));
    for (const s of opts.summary) lines.push(`${text(s.name)},,,${signedInput(s.total)}`);
  }
  return finish(lines);
}

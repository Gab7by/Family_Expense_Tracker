import ExcelJS from "exceljs";
import type { IncomeReportRow, IncomeSection, NamedTotal, ReportRow } from "./rows";

const CEDIS = '"GH₵"#,##0.00';
const SHARE = "0%";

function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function boldHeader(sheet: ExcelJS.Worksheet) {
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

/** Rough autofit: widest text in each column, clamped. */
function fitColumns(sheet: ExcelJS.Worksheet, min = 10, max = 48) {
  sheet.columns.forEach((col) => {
    let width = min;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const len = v instanceof Date ? 12 : typeof v === "number" ? 14 : String(v ?? "").length + 2;
      width = Math.max(width, Math.min(max, len));
    });
    col.width = width;
  });
}

function expenseSheet(wb: ExcelJS.Workbook, name: string, rows: ReportRow[], total: number | null) {
  const sheet = wb.addWorksheet(name);
  sheet.addRow(["Date", "Description", "Category", "Amount", "Recorded by", "For / bought by", "Notes"]);
  for (const r of rows) {
    sheet.addRow([isoToDate(r.date), r.description, r.category, r.amountPesewas / 100, r.recordedBy, r.purchasedBy, r.notes]);
  }
  if (total !== null) {
    const t = sheet.addRow(["Total", "", "", total / 100]);
    t.font = { bold: true };
  }
  sheet.getColumn(1).numFmt = "d mmm yyyy";
  sheet.getColumn(4).numFmt = CEDIS;
  boldHeader(sheet);
  fitColumns(sheet);
  return sheet;
}

function incomeSheet(wb: ExcelJS.Workbook, name: string, rows: IncomeReportRow[], total: number | null) {
  const sheet = wb.addWorksheet(name);
  sheet.addRow(["Date", "Description", "Source", "Amount", "Received by", "Recorded by", "Notes"]);
  for (const r of rows) {
    sheet.addRow([isoToDate(r.date), r.description, r.source, r.amountPesewas / 100, r.receivedBy, r.recordedBy, r.notes]);
  }
  if (total !== null) {
    const t = sheet.addRow(["Total", "", "", total / 100]);
    t.font = { bold: true };
  }
  sheet.getColumn(1).numFmt = "d mmm yyyy";
  sheet.getColumn(4).numFmt = CEDIS;
  boldHeader(sheet);
  fitColumns(sheet);
}

function totalsSheet(wb: ExcelJS.Workbook, name: string, heading: string, totals: NamedTotal[], total: number) {
  const sheet = wb.addWorksheet(name);
  sheet.addRow([heading, "Amount", "Share"]);
  for (const c of totals) sheet.addRow([c.name, c.total / 100, total > 0 ? c.total / total : 0]);
  const t = sheet.addRow(["Total", total / 100, total > 0 ? 1 : 0]);
  t.font = { bold: true };
  sheet.getColumn(2).numFmt = CEDIS;
  sheet.getColumn(3).numFmt = SHARE;
  boldHeader(sheet);
  fitColumns(sheet);
}

function summarySheet(wb: ExcelJS.Workbook, summary: NamedTotal[]) {
  const sheet = wb.addWorksheet("Summary");
  sheet.addRow(["", "Amount"]);
  for (const s of summary) sheet.addRow([s.name, s.total / 100]);
  sheet.getColumn(2).numFmt = CEDIS;
  boldHeader(sheet);
  fitColumns(sheet, 14);
}

function newWorkbook(title: string) {
  const wb = new ExcelJS.Workbook();
  wb.title = title;
  wb.creator = "Family Expenses";
  wb.created = new Date();
  return wb;
}

/**
 * Excel workbook: "Expenses" (+ total row), "By category", "Deleted" when given deleted rows (backup),
 * and optionally "Income", "By source", "Deleted income" and "Summary".
 */
export async function buildXlsx(
  title: string,
  rows: ReportRow[],
  categoryTotals: NamedTotal[],
  total: number,
  opts: { deleted?: ReportRow[]; income?: IncomeSection; deletedIncome?: IncomeReportRow[]; summary?: NamedTotal[] } = {},
): Promise<Buffer> {
  const wb = newWorkbook(title);
  expenseSheet(wb, "Expenses", rows, total);
  totalsSheet(wb, "By category", "Category", categoryTotals, total);
  if (opts.deleted) expenseSheet(wb, "Deleted", opts.deleted, null);
  if (opts.income) {
    incomeSheet(wb, "Income", opts.income.rows, opts.income.total);
    totalsSheet(wb, "By source", "Source", opts.income.sourceTotals, opts.income.total);
  }
  if (opts.deletedIncome) incomeSheet(wb, "Deleted income", opts.deletedIncome, null);
  if (opts.summary) summarySheet(wb, opts.summary);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Income-only workbook (History, Income tab): "Income" and "By source". */
export async function buildIncomeXlsx(title: string, income: IncomeSection): Promise<Buffer> {
  const wb = newWorkbook(title);
  incomeSheet(wb, "Income", income.rows, income.total);
  totalsSheet(wb, "By source", "Source", income.sourceTotals, income.total);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

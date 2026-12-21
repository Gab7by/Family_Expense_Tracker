import ExcelJS from "exceljs";
import type { NamedTotal, ReportRow } from "./rows";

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

/** Excel workbook: "Expenses" (+ total row), "By category", and "Deleted" when given deleted rows (backup). */
export async function buildXlsx(
  title: string,
  rows: ReportRow[],
  categoryTotals: NamedTotal[],
  total: number,
  opts: { deleted?: ReportRow[] } = {},
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.title = title;
  wb.creator = "Family Expenses";
  wb.created = new Date();

  expenseSheet(wb, "Expenses", rows, total);

  const cats = wb.addWorksheet("By category");
  cats.addRow(["Category", "Amount", "Share"]);
  for (const c of categoryTotals) cats.addRow([c.name, c.total / 100, total > 0 ? c.total / total : 0]);
  const t = cats.addRow(["Total", total / 100, total > 0 ? 1 : 0]);
  t.font = { bold: true };
  cats.getColumn(2).numFmt = CEDIS;
  cats.getColumn(3).numFmt = SHARE;
  boldHeader(cats);
  fitColumns(cats);

  if (opts.deleted) expenseSheet(wb, "Deleted", opts.deleted, null);

  return Buffer.from(await wb.xlsx.writeBuffer());
}

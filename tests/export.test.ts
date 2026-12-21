import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildCsv, toReportRows, type ReportRow } from "@/lib/export/rows";
import { exportParams, ExportParamError } from "@/lib/export/params";
import { buildXlsx } from "@/lib/export/xlsx";
import { buildPdf } from "@/lib/export/pdf";
import type { Category, Expense, Member } from "@/lib/types";

const FOOD = "11111111-1111-4111-8111-111111111111";
const FUEL = "22222222-2222-4222-8222-222222222222";
const AMA = "33333333-3333-4333-8333-333333333333";
const KOFI = "44444444-4444-4444-8444-444444444444";

const categories: Category[] = [
  { id: FOOD, name: "Food and Groceries", color: "#16a34a", icon: "shopping-basket", sortOrder: 1, archived: false },
  { id: FUEL, name: "Transportation and Fuel", color: "#2563eb", icon: "fuel", sortOrder: 2, archived: true },
];
const members: Member[] = [
  { id: AMA, displayName: "Ama", color: "#0f766e", active: true, sortOrder: 1 },
  { id: KOFI, displayName: "Kofi", color: "#7c3aed", active: false, sortOrder: 2 },
];

function exp(p: Partial<Expense>): Expense {
  return {
    id: crypto.randomUUID(),
    description: "Rice",
    amountPesewas: 1250,
    categoryId: FOOD,
    expenseDate: "2026-12-21",
    recordedBy: AMA,
    purchasedBy: null,
    notes: null,
    createdAt: "2026-12-21T10:00:00Z",
    updatedAt: "2026-12-21T10:00:00Z",
    updatedBy: null,
    deletedAt: null,
    ...p,
  };
}

const rows: ReportRow[] = [
  { date: "2026-12-21", description: "Rice, 5kg", category: "Food and Groceries", amountPesewas: 1250, recordedBy: "Ama", purchasedBy: "", notes: "" },
  { date: "2026-12-22", description: 'The "big" one\nsecond line', category: "Food and Groceries", amountPesewas: 100000, recordedBy: "Kofi", purchasedBy: "Ama", notes: "" },
  { date: "2026-12-23", description: "=HYPERLINK(\"x\")", category: "Transportation and Fuel", amountPesewas: 50, recordedBy: "Ama", purchasedBy: "", notes: "-3 left" },
];
const catTotals = [
  { name: "Food and Groceries", total: 101250 },
  { name: "Transportation and Fuel", total: 50 },
];
const total = 101300;

describe("toReportRows", () => {
  it("names category and members, blanks empty optional fields, sorts by date ascending", () => {
    const out = toReportRows(
      [
        exp({ expenseDate: "2026-12-22", description: "Fuel", categoryId: FUEL, recordedBy: KOFI, purchasedBy: AMA, notes: "full tank", amountPesewas: 30000 }),
        exp({ expenseDate: "2026-12-20" }),
      ],
      categories,
      members,
    );
    expect(out).toEqual([
      { date: "2026-12-20", description: "Rice", category: "Food and Groceries", amountPesewas: 1250, recordedBy: "Ama", purchasedBy: "", notes: "" },
      { date: "2026-12-22", description: "Fuel", category: "Transportation and Fuel", amountPesewas: 30000, recordedBy: "Kofi", purchasedBy: "Ama", notes: "full tank" },
    ]);
  });
});

describe("buildCsv", () => {
  const csv = buildCsv("December 2026", rows, catTotals, total);
  const lines = csv.replace(/^\uFEFF/, "").split("\r\n");

  it("starts with a UTF-8 BOM and the fixed header", () => {
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(lines[0]).toBe("Date,Description,Category,Amount (GHS),Recorded by,For / bought by,Notes");
  });

  it("writes amounts as plain decimals and quotes commas", () => {
    expect(lines[1]).toBe('2026-12-21,"Rice, 5kg",Food and Groceries,12.50,Ama,,');
  });

  it("quotes quotes and newlines RFC-4180 style", () => {
    expect(csv).toContain('2026-12-22,"The ""big"" one\nsecond line",Food and Groceries,1000.00,Kofi,Ama,');
  });

  it("guards formula-looking values with a leading apostrophe", () => {
    expect(csv).toContain(`2026-12-23,"'=HYPERLINK(""x"")",Transportation and Fuel,0.50,Ama,,'-3 left`);
  });

  it("ends with a blank line, the category totals block and the total", () => {
    const tail = csv.trimEnd().split("\r\n").slice(-5);
    expect(tail).toEqual([
      "",
      "Category totals for December 2026",
      "Food and Groceries,,,1012.50",
      "Transportation and Fuel,,,0.50",
      "Total,,,1013.00",
    ]);
  });

  it("row amounts add up to the total", () => {
    expect(rows.reduce((s, r) => s + r.amountPesewas, 0)).toBe(total);
  });
});

describe("exportParams", () => {
  const today = "2026-12-21";

  it("turns a week report into Monday–Sunday with a filename", () => {
    const p = exportParams({ view: "week", date: "2026-12-23" }, today);
    expect(p.range).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(p.filter.range).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(p.filenameBase).toBe("week-2026-12-21");
    expect(p.title).toBe("21–27 Dec 2026");
    expect(p.scope).toBe("report");
  });

  it("names month, day and custom files", () => {
    expect(exportParams({ view: "month", date: "2026-12-05" }, today).filenameBase).toBe("month-2026-12");
    expect(exportParams({ view: "day", date: "2026-12-05" }, today).filenameBase).toBe("day-2026-12-05");
    const c = exportParams({ view: "custom", from: "2026-11-01", to: "2026-12-31" }, today);
    expect(c.filenameBase).toBe("2026-11-01-to-2026-12-31");
    expect(c.range).toEqual({ from: "2026-11-01", to: "2026-12-31" });
  });

  it("uses History filters without the on-screen row limit", () => {
    const p = exportParams({ source: "history", q: "fuel", member: AMA, from: "2026-12-01" }, today);
    expect(p.scope).toBe("history");
    expect(p.filter.search).toBe("fuel");
    expect(p.filter.memberId).toBe(AMA);
    expect(p.filter.limit).toBeUndefined();
    expect(p.filenameBase).toBe("history-2026-12-21");
  });

  it("gives everything for the full backup", () => {
    const p = exportParams({ scope: "all" }, today);
    expect(p.scope).toBe("all");
    expect(p.range).toBeNull();
    expect(p.filter).toEqual({});
    expect(p.filenameBase).toBe("backup-2026-12-21");
  });

  it("rejects dates that are not real days", () => {
    expect(() => exportParams({ view: "day", date: "2026-02-30" }, today)).toThrow(ExportParamError);
    expect(() => exportParams({ view: "custom", from: "2026-13-01", to: "2026-12-01" }, today)).toThrow(ExportParamError);
    expect(() => exportParams({ source: "history", from: "yesterday" }, today)).toThrow(ExportParamError);
  });
});

describe("buildXlsx", () => {
  it("writes an Expenses sheet with numeric cedi amounts and a total, plus By category", async () => {
    const buf = await buildXlsx("December 2026", rows, catTotals, total);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const sheet = wb.getWorksheet("Expenses")!;
    expect(sheet.getRow(1).getCell(1).value).toBe("Date");
    expect(sheet.getRow(1).font?.bold).toBe(true);
    expect(sheet.getRow(2).getCell(4).value).toBe(12.5);
    expect(sheet.getRow(2).getCell(4).numFmt).toBe('"GH₵"#,##0.00');
    expect(sheet.getRow(2).getCell(1).value).toBeInstanceOf(Date);
    const last = sheet.getRow(sheet.rowCount);
    expect(last.getCell(1).value).toBe("Total");
    expect(last.getCell(4).value).toBe(1013);
    const byCat = wb.getWorksheet("By category")!;
    expect(byCat.getRow(2).getCell(1).value).toBe("Food and Groceries");
    expect(byCat.getRow(2).getCell(2).value).toBe(1012.5);
    expect(wb.getWorksheet("Deleted")).toBeUndefined();
  });

  it("adds a Deleted sheet when deleted rows are given", async () => {
    const buf = await buildXlsx("Full backup", rows, catTotals, total, { deleted: [rows[0]] });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.getWorksheet("Deleted")!.getRow(2).getCell(2).value).toBe("Rice, 5kg");
  });
});

describe("buildPdf", () => {
  it("makes a PDF with ASCII GHS amounts", () => {
    const buf = buildPdf("December 2026", rows, catTotals, total, { familyName: "Mensah Family" });
    const text = buf.toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain("GHS 1,013.00");
    expect(text).toContain("Mensah Family");
    expect(text).not.toContain("₵");
  });
});

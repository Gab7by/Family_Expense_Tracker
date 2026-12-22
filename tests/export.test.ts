import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildCsv, buildIncomeCsv, INCOME_HEADERS, signedInput, toIncomeRows, toReportRows, type IncomeSection, type ReportRow } from "@/lib/export/rows";
import { exportParams, ExportParamError } from "@/lib/export/params";
import { buildIncomeXlsx, buildXlsx } from "@/lib/export/xlsx";
import { buildIncomePdf, buildPdf } from "@/lib/export/pdf";
import type { Category, Expense, Income, Member } from "@/lib/types";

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

const SALARY = "55555555-5555-4555-8555-555555555555";
const sources: Category[] = [{ id: SALARY, name: "Salary", color: "#16a34a", icon: "briefcase", sortOrder: 1, archived: false }];
function inc(p: Partial<Income>): Income {
  return {
    id: crypto.randomUUID(),
    description: "December salary",
    amountPesewas: 450000,
    sourceId: SALARY,
    receivedDate: "2026-12-21",
    recordedBy: AMA,
    receivedBy: null,
    notes: null,
    createdAt: "2026-12-21T10:00:00Z",
    updatedAt: "2026-12-21T10:00:00Z",
    updatedBy: null,
    deletedAt: null,
    ...p,
  };
}
const incomeSection: IncomeSection = {
  rows: [
    { date: "2026-12-01", description: "Salary", source: "Salary", amountPesewas: 450000, receivedBy: "Ama", recordedBy: "Ama", notes: "" },
    { date: "2026-12-20", description: "=1+1 gift", source: "Gifts", amountPesewas: 20050, receivedBy: "", recordedBy: "Kofi", notes: "" },
  ],
  sourceTotals: [
    { name: "Salary", total: 450000 },
    { name: "Gifts", total: 20050 },
  ],
  total: 470050,
};

describe("signedInput", () => {
  it("writes negative amounts with one leading minus", () => {
    expect(signedInput(-155)).toBe("-1.55");
    expect(signedInput(250000)).toBe("2500.00");
    expect(signedInput(0)).toBe("0.00");
  });
});

describe("toIncomeRows", () => {
  it("names the source and people, blanks an empty Received by, sorts oldest first", () => {
    const r = toIncomeRows([inc({ receivedDate: "2026-12-21", receivedBy: KOFI }), inc({ receivedDate: "2026-12-02", description: "Gift", notes: "from aunt" })], sources, members);
    expect(r).toEqual([
      { date: "2026-12-02", description: "Gift", source: "Salary", amountPesewas: 450000, receivedBy: "", recordedBy: "Ama", notes: "from aunt" },
      { date: "2026-12-21", description: "December salary", source: "Salary", amountPesewas: 450000, receivedBy: "Kofi", recordedBy: "Ama", notes: "" },
    ]);
  });
});

describe("buildCsv with income", () => {
  const csv = buildCsv("December 2026", rows, catTotals, total, {
    income: incomeSection,
    summary: [
      { name: "Income", total: 470050 },
      { name: "Expenses", total: 101300 },
      { name: "Net", total: 368750 },
    ],
  });
  const lines = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
  it("adds an income block with its own header after the expense totals", () => {
    const start = lines.indexOf("Income for December 2026");
    expect(start).toBeGreaterThan(lines.indexOf("Total,,,1013.00"));
    expect(lines[start + 1]).toBe(INCOME_HEADERS.join(","));
    expect(lines[start + 2]).toBe("2026-12-01,Salary,Salary,4500.00,Ama,Ama,");
  });
  it("guards formula-looking income descriptions", () => {
    expect(lines).toContain("2026-12-20,'=1+1 gift,Gifts,200.50,,Kofi,");
  });
  it("totals income by source and ends with the summary", () => {
    expect(lines).toContain("Total income,,,4700.50");
    expect(lines.slice(-4)).toEqual(["Summary for December 2026", "Income,,,4700.50", "Expenses,,,1013.00", "Net,,,3687.50"]);
  });
  it("writes a negative net with a minus sign", () => {
    const neg = buildCsv("x", rows, catTotals, total, { summary: [{ name: "Net", total: -5000 }] });
    expect(neg.trimEnd().endsWith("Net,,,-50.00")).toBe(true);
  });
});

describe("buildIncomeCsv", () => {
  it("is income rows, source totals and the total", () => {
    const lines = buildIncomeCsv("Income history", incomeSection).replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(lines[0]).toBe(INCOME_HEADERS.join(","));
    expect(lines).toContain("Income by source for Income history");
    expect(lines[lines.length - 1]).toBe("Total income,,,4700.50");
  });
});

describe("exportParams for income", () => {
  it("reads the History income tab, its source box and a filename", () => {
    const p = exportParams({ source: "history", type: "income", category: SALARY, q: "salary" }, "2026-12-21");
    expect(p).toMatchObject({ scope: "history", kind: "income", filenameBase: "income-history-2026-12-21" });
    expect(p.incomeFilter).toEqual({ sourceId: SALARY, search: "salary" });
    expect(p.title).toBe("Income history, all dates");
  });
  it("gives reports the same range for income as for expenses", () => {
    const p = exportParams({ view: "month", date: "2026-12-05" }, "2026-12-21");
    expect(p.kind).toBe("expense");
    expect(p.incomeFilter).toEqual({ range: { from: "2026-12-01", to: "2026-12-31" } });
  });
});

describe("xlsx and pdf with income", () => {
  it("adds Income, By source, Deleted income and Summary sheets", async () => {
    const buf = await buildXlsx("Full backup", rows, catTotals, total, {
      income: incomeSection,
      deletedIncome: [incomeSection.rows[1]],
      summary: [
        { name: "Opening balance", total: 10000 },
        { name: "Available balance", total: 378750 },
      ],
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const income = wb.getWorksheet("Income")!;
    expect(income.getRow(1).getCell(3).value).toBe("Source");
    expect(income.getRow(2).getCell(4).value).toBe(4500);
    expect(income.getRow(income.rowCount).getCell(4).value).toBe(4700.5);
    expect(wb.getWorksheet("By source")!.getRow(2).getCell(1).value).toBe("Salary");
    expect(wb.getWorksheet("Deleted income")!.getRow(2).getCell(2).value).toBe("=1+1 gift");
    const summary = wb.getWorksheet("Summary")!;
    expect(summary.getRow(3).getCell(1).value).toBe("Available balance");
    expect(summary.getRow(3).getCell(2).value).toBe(3787.5);
  });
  it("makes an income-only workbook for the History income tab", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildIncomeXlsx("Income history", incomeSection)) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Income", "By source"]);
  });
  it("puts income and the summary into the report PDF, and has an income-only PDF", () => {
    const text = buildPdf("December 2026", rows, catTotals, total, {
      familyName: "Mensah Family",
      income: incomeSection,
      summary: [{ name: "Net", total: -5000 }],
    }).toString("latin1");
    expect(text).toContain("GHS 4,700.50");
    expect(text).toContain("-GHS 50.00");
    const only = buildIncomePdf("Income history", incomeSection, { familyName: "Mensah Family" }).toString("latin1");
    expect(only.startsWith("%PDF-")).toBe(true);
    expect(only).toContain("Income report");
  });
});

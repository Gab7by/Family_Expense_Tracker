import { jsPDF } from "jspdf";
import { autoTable, type CellHookData } from "jspdf-autotable";
import { formatGHS } from "../money";
import { TZ } from "../periods";
import type { IncomeSection, NamedTotal, ReportRow } from "./rows";

// The built-in PDF fonts have no ₵ glyph, so PDF money is "GHS 1,250.00".
const money = (p: number) => formatGHS(p, { ascii: true });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayMonthYear(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const GREEN: [number, number, number] = [17, 97, 73];
const INK: [number, number, number] = [20, 33, 27];
const MUTED: [number, number, number] = [96, 110, 104];

/** Right-align money columns in head, body and foot alike. */
const alignRight = (cols: number[]) => (d: CellHookData) => {
  if (cols.includes(d.column.index)) d.cell.styles.halign = "right";
};

type DocWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

const MARGIN = 40;

const tableStyles = {
  headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold" as const },
  footStyles: { fillColor: [236, 242, 238] as [number, number, number], textColor: INK, fontStyle: "bold" as const },
  styles: { fontSize: 8.5, cellPadding: 4, textColor: INK, overflow: "linebreak" as const },
  margin: { left: MARGIN, right: MARGIN, bottom: 50 },
};

function generatedAt(now?: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now ?? new Date());
}

/** Title block shared by both reports. */
function header(doc: jsPDF, heading: string, title: string, now?: Date) {
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold").setFontSize(18);
  doc.text(heading, MARGIN, 52);
  doc.setFont("helvetica", "normal").setFontSize(12);
  doc.text(title, MARGIN, 72);
  doc.setFontSize(9).setTextColor(...MUTED);
  doc.text(`Generated ${generatedAt(now)} (Ghana time)`, MARGIN, 88);
}

/** Income table (with total) and income-by-source table, starting at y. */
function incomeTables(doc: DocWithTable, income: IncomeSection, startY: number) {
  autoTable(doc, {
    ...tableStyles,
    startY,
    head: [["Date", "Description", "Source", "Amount", "Received by", "Recorded by", "Notes"]],
    body: income.rows.map((r) => [dayMonthYear(r.date), r.description, r.source, money(r.amountPesewas), r.receivedBy, r.recordedBy, r.notes]),
    foot: [["Total income", "", "", money(income.total), "", "", ""]],
    showFoot: "lastPage",
    columnStyles: { 0: { cellWidth: 58 }, 3: { cellWidth: 72 } },
    didParseCell: alignRight([3]),
  });
  autoTable(doc, {
    ...tableStyles,
    startY: (doc.lastAutoTable?.finalY ?? 200) + 24,
    head: [["Source", "Amount", "Share"]],
    body: income.sourceTotals.map((c) => [c.name, money(c.total), `${income.total > 0 ? Math.round((c.total / income.total) * 100) : 0}%`]),
    foot: [["Total income", money(income.total), income.total > 0 ? "100%" : "0%"]],
    showFoot: "lastPage",
    columnStyles: { 2: { cellWidth: 50 } },
    didParseCell: alignRight([1, 2]),
  });
}

/** A small heading above the next table; starts a new page when too close to the bottom. */
function sectionHeading(doc: DocWithTable, label: string): number {
  let y = (doc.lastAutoTable?.finalY ?? 120) + 32;
  if (y > doc.internal.pageSize.getHeight() - 120) {
    doc.addPage();
    y = 60;
  }
  doc.setTextColor(...INK).setFont("helvetica", "bold").setFontSize(13);
  doc.text(label, MARGIN, y);
  doc.setFont("helvetica", "normal");
  return y + 10;
}

function pageNumbers(doc: jsPDF) {
  const pageW = doc.internal.pageSize.getWidth();
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...MUTED);
    doc.text(`Page ${i} of ${pages}`, pageW / 2, doc.internal.pageSize.getHeight() - 24, { align: "center" });
  }
}

/** A4 portrait report: title, summary box, expense table, category totals, page numbers. */
export function buildPdf(
  title: string,
  rows: ReportRow[],
  categoryTotals: NamedTotal[],
  total: number,
  opts: { familyName: string; now?: Date; income?: IncomeSection; summary?: NamedTotal[] },
): Buffer {
  const doc: DocWithTable = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = MARGIN;
  header(doc, `${opts.familyName} - Expense report`, title, opts.now);

  // Summary box
  const boxY = 102;
  const top = categoryTotals.slice(0, 3);
  const boxH = 58 + top.length * 14;
  doc.setDrawColor(...GREEN).setLineWidth(1);
  doc.roundedRect(margin, boxY, pageW - margin * 2, boxH, 6, 6, "S");
  doc.setTextColor(...MUTED).setFontSize(9);
  doc.text("Total spent", margin + 14, boxY + 20);
  doc.setTextColor(...GREEN).setFont("helvetica", "bold").setFontSize(20);
  doc.text(money(total), margin + 14, boxY + 42);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
  doc.text(`${rows.length} ${rows.length === 1 ? "expense" : "expenses"}`, pageW - margin - 14, boxY + 20, { align: "right" });
  doc.setTextColor(...INK).setFontSize(10);
  top.forEach((c, i) => {
    const y = boxY + 62 + i * 14;
    const share = total > 0 ? Math.round((c.total / total) * 100) : 0;
    doc.text(`${i + 1}. ${c.name}`, margin + 14, y);
    doc.text(`${money(c.total)}  (${share}%)`, pageW - margin - 14, y, { align: "right" });
  });

  autoTable(doc, {
    ...tableStyles,
    startY: boxY + boxH + 20,
    head: [["Date", "Description", "Category", "Amount", "Recorded by", "For / bought by", "Notes"]],
    body: rows.map((r) => [dayMonthYear(r.date), r.description, r.category, money(r.amountPesewas), r.recordedBy, r.purchasedBy, r.notes]),
    foot: [["Total", "", "", money(total), "", "", ""]],
    showFoot: "lastPage",
    columnStyles: { 0: { cellWidth: 58 }, 3: { cellWidth: 72 } },
    didParseCell: alignRight([3]),
  });

  autoTable(doc, {
    ...tableStyles,
    startY: (doc.lastAutoTable?.finalY ?? 200) + 24,
    head: [["Category", "Amount", "Share"]],
    body: categoryTotals.map((c) => [c.name, money(c.total), `${total > 0 ? Math.round((c.total / total) * 100) : 0}%`]),
    foot: [["Total", money(total), total > 0 ? "100%" : "0%"]],
    showFoot: "lastPage",
    columnStyles: { 2: { cellWidth: 50 } },
    didParseCell: alignRight([1, 2]),
  });

  if (opts.income) incomeTables(doc, opts.income, sectionHeading(doc, "Income"));

  if (opts.summary) {
    autoTable(doc, {
      ...tableStyles,
      startY: sectionHeading(doc, "Summary"),
      body: opts.summary.map((r) => [r.name, money(r.total)]),
      columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" } },
    });
  }

  pageNumbers(doc);
  return Buffer.from(doc.output("arraybuffer"));
}

/** A4 income-only report (History, Income tab): title, total received, income tables. */
export function buildIncomePdf(title: string, income: IncomeSection, opts: { familyName: string; now?: Date }): Buffer {
  const doc: DocWithTable = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  header(doc, `${opts.familyName} - Income report`, title, opts.now);
  const boxY = 102;
  doc.setDrawColor(...GREEN).setLineWidth(1);
  doc.roundedRect(MARGIN, boxY, pageW - MARGIN * 2, 58, 6, 6, "S");
  doc.setTextColor(...MUTED).setFontSize(9);
  doc.text("Total received", MARGIN + 14, boxY + 20);
  doc.text(`${income.rows.length} ${income.rows.length === 1 ? "entry" : "entries"}`, pageW - MARGIN - 14, boxY + 20, { align: "right" });
  doc.setTextColor(...GREEN).setFont("helvetica", "bold").setFontSize(20);
  doc.text(money(income.total), MARGIN + 14, boxY + 42);
  doc.setFont("helvetica", "normal");
  incomeTables(doc, income, boxY + 58 + 20);
  pageNumbers(doc);
  return Buffer.from(doc.output("arraybuffer"));
}

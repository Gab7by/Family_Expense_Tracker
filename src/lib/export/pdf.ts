import { jsPDF } from "jspdf";
import { autoTable, type CellHookData } from "jspdf-autotable";
import { formatGHS } from "../money";
import { TZ } from "../periods";
import type { NamedTotal, ReportRow } from "./rows";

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

/** A4 portrait report: title, summary box, expense table, category totals, page numbers. */
export function buildPdf(
  title: string,
  rows: ReportRow[],
  categoryTotals: NamedTotal[],
  total: number,
  opts: { familyName: string; now?: Date },
): Buffer {
  const doc: DocWithTable = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  const generated = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(opts.now ?? new Date());

  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold").setFontSize(18);
  doc.text(`${opts.familyName} - Expense report`, margin, 52);
  doc.setFont("helvetica", "normal").setFontSize(12);
  doc.text(title, margin, 72);
  doc.setFontSize(9).setTextColor(...MUTED);
  doc.text(`Generated ${generated} (Ghana time)`, margin, 88);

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

  const tableStyles = {
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold" as const },
    footStyles: { fillColor: [236, 242, 238] as [number, number, number], textColor: INK, fontStyle: "bold" as const },
    styles: { fontSize: 8.5, cellPadding: 4, textColor: INK, overflow: "linebreak" as const },
    margin: { left: margin, right: margin, bottom: 50 },
  };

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

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...MUTED);
    doc.text(`Page ${i} of ${pages}`, pageW / 2, doc.internal.pageSize.getHeight() - 24, { align: "center" });
  }

  return Buffer.from(doc.output("arraybuffer"));
}

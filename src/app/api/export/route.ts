import type { NextRequest } from "next/server";
import { byCategory, sumPesewas } from "@/lib/aggregate";
import { getCurrentMember } from "@/lib/current-member.server";
import { availableBalance, incomeBySource, sumIncome } from "@/lib/balance";
import { getSettings, listCategories, listExpenses, listIncome, listIncomeSources, listMembers } from "@/lib/data";
import { exportParams, ExportParamError } from "@/lib/export/params";
import { buildIncomePdf, buildPdf } from "@/lib/export/pdf";
import { buildCsv, buildIncomeCsv, toIncomeRows, toReportRows, type IncomeSection, type NamedTotal } from "@/lib/export/rows";
import { buildIncomeXlsx, buildXlsx } from "@/lib/export/xlsx";
import type { Income, IncomeSource, Member } from "@/lib/types";
import type { SearchParams } from "@/lib/history-params";

export const runtime = "nodejs";

const TYPES = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;
type Format = keyof typeof TYPES;

const plain = (status: number, message: string) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

function incomeSection(income: Income[], sources: IncomeSource[], members: Member[]): IncomeSection {
  return {
    rows: toIncomeRows(income, sources, members),
    sourceTotals: incomeBySource(income, sources).map((c) => ({ name: c.name, total: c.total })),
    total: sumIncome(income),
  };
}

export async function GET(request: NextRequest) {
  const sp: SearchParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const format = sp.format as string | undefined;
  if (!format || !(format in TYPES)) return plain(400, "Unknown download format. Use csv, xlsx or pdf.");

  let params;
  try {
    params = exportParams(sp);
  } catch (e) {
    if (e instanceof ExportParamError) return plain(400, e.message);
    throw e;
  }

  try {
    const [settings, member] = await Promise.all([getSettings(), getCurrentMember()]);
    if (!settings) return plain(404, "This family hasn't been set up yet.");
    if (!member) return plain(401, "Pick your name first, then download again.");

    let body: Buffer | string;
    if (params.kind === "income") {
      // History, Income tab: a file of income alone.
      const [income, sources, members] = await Promise.all([
        listIncome(params.incomeFilter),
        listIncomeSources({ includeArchived: true }),
        listMembers({ includeHidden: true }),
      ]);
      const section = incomeSection(income, sources, members);
      if (format === "csv") body = buildIncomeCsv(params.title, section);
      else if (format === "xlsx") body = await buildIncomeXlsx(params.title, section);
      else body = buildIncomePdf(params.title, section, { familyName: settings.familyName });
    } else {
      const withIncome = params.scope !== "history";
      const backup = params.scope === "all";
      const [expenses, categories, members, deleted, income, sources, deletedIncome] = await Promise.all([
        listExpenses(params.filter),
        listCategories({ includeArchived: true }),
        listMembers({ includeHidden: true }),
        backup ? listExpenses({ deleted: "only" }) : Promise.resolve(null),
        withIncome ? listIncome(params.incomeFilter) : Promise.resolve(null),
        withIncome ? listIncomeSources({ includeArchived: true }) : Promise.resolve([]),
        backup ? listIncome({ deleted: "only" }) : Promise.resolve(null),
      ]);

      const rows = toReportRows(expenses, categories, members);
      const categoryTotals = byCategory(expenses, categories).map((c) => ({ name: c.name, total: c.total }));
      const total = sumPesewas(expenses);
      const section = income ? incomeSection(income, sources, members) : undefined;
      let summary: NamedTotal[] | undefined;
      if (section && backup) {
        const opening = settings.openingBalancePesewas;
        summary = [
          { name: "Opening balance", total: opening },
          { name: "Total income", total: section.total },
          { name: "Total expenses", total },
          { name: "Available balance", total: availableBalance(opening, section.total, total) },
        ];
      } else if (section) {
        summary = [
          { name: "Income", total: section.total },
          { name: "Expenses", total },
          { name: "Net", total: section.total - total },
        ];
      }

      if (format === "csv") body = buildCsv(params.title, rows, categoryTotals, total, { income: section, summary });
      else if (format === "xlsx")
        body = await buildXlsx(params.title, rows, categoryTotals, total, {
          deleted: deleted ? toReportRows(deleted, categories, members) : undefined,
          income: section,
          deletedIncome: deletedIncome ? toIncomeRows(deletedIncome, sources, members) : undefined,
          summary,
        });
      else body = buildPdf(params.title, rows, categoryTotals, total, { familyName: settings.familyName, income: section, summary });
    }

    return new Response(typeof body === "string" ? body : new Uint8Array(body), {
      headers: {
        "Content-Type": TYPES[format as Format],
        "Content-Disposition": `attachment; filename="family-expenses-${params.filenameBase}.${format}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("export failed", e);
    return plain(503, "Couldn't make the file right now. Check your connection and try again.");
  }
}

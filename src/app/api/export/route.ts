import type { NextRequest } from "next/server";
import { byCategory, sumPesewas } from "@/lib/aggregate";
import { getCurrentMember } from "@/lib/current-member.server";
import { getSettings, listCategories, listExpenses, listMembers } from "@/lib/data";
import { exportParams, ExportParamError } from "@/lib/export/params";
import { buildPdf } from "@/lib/export/pdf";
import { buildCsv, toReportRows } from "@/lib/export/rows";
import { buildXlsx } from "@/lib/export/xlsx";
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

    const [expenses, categories, members, deleted] = await Promise.all([
      listExpenses(params.filter),
      listCategories({ includeArchived: true }),
      listMembers({ includeHidden: true }),
      params.scope === "all" ? listExpenses({ deleted: "only" }) : Promise.resolve(null),
    ]);

    const rows = toReportRows(expenses, categories, members);
    const categoryTotals = byCategory(expenses, categories).map((c) => ({ name: c.name, total: c.total }));
    const total = sumPesewas(expenses);

    let body: Buffer | string;
    if (format === "csv") body = buildCsv(params.title, rows, categoryTotals, total);
    else if (format === "xlsx")
      body = await buildXlsx(params.title, rows, categoryTotals, total, deleted ? { deleted: toReportRows(deleted, categories, members) } : {});
    else body = buildPdf(params.title, rows, categoryTotals, total, { familyName: settings.familyName });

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

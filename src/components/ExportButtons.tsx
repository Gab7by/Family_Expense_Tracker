import { Download } from "lucide-react";

/** Download links for the export endpoint (built in Task 11). */
export function ExportButtons({ query }: { query: string }) {
  const formats = [
    { format: "csv", label: "CSV" },
    { format: "xlsx", label: "Excel" },
    { format: "pdf", label: "PDF" },
  ];
  return (
    <div className="flex items-center gap-1.5">
      <span className="mr-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
        <Download className="size-4" aria-hidden /> Download
      </span>
      {formats.map(({ format, label }) => (
        <a
          key={format}
          href={`/api/export?format=${format}&${query}`}
          className="inline-flex h-9 items-center rounded-lg border bg-card px-3 text-sm font-medium hover:border-primary"
          download
        >
          {label}
        </a>
      ))}
    </div>
  );
}

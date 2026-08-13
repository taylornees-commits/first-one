import type { EstimateSummary, Project } from "../types";

export function money(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function qty(n: number, unit: string): string {
  const digits = unit === "EA" ? 0 : 2;
  return `${n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${unit}`;
}

export function hours(n: number): string {
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} hrs`;
}

export function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

export function estimateToCsv(project: Project, summary: EstimateSummary): string {
  const header = [
    "Trade",
    "Category",
    "Code",
    "Item",
    "Source",
    "Assembly",
    "Unit",
    "Quantity",
    "Waste %",
    "Billed Qty",
    "Mat Unit",
    "Labor Hrs",
    "Labor Rate",
    "Material Ext",
    "Labor Ext",
    "Total",
  ];
  const rows = summary.lines.map((l) =>
    [
      l.trade,
      l.category,
      l.code,
      l.name,
      l.source,
      l.parentName ?? "",
      l.unit,
      l.quantity,
      l.wastePct,
      l.billedQty,
      l.materialCost,
      l.laborHours,
      l.laborCost,
      l.materialExt,
      l.laborExt,
      l.total,
    ]
      .map(csvEscape)
      .join(","),
  );
  const footer = [
    "",
    "",
    "",
    "MATERIAL",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    summary.material,
    "",
    "",
  ].join(",");
  const totals = [
    `Labor Hours,${summary.laborHours}`,
    `Labor,${summary.labor}`,
    `Subtotal,${summary.subtotal}`,
    `Contingency ${project.contingencyPct}%,${summary.contingency}`,
    `Overhead ${project.overheadPct}%,${summary.overhead}`,
    `Profit ${project.profitPct}%,${summary.profit}`,
    `Tax ${project.taxPct}%,${summary.tax}`,
    `GRAND TOTAL,${summary.grandTotal}`,
  ];
  return [header.join(","), ...rows, footer, "", ...totals].join("\n");
}

export function downloadText(filename: string, text: string, mime = "text/csv"): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

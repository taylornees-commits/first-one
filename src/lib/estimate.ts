import { CATALOG_BY_ID } from "../catalog";
import type {
  CatalogItem,
  Drawing,
  EstimateLine,
  EstimateSummary,
  Project,
  TakeoffItem,
} from "../types";
import { round, shapesQuantity } from "./geometry";

export function billedQuantity(qty: number, wastePct: number): number {
  return (qty * (100 + wastePct)) / 100;
}

function explode(
  item: CatalogItem,
  qty: number,
  catalog: Record<string, CatalogItem>,
  parentName: string | undefined,
  out: { item: CatalogItem; qty: number; parentName?: string }[],
): void {
  if (!item.components?.length) {
    out.push({ item, qty, parentName });
    return;
  }
  for (const c of item.components) {
    const child = catalog[c.itemId];
    if (!child) continue;
    explode(child, qty * c.qty, catalog, item.name, out);
  }
}

export function buildEstimate(
  project: Project,
  takeoffs: TakeoffItem[],
  drawings: Drawing[],
  extraCatalog: CatalogItem[] = [],
): EstimateSummary {
  const catalog: Record<string, CatalogItem> = { ...CATALOG_BY_ID };
  for (const c of extraCatalog) catalog[c.id] = c;

  const drawingById = new Map(drawings.map((d) => [d.id, d]));
  const exploded: { item: CatalogItem; qty: number; parentName?: string }[] = [];

  for (const t of takeoffs) {
    const item = catalog[t.catalogItemId];
    if (!item) continue;
    const drawing = drawingById.get(t.drawingId);
    const qty = shapesQuantity(t.shapes, drawing?.pixelsPerFoot ?? null);
    explode(item, qty, catalog, undefined, exploded);
  }

  const grouped = new Map<string, EstimateLine>();
  for (const row of exploded) {
    const billed = billedQuantity(row.qty, row.item.wastePct);
    const key = `${row.item.id}::${row.parentName ?? ""}`;
    const existing = grouped.get(key);
    const materialExt = billed * row.item.materialCost;
    const laborHours = billed * row.item.laborHours;
    const laborExt = laborHours * project.laborRate;
    if (existing) {
      existing.quantity += row.qty;
      existing.billedQty += billed;
      existing.laborHours += laborHours;
      existing.materialExt += materialExt;
      existing.laborExt += laborExt;
      existing.total = existing.materialExt + existing.laborExt;
    } else {
      grouped.set(key, {
        catalogItemId: row.item.id,
        code: row.item.code,
        name: row.item.name,
        trade: row.item.trade,
        category: row.item.category,
        unit: row.item.unit,
        quantity: row.qty,
        wastePct: row.item.wastePct,
        billedQty: billed,
        materialCost: row.item.materialCost,
        laborHours,
        laborCost: project.laborRate,
        materialExt,
        laborExt,
        total: materialExt + laborExt,
        source: row.parentName ? "assembly" : "direct",
        parentName: row.parentName,
      });
    }
  }

  const lines = [...grouped.values()].sort((a, b) => {
    if (a.trade !== b.trade) return a.trade.localeCompare(b.trade);
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.code.localeCompare(b.code);
  });

  for (const line of lines) {
    line.quantity = round(line.quantity, 3);
    line.billedQty = round(line.billedQty, 3);
    line.laborHours = round(line.laborHours, 3);
    line.materialExt = round(line.materialExt, 2);
    line.laborExt = round(line.laborExt, 2);
    line.total = round(line.total, 2);
  }

  const material = round(lines.reduce((s, l) => s + l.materialExt, 0), 2);
  const laborHours = round(lines.reduce((s, l) => s + l.laborHours, 0), 3);
  const labor = round(lines.reduce((s, l) => s + l.laborExt, 0), 2);
  const subtotal = round(material + labor, 2);
  const contingency = round(subtotal * (project.contingencyPct / 100), 2);
  const afterContingency = subtotal + contingency;
  const overhead = round(afterContingency * (project.overheadPct / 100), 2);
  const afterOh = afterContingency + overhead;
  const profit = round(afterOh * (project.profitPct / 100), 2);
  const taxable = round(afterOh + profit, 2);
  const tax = round(taxable * (project.taxPct / 100), 2);
  const grandTotal = round(taxable + tax, 2);

  return {
    lines,
    material,
    laborHours,
    labor,
    subtotal,
    contingency,
    overhead,
    profit,
    taxable,
    tax,
    grandTotal,
  };
}

export function tradeTotals(summary: EstimateSummary) {
  const map = new Map<string, { material: number; labor: number; hours: number; total: number }>();
  for (const l of summary.lines) {
    const cur = map.get(l.trade) ?? { material: 0, labor: 0, hours: 0, total: 0 };
    cur.material += l.materialExt;
    cur.labor += l.laborExt;
    cur.hours += l.laborHours;
    cur.total += l.total;
    map.set(l.trade, cur);
  }
  return map;
}

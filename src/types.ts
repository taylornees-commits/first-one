export type Trade = "electrical" | "mechanical" | "controls";

export type Unit = "EA" | "LF" | "SF" | "LB" | "HR";

export type TakeoffKind = "count" | "linear" | "area";

export type Point = { x: number; y: number };

export type Shape =
  | { id: string; kind: "count"; points: Point[] }
  | { id: string; kind: "linear"; points: Point[] }
  | { id: string; kind: "area"; points: Point[] };

export type CatalogComponent = {
  itemId: string;
  qty: number;
};

export type CatalogItem = {
  id: string;
  trade: Trade;
  category: string;
  code: string;
  name: string;
  description: string;
  unit: Unit;
  materialCost: number;
  laborHours: number;
  wastePct: number;
  manufacturer?: string;
  color: string;
  components?: CatalogComponent[];
  builtin: boolean;
};

export type Project = {
  id: string;
  name: string;
  number: string;
  client: string;
  location: string;
  notes: string;
  laborRate: number;
  overheadPct: number;
  profitPct: number;
  taxPct: number;
  contingencyPct: number;
  createdAt: number;
  updatedAt: number;
};

export type SystemTag = {
  id: string;
  projectId: string;
  name: string;
  trade: Trade | "all";
  color: string;
};

export type Drawing = {
  id: string;
  projectId: string;
  name: string;
  fileName: string;
  pageIndex: number;
  pageCount: number;
  fileId: string;
  width: number;
  height: number;
  pixelsPerFoot: number | null;
  kind: "pdf" | "sheet";
  createdAt: number;
};

export type DrawingFile = {
  id: string;
  blob: Blob;
};

export type TakeoffItem = {
  id: string;
  projectId: string;
  drawingId: string;
  catalogItemId: string;
  systemId: string | null;
  name: string;
  notes: string;
  color: string;
  kind: TakeoffKind;
  shapes: Shape[];
  createdAt: number;
  updatedAt: number;
};

export type CustomCatalogItem = CatalogItem;

export type Tool = "select" | "pan" | "count" | "linear" | "area" | "calibrate";

export type EstimateLine = {
  catalogItemId: string;
  code: string;
  name: string;
  trade: Trade;
  category: string;
  unit: Unit;
  quantity: number;
  wastePct: number;
  billedQty: number;
  materialCost: number;
  laborHours: number;
  laborCost: number;
  materialExt: number;
  laborExt: number;
  total: number;
  source: "direct" | "assembly";
  parentName?: string;
};

export type EstimateSummary = {
  lines: EstimateLine[];
  material: number;
  laborHours: number;
  labor: number;
  subtotal: number;
  contingency: number;
  overhead: number;
  profit: number;
  taxable: number;
  tax: number;
  grandTotal: number;
};

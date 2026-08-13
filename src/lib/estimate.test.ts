import { describe, expect, it } from "vitest";
import { billedQuantity, buildEstimate } from "./estimate";
import type { Drawing, Project, TakeoffItem } from "../types";

const project: Project = {
  id: "p1",
  name: "Test",
  number: "100",
  client: "Acme",
  location: "IA",
  notes: "",
  laborRate: 100,
  overheadPct: 10,
  profitPct: 10,
  taxPct: 0,
  contingencyPct: 0,
  createdAt: 0,
  updatedAt: 0,
};

const drawing: Drawing = {
  id: "d1",
  projectId: "p1",
  name: "E101",
  fileName: "e101.pdf",
  pageIndex: 0,
  pageCount: 1,
  fileId: "f1",
  width: 800,
  height: 600,
  pixelsPerFoot: 8,
  kind: "sheet",
  createdAt: 0,
};

describe("estimate", () => {
  it("applies waste to billed quantity", () => {
    expect(billedQuantity(100, 10)).toBe(110);
  });

  it("prices a direct count takeoff", () => {
    const takeoffs: TakeoffItem[] = [
      {
        id: "t1",
        projectId: "p1",
        drawingId: "d1",
        catalogItemId: "e-dv-dup20",
        systemId: null,
        name: "Duplex",
        notes: "",
        color: "#3b82f6",
        kind: "count",
        shapes: [
          {
            id: "s1",
            kind: "count",
            points: [
              { x: 1, y: 1 },
              { x: 2, y: 2 },
              { x: 3, y: 3 },
            ],
          },
        ],
        createdAt: 0,
        updatedAt: 0,
      },
    ];
    const summary = buildEstimate(project, takeoffs, [drawing]);
    const line = summary.lines.find((l) => l.catalogItemId === "e-dv-dup20");
    expect(line).toBeTruthy();
    expect(line!.quantity).toBe(3);
    expect(line!.billedQty).toBeCloseTo(3.15, 5);
    expect(line!.materialExt).toBeCloseTo(3.15 * 3.4, 2);
    expect(line!.laborHours).toBeCloseTo(3.15 * 0.32, 3);
    expect(summary.grandTotal).toBeGreaterThan(summary.subtotal);
  });

  it("explodes assemblies into component lines", () => {
    const takeoffs: TakeoffItem[] = [
      {
        id: "t2",
        projectId: "p1",
        drawingId: "d1",
        catalogItemId: "e-as-duplex",
        systemId: null,
        name: "Duplex assembly",
        notes: "",
        color: "#60a5fa",
        kind: "count",
        shapes: [{ id: "s1", kind: "count", points: [{ x: 0, y: 0 }] }],
        createdAt: 0,
        updatedAt: 0,
      },
    ];
    const summary = buildEstimate(project, takeoffs, [drawing]);
    const codes = summary.lines.map((l) => l.code).sort();
    expect(codes).toContain("DV-DUP20");
    expect(codes).toContain("BX-4SQ");
    expect(codes).toContain("WR-12THHN");
    const wire = summary.lines.find((l) => l.code === "WR-12THHN");
    expect(wire!.quantity).toBe(15);
    expect(wire!.source).toBe("assembly");
    expect(wire!.parentName).toBe("Duplex Receptacle Assembly");
  });

  it("converts linear pixels to feet before pricing", () => {
    const takeoffs: TakeoffItem[] = [
      {
        id: "t3",
        projectId: "p1",
        drawingId: "d1",
        catalogItemId: "e-cw-emt34",
        systemId: null,
        name: "EMT",
        notes: "",
        color: "#3b82f6",
        kind: "linear",
        shapes: [
          {
            id: "s1",
            kind: "linear",
            points: [
              { x: 0, y: 0 },
              { x: 80, y: 0 },
            ],
          },
        ],
        createdAt: 0,
        updatedAt: 0,
      },
    ];
    const summary = buildEstimate(project, takeoffs, [drawing]);
    const line = summary.lines[0];
    expect(line.quantity).toBe(10);
  });
});

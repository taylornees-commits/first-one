import type { Point, Shape, TakeoffKind } from "../types";

export function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1], points[i]);
  }
  return total;
}

/** Shoelace formula. Returns absolute area in square pixels. */
export function polygonArea(points: Point[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += points[i].x * points[j].y;
    sum -= points[j].x * points[i].y;
  }
  return Math.abs(sum) / 2;
}

export function pixelsToFeet(px: number, pixelsPerFoot: number): number {
  if (pixelsPerFoot <= 0) return 0;
  return px / pixelsPerFoot;
}

export function areaPixelsToSqFt(px2: number, pixelsPerFoot: number): number {
  if (pixelsPerFoot <= 0) return 0;
  return px2 / (pixelsPerFoot * pixelsPerFoot);
}

export function shapeQuantity(shape: Shape, pixelsPerFoot: number | null): number {
  if (shape.kind === "count") return shape.points.length;
  const ppf = pixelsPerFoot ?? 0;
  if (shape.kind === "linear") return pixelsToFeet(polylineLength(shape.points), ppf);
  return areaPixelsToSqFt(polygonArea(shape.points), ppf);
}

export function shapesQuantity(shapes: Shape[], pixelsPerFoot: number | null): number {
  return shapes.reduce((sum, s) => sum + shapeQuantity(s, pixelsPerFoot), 0);
}

export function defaultKindForUnit(unit: string): TakeoffKind {
  if (unit === "LF") return "linear";
  if (unit === "SF") return "area";
  return "count";
}

export function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function hitShape(p: Point, shape: Shape, threshold: number): boolean {
  if (shape.kind === "count") {
    return shape.points.some((pt) => dist(p, pt) <= threshold);
  }
  if (shape.kind === "linear") {
    for (let i = 1; i < shape.points.length; i++) {
      if (distToSegment(p, shape.points[i - 1], shape.points[i]) <= threshold) return true;
    }
    return false;
  }
  if (pointInPolygon(p, shape.points)) return true;
  for (let i = 0; i < shape.points.length; i++) {
    const a = shape.points[i];
    const b = shape.points[(i + 1) % shape.points.length];
    if (distToSegment(p, a, b) <= threshold) return true;
  }
  return false;
}

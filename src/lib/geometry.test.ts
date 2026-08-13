import { describe, expect, it } from "vitest";
import {
  areaPixelsToSqFt,
  dist,
  distToSegment,
  hitShape,
  pixelsToFeet,
  pointInPolygon,
  polygonArea,
  polylineLength,
  shapeQuantity,
  shapesQuantity,
} from "./geometry";

describe("geometry", () => {
  it("computes distance", () => {
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("computes polyline length", () => {
    expect(
      polylineLength([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ]),
    ).toBe(20);
  });

  it("computes polygon area with shoelace", () => {
    expect(
      polygonArea([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 4 },
        { x: 0, y: 4 },
      ]),
    ).toBe(40);
  });

  it("converts pixels using scale", () => {
    expect(pixelsToFeet(96, 8)).toBe(12);
    expect(areaPixelsToSqFt(64, 8)).toBe(1);
  });

  it("quantifies shapes", () => {
    expect(
      shapeQuantity({ id: "a", kind: "count", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }, 8),
    ).toBe(2);
    expect(
      shapeQuantity(
        {
          id: "b",
          kind: "linear",
          points: [
            { x: 0, y: 0 },
            { x: 16, y: 0 },
          ],
        },
        8,
      ),
    ).toBe(2);
    expect(
      shapesQuantity(
        [
          {
            id: "c",
            kind: "area",
            points: [
              { x: 0, y: 0 },
              { x: 8, y: 0 },
              { x: 8, y: 8 },
              { x: 0, y: 8 },
            ],
          },
        ],
        8,
      ),
    ).toBe(1);
  });

  it("hits count marks and polygons", () => {
    expect(distToSegment({ x: 5, y: 1 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(1);
    expect(
      pointInPolygon(
        { x: 5, y: 5 },
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
          { x: 0, y: 10 },
        ],
      ),
    ).toBe(true);
    expect(
      hitShape(
        { x: 1, y: 1 },
        { id: "h", kind: "count", points: [{ x: 1, y: 1 }] },
        2,
      ),
    ).toBe(true);
  });
});

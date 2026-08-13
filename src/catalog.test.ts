import { describe, expect, it } from "vitest";
import { BUILTIN_CATALOG, CATALOG_BY_ID } from "./catalog";

describe("catalog", () => {
  it("has unique ids and codes", () => {
    const ids = BUILTIN_CATALOG.map((i) => i.id);
    const codes = BUILTIN_CATALOG.map((i) => i.code);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("assembly components reference existing items", () => {
    for (const item of BUILTIN_CATALOG) {
      for (const c of item.components ?? []) {
        expect(CATALOG_BY_ID[c.itemId], `${item.id} missing ${c.itemId}`).toBeTruthy();
      }
    }
  });

  it("covers all three trades", () => {
    const trades = new Set(BUILTIN_CATALOG.map((i) => i.trade));
    expect(trades).toEqual(new Set(["electrical", "mechanical", "controls"]));
  });
});

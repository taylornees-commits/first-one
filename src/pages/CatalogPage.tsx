import { useMemo, useState } from "react";
import { BUILTIN_CATALOG, TRADES, categoriesFor } from "../catalog";
import { db } from "../db";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { money } from "../lib/format";
import { uid } from "../lib/geometry";
import type { CatalogItem, Trade, Unit } from "../types";
import { Button, Field, Modal, TradeBadge, inputClass } from "../components/ui";

export default function CatalogPage() {
  const custom = useLiveQuery(() => db.customItems.toArray(), [], []) ?? [];
  const [trade, setTrade] = useState<Trade | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const items = useMemo(() => {
    const all = [...BUILTIN_CATALOG, ...custom];
    const query = q.trim().toLowerCase();
    return all.filter((i) => {
      if (trade !== "all" && i.trade !== trade) return false;
      if (!query) return true;
      return `${i.code} ${i.name} ${i.category} ${i.description}`.toLowerCase().includes(query);
    });
  }, [custom, trade, q]);

  const cats = categoriesFor(items, trade);

  return (
    <div className="h-full overflow-auto bg-ink-2">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-paper">Item catalog</h1>
            <p className="mt-1 text-sm text-white/55">
              Built-in labor units and material prices are starting points — adjust for your
              shop, vendor quotes, and NECA/MCAA conditions.
            </p>
          </div>
          <Button variant="gold" onClick={() => setOpen(true)}>
            Add custom item
          </Button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            className={`rounded-full px-3 py-1 text-sm ${trade === "all" ? "bg-gold text-ink" : "bg-white/10"}`}
            onClick={() => setTrade("all")}
          >
            All trades
          </button>
          {TRADES.map((t) => (
            <button
              key={t.id}
              className={`rounded-full px-3 py-1 text-sm ${trade === t.id ? "bg-gold text-ink" : "bg-white/10"}`}
              onClick={() => setTrade(t.id)}
            >
              {t.label}
            </button>
          ))}
          <input
            className={`${inputClass} ml-auto max-w-xs`}
            placeholder="Search code, name, category…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <p className="mt-3 text-xs text-white/40">{items.length} items</p>

        {cats.map((cat) => (
          <section key={cat} className="mt-8">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gold">{cat}</h2>
            <div className="mt-2 overflow-hidden rounded-xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-ink-3 text-[11px] uppercase tracking-wide text-white/45">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Trade</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">Material</th>
                    <th className="px-3 py-2 text-right">Labor hrs</th>
                    <th className="px-3 py-2 text-right">Waste</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-ink">
                  {items
                    .filter((i) => i.category === cat)
                    .map((i) => (
                      <tr key={i.id} className="hover:bg-white/5">
                        <td className="px-3 py-2 font-mono text-xs text-gold-2">{i.code}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-paper">{i.name}</div>
                          <div className="text-xs text-white/45">{i.description}</div>
                          {i.components?.length ? (
                            <div className="mt-1 text-[11px] text-white/40">
                              Assembly · {i.components.length} components
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">
                          <TradeBadge trade={i.trade} />
                        </td>
                        <td className="px-3 py-2 text-white/70">{i.unit}</td>
                        <td className="px-3 py-2 text-right">{money(i.materialCost)}</td>
                        <td className="px-3 py-2 text-right">{i.laborHours}</td>
                        <td className="px-3 py-2 text-right">{i.wastePct}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
      {open && (
        <CustomItemModal
          onClose={() => setOpen(false)}
          onSave={async (item) => {
            await db.customItems.add(item);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function CustomItemModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (item: CatalogItem) => Promise<void>;
}) {
  const [trade, setTrade] = useState<Trade>("electrical");
  const [category, setCategory] = useState("Custom");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState<Unit>("EA");
  const [materialCost, setMaterialCost] = useState(0);
  const [laborHours, setLaborHours] = useState(0);
  const [wastePct, setWastePct] = useState(5);

  return (
    <Modal
      title="Custom catalog item"
      onClose={onClose}
      submitLabel="Add item"
      onSubmit={() => {
        if (!name.trim() || !code.trim()) return;
        void onSave({
          id: `custom-${uid()}`,
          trade,
          category,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description,
          unit,
          materialCost,
          laborHours,
          wastePct,
          color: trade === "electrical" ? "#3b82f6" : trade === "mechanical" ? "#10b981" : "#a855f7",
          builtin: false,
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Trade">
          <select className={inputClass} value={trade} onChange={(e) => setTrade(e.target.value as Trade)}>
            {TRADES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Category">
          <input className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} />
        </Field>
        <Field label="Code">
          <input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} required />
        </Field>
        <Field label="Unit">
          <select className={inputClass} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {["EA", "LF", "SF", "LB", "HR"].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Description">
        <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Material $">
          <input
            type="number"
            step="0.01"
            className={inputClass}
            value={materialCost}
            onChange={(e) => setMaterialCost(Number(e.target.value))}
          />
        </Field>
        <Field label="Labor hours">
          <input
            type="number"
            step="0.01"
            className={inputClass}
            value={laborHours}
            onChange={(e) => setLaborHours(Number(e.target.value))}
          />
        </Field>
        <Field label="Waste %">
          <input
            type="number"
            className={inputClass}
            value={wastePct}
            onChange={(e) => setWastePct(Number(e.target.value))}
          />
        </Field>
      </div>
    </Modal>
  );
}

import { useCallback, useEffect, useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Crosshair,
  Hand,
  MousePointer2,
  Pentagon,
  Ruler,
  Spline,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BUILTIN_CATALOG, TRADES, unitToKind } from "../catalog";
import { DrawingStage } from "../components/DrawingStage";
import { Button, Field, Modal, TradeBadge, inputClass } from "../components/ui";
import { db } from "../db";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { buildEstimate } from "../lib/estimate";
import { money, qty } from "../lib/format";
import {
  dist,
  hitShape,
  shapesQuantity,
  uid,
} from "../lib/geometry";
import type {
  CatalogItem,
  Point,
  Shape,
  SystemTag,
  TakeoffItem,
  TakeoffKind,
  Tool,
  Trade,
} from "../types";

export default function TakeoffPage() {
  const { projectId, drawingId } = useParams();
  const project = useLiveQuery(
    () => (projectId ? db.projects.get(projectId) : undefined),
    [projectId],
  );
  const drawing = useLiveQuery(
    () => (drawingId ? db.drawings.get(drawingId) : undefined),
    [drawingId],
  );
  const drawings =
    useLiveQuery(
      () => (projectId ? db.drawings.where("projectId").equals(projectId).toArray() : []),
      [projectId],
      [],
    ) ?? [];
  const takeoffs =
    useLiveQuery(
      () => (drawingId ? db.takeoffs.where("drawingId").equals(drawingId).toArray() : []),
      [drawingId],
      [],
    ) ?? [];
  const allTakeoffs =
    useLiveQuery(
      () => (projectId ? db.takeoffs.where("projectId").equals(projectId).toArray() : []),
      [projectId],
      [],
    ) ?? [];
  const systems =
    useLiveQuery(
      () => (projectId ? db.systems.where("projectId").equals(projectId).toArray() : []),
      [projectId],
      [],
    ) ?? [];
  const customItems = useLiveQuery(() => db.customItems.toArray(), [], []) ?? [];
  const file = useLiveQuery(
    () => (drawing?.fileId ? db.drawingFiles.get(drawing.fileId) : undefined),
    [drawing?.fileId],
  );

  const catalog = useMemo(
    () => [...BUILTIN_CATALOG, ...customItems],
    [customItems],
  );
  const catalogById = useMemo(
    () => Object.fromEntries(catalog.map((i) => [i.id, i])),
    [catalog],
  );

  const [tool, setTool] = useState<Tool>("select");
  const [trade, setTrade] = useState<Trade | "all">("all");
  const [query, setQuery] = useState("");
  const [catalogItemId, setCatalogItemId] = useState<string | null>(null);
  const [systemId, setSystemId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Point[]>([]);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [zoom, setZoom] = useState(0.6);
  const [pan, setPan] = useState<Point>({ x: 24, y: 24 });
  const [calibrate, setCalibrate] = useState<Point[]>([]);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [scaleFeet, setScaleFeet] = useState("10");
  const [message, setMessage] = useState<string | null>(null);

  const activeItem = catalogItemId ? catalogById[catalogItemId] : undefined;
  const activeColor = activeItem?.color ?? "#e8b84a";

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((i) => {
      if (trade !== "all" && i.trade !== trade) return false;
      if (!q) return true;
      return `${i.code} ${i.name} ${i.category}`.toLowerCase().includes(q);
    });
  }, [catalog, trade, query]);

  const estimate = project
    ? buildEstimate(project, allTakeoffs, drawings, customItems)
    : null;

  const finishDraft = useCallback(async () => {
    if (!drawing || !projectId || !activeItem) {
      setDraft([]);
      return;
    }
    const kind: TakeoffKind = tool === "area" ? "area" : "linear";
    const min = kind === "area" ? 3 : 2;
    if (draft.length < min) {
      setDraft([]);
      return;
    }
    const shape: Shape = { id: uid(), kind, points: draft };
    await upsertTakeoff({
      projectId,
      drawingId: drawing.id,
      item: activeItem,
      systemId,
      kind,
      shape,
      existing: takeoffs,
    });
    setDraft([]);
    await db.projects.update(projectId, { updatedAt: Date.now() });
  }, [activeItem, draft, drawing, projectId, systemId, takeoffs, tool]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        setDraft([]);
        setCalibrate([]);
        setSelectedId(null);
        setTool("select");
      } else if (e.key === "Enter") {
        void finishDraft();
      } else if (e.key === "v" || e.key === "s") setTool("select");
      else if (e.key === "h") setTool("pan");
      else if (e.key === "c") setTool("count");
      else if (e.key === "l") setTool("linear");
      else if (e.key === "a") setTool("area");
      else if (e.key === "k") setTool("calibrate");
      else if (e.key === "0") {
        if (!drawing) return;
        setZoom(0.55);
        setPan({ x: 24, y: 24 });
      } else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(8, z * 1.15));
      else if (e.key === "-") setZoom((z) => Math.max(0.1, z / 1.15));
      else if ((e.key === "Backspace" || e.key === "Delete") && selectedId) {
        void db.takeoffs.delete(selectedId);
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawing, finishDraft, selectedId]);

  if (!project || !drawing) {
    return <div className="p-8 text-white/60">Loading drawing…</div>;
  }
  const currentProject = project;
  const currentDrawing = drawing;

  function pickItem(item: CatalogItem) {
    setCatalogItemId(item.id);
    setTool(unitToKind(item.unit));
    setDraft([]);
    setMessage(null);
  }

  async function handlePointer(
    e: PointerEvent<HTMLDivElement>,
    page: Point,
  ) {
    if (e.type === "pointermove") {
      setCursor(page);
      return;
    }
    if (e.type !== "pointerdown" || e.button !== 0) return;

    if (tool === "calibrate") {
      const next = [...calibrate, page];
      if (next.length >= 2) {
        setCalibrate(next.slice(0, 2));
        setScaleOpen(true);
      } else {
        setCalibrate(next);
      }
      return;
    }

    if (tool === "select") {
      const threshold = 10 / zoom;
      const hit = [...takeoffs].reverse().find((t) =>
        t.shapes.some((s) => hitShape(page, s, threshold)),
      );
      setSelectedId(hit?.id ?? null);
      return;
    }

    if (!activeItem) {
      setMessage("Pick a catalog item on the right, then click the drawing.");
      return;
    }

    if ((tool === "linear" || tool === "area") && !currentDrawing.pixelsPerFoot) {
      setMessage("Calibrate scale (K) before linear or area takeoff.");
      return;
    }

    if (tool === "count") {
      const shape: Shape = { id: uid(), kind: "count", points: [page] };
      await upsertTakeoff({
        projectId: currentProject.id,
        drawingId: currentDrawing.id,
        item: activeItem,
        systemId,
        kind: "count",
        shape,
        existing: takeoffs,
        mergeCount: true,
        point: page,
      });
      await db.projects.update(currentProject.id, { updatedAt: Date.now() });
      return;
    }

    if (tool === "linear" || tool === "area") {
      setDraft((pts) => [...pts, page]);
    }
  }

  async function applyScale() {
    const feet = Number(scaleFeet);
    if (!currentDrawing || calibrate.length < 2 || !(feet > 0)) return;
    const px = dist(calibrate[0], calibrate[1]);
    await db.drawings.update(currentDrawing.id, { pixelsPerFoot: px / feet });
    setScaleOpen(false);
    setCalibrate([]);
    setTool("select");
  }

  return (
    <div className="flex h-full min-h-0 bg-ink">
      <aside className="flex w-64 shrink-0 flex-col border-r border-white/10 bg-ink-2">
        <div className="border-b border-white/10 px-3 py-2">
          <Link to={`/projects/${project.id}`} className="text-xs text-gold hover:underline">
            ← {project.name}
          </Link>
          <p className="mt-1 truncate text-sm font-semibold text-paper">{drawing.name}</p>
        </div>
        <div className="border-b border-white/10 p-2">
          <p className="px-1 text-[11px] uppercase tracking-wide text-white/40">Drawings</p>
          <ul className="mt-1 max-h-40 overflow-auto text-sm">
            {drawings
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((d) => (
                <li key={d.id}>
                  <Link
                    to={`/projects/${project.id}/drawings/${d.id}`}
                    className={`block rounded px-2 py-1 ${
                      d.id === drawing.id ? "bg-gold/20 text-gold-2" : "text-white/70 hover:bg-white/5"
                    }`}
                  >
                    {d.name}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
        <div className="border-b border-white/10 p-2">
          <p className="px-1 text-[11px] uppercase tracking-wide text-white/40">System</p>
          <select
            className={`${inputClass} mt-1`}
            value={systemId ?? ""}
            onChange={(e) => setSystemId(e.target.value || null)}
          >
            <option value="">General</option>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-2">
          <p className="px-1 text-[11px] uppercase tracking-wide text-white/40">
            This sheet
          </p>
          {takeoffs.length === 0 ? (
            <p className="mt-2 px-1 text-xs text-white/40">No takeoff on this sheet yet.</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {takeoffs.map((t) => {
                const item = catalogById[t.catalogItemId];
                const q = shapesQuantity(t.shapes, drawing.pixelsPerFoot);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full rounded-md border px-2 py-1.5 text-left text-xs ${
                        selectedId === t.id
                          ? "border-gold/50 bg-gold/10"
                          : "border-white/10 hover:bg-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: t.color }}
                        />
                        <span className="truncate font-medium text-paper">
                          {item?.name ?? t.name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex justify-between text-white/45">
                        <span>{systemName(systems, t.systemId)}</span>
                        <span>{qty(q, item?.unit ?? "EA")}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {selectedId && (
          <div className="border-t border-white/10 p-2">
            <Button
              variant="danger"
              className="w-full"
              onClick={() => {
                void db.takeoffs.delete(selectedId);
                setSelectedId(null);
              }}
            >
              <Trash2 size={14} />
              Delete selected
            </Button>
          </div>
        )}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-ink-3 px-2 py-1.5">
          <ToolBtn id="select" tool={tool} setTool={setTool} icon={<MousePointer2 size={14} />} label="Select (V)" />
          <ToolBtn id="pan" tool={tool} setTool={setTool} icon={<Hand size={14} />} label="Pan (H)" />
          <ToolBtn id="count" tool={tool} setTool={setTool} icon={<Crosshair size={14} />} label="Count (C)" />
          <ToolBtn id="linear" tool={tool} setTool={setTool} icon={<Spline size={14} />} label="Linear (L)" />
          <ToolBtn id="area" tool={tool} setTool={setTool} icon={<Pentagon size={14} />} label="Area (A)" />
          <ToolBtn id="calibrate" tool={tool} setTool={setTool} icon={<Ruler size={14} />} label="Scale (K)" />
          <div className="mx-2 h-5 w-px bg-white/10" />
          <button className="rounded p-1.5 hover:bg-white/10" onClick={() => setZoom((z) => Math.max(0.1, z / 1.15))}>
            <ZoomOut size={14} />
          </button>
          <span className="w-12 text-center text-xs text-white/60">{Math.round(zoom * 100)}%</span>
          <button className="rounded p-1.5 hover:bg-white/10" onClick={() => setZoom((z) => Math.min(8, z * 1.15))}>
            <ZoomIn size={14} />
          </button>
          {(tool === "linear" || tool === "area") && draft.length > 0 && (
            <Button className="ml-2" variant="gold" onClick={() => void finishDraft()}>
              Finish run (Enter)
            </Button>
          )}
          <Link to={`/projects/${project.id}/estimate`} className="ml-auto">
            <Button variant="gold">
              Estimate {estimate ? money(estimate.grandTotal) : ""}
            </Button>
          </Link>
        </div>

        {message && (
          <div className="bg-gold/15 px-3 py-1.5 text-xs text-gold-2">{message}</div>
        )}
        {!drawing.pixelsPerFoot && (
          <div className="bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
            Scale is not set. Use Scale (K), click two points of a known length, and enter the
            real-world distance in feet.
          </div>
        )}

        <DrawingStage
          drawing={drawing}
          blob={file?.blob}
          takeoffs={takeoffs}
          selectedId={selectedId}
          draftPoints={draft}
          cursor={cursor}
          zoom={zoom}
          pan={pan}
          tool={tool}
          activeColor={activeColor}
          onPan={setPan}
          onZoomAt={(factor, cx, cy) => {
            const el = document.querySelector("[data-takeoff-viewport]");
            if (!el) {
              setZoom((z) => Math.min(8, Math.max(0.1, z * factor)));
              return;
            }
            const rect = el.getBoundingClientRect();
            const page = {
              x: (cx - rect.left - pan.x) / zoom,
              y: (cy - rect.top - pan.y) / zoom,
            };
            const next = Math.min(8, Math.max(0.1, zoom * factor));
            setZoom(next);
            setPan({
              x: cx - rect.left - page.x * next,
              y: cy - rect.top - page.y * next,
            });
          }}
          onPointer={(e, page) => void handlePointer(e, page)}
          onContextFinish={() => void finishDraft()}
        />

        <footer className="flex flex-wrap items-center gap-4 border-t border-white/10 bg-ink-2 px-3 py-1.5 text-[11px] text-white/50">
          <span>Tool: {tool}</span>
          <span>
            Scale:{" "}
            {drawing.pixelsPerFoot
              ? `${drawing.pixelsPerFoot.toFixed(2)} px/ft`
              : "not set"}
          </span>
          <span>{activeItem ? `${activeItem.code} · ${activeItem.name}` : "No item selected"}</span>
          <span className="ml-auto">
            {takeoffs.length} items on sheet · Alt-drag to pan · Right-click finishes a run
          </span>
        </footer>
      </section>

      <aside className="flex w-72 shrink-0 flex-col border-l border-white/10 bg-ink-2">
        <div className="border-b border-white/10 p-2">
          <p className="px-1 text-[11px] uppercase tracking-wide text-white/40">Catalog</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Chip active={trade === "all"} onClick={() => setTrade("all")}>
              All
            </Chip>
            {TRADES.map((t) => (
              <Chip key={t.id} active={trade === t.id} onClick={() => setTrade(t.id)}>
                {t.short}
              </Chip>
            ))}
          </div>
          <input
            className={`${inputClass} mt-2`}
            placeholder="Search items…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ul className="min-h-0 flex-1 overflow-auto p-1">
          {filteredCatalog.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => pickItem(item)}
                className={`w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-white/5 ${
                  catalogItemId === item.id ? "bg-gold/15 ring-1 ring-gold/40" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-gold-2">{item.code}</span>
                  <TradeBadge trade={item.trade} />
                </div>
                <div className="mt-0.5 font-medium text-paper">{item.name}</div>
                <div className="text-[10px] text-white/40">
                  {item.unit} · {money(item.materialCost)} · {item.laborHours} hr
                  {item.components?.length ? " · assembly" : ""}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {scaleOpen && (
        <Modal
          title="Calibrate scale"
          onClose={() => {
            setScaleOpen(false);
            setCalibrate([]);
          }}
          submitLabel="Set scale"
          onSubmit={() => void applyScale()}
        >
          <p className="text-sm text-white/60">
            Distance between the two clicks is the known real-world length.
          </p>
          <Field label="Length in feet">
            <input
              className={inputClass}
              value={scaleFeet}
              onChange={(e) => setScaleFeet(e.target.value)}
              autoFocus
            />
          </Field>
        </Modal>
      )}
    </div>
  );
}

function ToolBtn({
  id,
  tool,
  setTool,
  icon,
  label,
}: {
  id: Tool;
  tool: Tool;
  setTool: (t: Tool) => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={() => setTool(id)}
      className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${
        tool === id ? "bg-gold text-ink" : "text-white/70 hover:bg-white/10"
      }`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-gold text-ink" : "bg-white/10 text-white/70"}`}
    >
      {children}
    </button>
  );
}

function systemName(systems: SystemTag[], id: string | null): string {
  if (!id) return "General";
  return systems.find((s) => s.id === id)?.name ?? "General";
}

async function upsertTakeoff(opts: {
  projectId: string;
  drawingId: string;
  item: CatalogItem;
  systemId: string | null;
  kind: TakeoffKind;
  shape: Shape;
  existing: TakeoffItem[];
  mergeCount?: boolean;
  point?: Point;
}) {
  const match = opts.existing.find(
    (t) => t.catalogItemId === opts.item.id && t.systemId === opts.systemId && t.kind === opts.kind,
  );
  const now = Date.now();
  if (match && opts.mergeCount && opts.point && opts.kind === "count") {
    const shapes = match.shapes.map((s) =>
      s.kind === "count" ? { ...s, points: [...s.points, opts.point!] } : s,
    );
    if (!shapes.some((s) => s.kind === "count")) shapes.push(opts.shape);
    await db.takeoffs.update(match.id, { shapes, updatedAt: now });
    return;
  }
  if (match && !opts.mergeCount) {
    await db.takeoffs.update(match.id, {
      shapes: [...match.shapes, opts.shape],
      updatedAt: now,
    });
    return;
  }
  const row: TakeoffItem = {
    id: uid(),
    projectId: opts.projectId,
    drawingId: opts.drawingId,
    catalogItemId: opts.item.id,
    systemId: opts.systemId,
    name: opts.item.name,
    notes: "",
    color: opts.item.color,
    kind: opts.kind,
    shapes: [opts.shape],
    createdAt: now,
    updatedAt: now,
  };
  await db.takeoffs.add(row);
}

import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FilePlus, FileUp, Ruler, Settings2 } from "lucide-react";
import { BUILTIN_CATALOG } from "../catalog";
import { db } from "../db";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { buildEstimate } from "../lib/estimate";
import { money } from "../lib/format";
import { uid } from "../lib/geometry";
import { pdfjsLib } from "../lib/pdf";
import { Button, Field, inputClass } from "../components/ui";
import type { Drawing, Project } from "../types";

export default function ProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const project = useLiveQuery(
    () => (projectId ? db.projects.get(projectId) : undefined),
    [projectId],
  );
  const drawings =
    useLiveQuery(
      () => (projectId ? db.drawings.where("projectId").equals(projectId).toArray() : []),
      [projectId],
      [],
    ) ?? [];
  const takeoffs =
    useLiveQuery(
      () => (projectId ? db.takeoffs.where("projectId").equals(projectId).toArray() : []),
      [projectId],
      [],
    ) ?? [];
  const customItems =
    useLiveQuery(() => db.customItems.toArray(), [], []) ?? [];

  if (!projectId) return null;
  if (!project) {
    return <div className="p-8 text-white/60">Loading project…</div>;
  }
  const pid = projectId;

  const estimate = buildEstimate(project, takeoffs, drawings, customItems);

  async function onUpload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of [...files]) {
        if (!file.name.toLowerCase().endsWith(".pdf")) {
          setError("Upload PDF drawings (one file can contain multiple sheets).");
          continue;
        }
        const data = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(data) }).promise;
        const fileId = uid();
        await db.drawingFiles.add({ id: fileId, blob: file });
        for (let i = 0; i < pdf.numPages; i++) {
          const page = await pdf.getPage(i + 1);
          const vp = page.getViewport({ scale: 1 });
          const drawing: Drawing = {
            id: uid(),
            projectId: pid,
            name: `${file.name.replace(/\.pdf$/i, "")} · p.${i + 1}`,
            fileName: file.name,
            pageIndex: i,
            pageCount: pdf.numPages,
            fileId,
            width: vp.width,
            height: vp.height,
            pixelsPerFoot: null,
            kind: "pdf",
            createdAt: Date.now(),
          };
          await db.drawings.add(drawing);
        }
      }
      await db.projects.update(pid, { updatedAt: Date.now() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read PDF");
    } finally {
      setBusy(false);
    }
  }

  async function addBlankSheet() {
    const drawing: Drawing = {
      id: uid(),
      projectId: pid,
      name: `Sheet ${(drawings.length + 1).toString().padStart(2, "0")}`,
      fileName: "blank",
      pageIndex: 0,
      pageCount: 1,
      fileId: "",
      width: 1728,
      height: 1152,
      pixelsPerFoot: 6,
      kind: "sheet",
      createdAt: Date.now(),
    };
    await db.drawings.add(drawing);
    await db.projects.update(pid, { updatedAt: Date.now() });
    navigate(`/projects/${pid}/drawings/${drawing.id}`);
  }

  return (
    <div className="h-full overflow-auto bg-ink-2">
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="text-xs text-gold">{project.number}</p>
          <h1 className="text-3xl font-semibold text-paper">{project.name}</h1>
          <p className="mt-1 text-sm text-white/55">
            {project.client}
            {project.location ? ` · ${project.location}` : ""}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <Stat label="Drawings" value={String(drawings.length)} />
            <Stat label="Takeoff items" value={String(takeoffs.length)} />
            <Stat label="Estimate" value={money(estimate.grandTotal)} />
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf"
              multiple
              className="hidden"
              onChange={(e) => void onUpload(e.target.files)}
            />
            <Button variant="gold" disabled={busy} onClick={() => fileRef.current?.click()}>
              <FileUp size={16} />
              {busy ? "Reading PDF…" : "Upload PDF drawings"}
            </Button>
            <Button onClick={() => void addBlankSheet()}>
              <FilePlus size={16} />
              Blank takeoff sheet
            </Button>
            <Link to={`/projects/${projectId}/estimate`}>
              <Button variant="ghost">Open estimate</Button>
            </Link>
          </div>
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

          <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-white/50">
            Drawings
          </h2>
          {drawings.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">
              Upload a plan set or add a blank sheet (1/8&quot; = 1&apos;-0&quot; on 36×24) to practice
              counts and runs.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10 bg-ink-3">
              {drawings
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((d) => {
                  const n = takeoffs.filter((t) => t.drawingId === d.id).length;
                  return (
                    <li key={d.id}>
                      <Link
                        to={`/projects/${projectId}/drawings/${d.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/5"
                      >
                        <div>
                          <p className="font-medium text-paper">{d.name}</p>
                          <p className="text-xs text-white/45">
                            {d.kind === "pdf" ? d.fileName : "Blank sheet"}
                            {d.pixelsPerFoot
                              ? ` · scaled (${d.pixelsPerFoot.toFixed(2)} px/ft)`
                              : " · scale not set"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-white/50">
                          <span>{n} takeoff{n === 1 ? "" : "s"}</span>
                          <Ruler size={14} className="text-gold" />
                        </div>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>

        <aside className="space-y-4">
          <ProjectSettings project={project} />
          <div className="rounded-xl border border-white/10 bg-ink-3 p-4 text-sm text-white/60">
            <p className="font-medium text-paper">Catalog</p>
            <p className="mt-1">
              {BUILTIN_CATALOG.length} built-in mechanical, electrical, and controls items
              including assemblies (receptacle, troffer, VAV, AHU controls).
            </p>
            <Link to="/catalog" className="mt-2 inline-block text-gold hover:underline">
              Browse catalog
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-ink-3 px-4 py-3">
      <p className="text-[11px] uppercase tracking-wide text-white/40">{label}</p>
      <p className="mt-1 text-xl font-semibold text-paper">{value}</p>
    </div>
  );
}

function ProjectSettings({ project }: { project: Project }) {
  async function patch(partial: Partial<Project>) {
    await db.projects.update(project.id, { ...partial, updatedAt: Date.now() });
  }
  return (
    <div className="rounded-xl border border-white/10 bg-ink-3 p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-medium text-paper">
        <Settings2 size={14} />
        Bid settings
      </p>
      <div className="space-y-2">
        <Field label="Labor rate ($/hr)">
          <input
            type="number"
            className={inputClass}
            value={project.laborRate}
            onChange={(e) => void patch({ laborRate: Number(e.target.value) })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Contingency %">
            <input
              type="number"
              className={inputClass}
              value={project.contingencyPct}
              onChange={(e) => void patch({ contingencyPct: Number(e.target.value) })}
            />
          </Field>
          <Field label="Overhead %">
            <input
              type="number"
              className={inputClass}
              value={project.overheadPct}
              onChange={(e) => void patch({ overheadPct: Number(e.target.value) })}
            />
          </Field>
          <Field label="Profit %">
            <input
              type="number"
              className={inputClass}
              value={project.profitPct}
              onChange={(e) => void patch({ profitPct: Number(e.target.value) })}
            />
          </Field>
          <Field label="Tax %">
            <input
              type="number"
              className={inputClass}
              value={project.taxPct}
              onChange={(e) => void patch({ taxPct: Number(e.target.value) })}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderPlus, MapPin, Trash2 } from "lucide-react";
import { db, deleteProjectCascade } from "../db";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { uid } from "../lib/geometry";
import type { Project } from "../types";
import { Button, Field, Modal, inputClass } from "../components/ui";

const DEFAULTS = {
  laborRate: 95,
  overheadPct: 15,
  profitPct: 10,
  taxPct: 0,
  contingencyPct: 5,
};

export default function Dashboard() {
  const navigate = useNavigate();
  const projects = useLiveQuery(
    () => db.projects.orderBy("updatedAt").reverse().toArray(),
    [],
    [],
  ) ?? [];
  const [open, setOpen] = useState(false);

  return (
    <div className="h-full overflow-auto bg-gradient-to-b from-ink to-ink-2">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-gold">Estimating workstation</p>
            <h1 className="mt-1 text-3xl font-semibold text-paper">Projects</h1>
            <p className="mt-2 max-w-xl text-sm text-white/60">
              Quantity takeoff and pricing for mechanical, electrical, and building
              automation. Upload drawings, calibrate scale, count devices, trace
              conduit and pipe, then roll the estimate.
            </p>
          </div>
          <Button variant="gold" onClick={() => setOpen(true)}>
            <FolderPlus size={16} />
            New project
          </Button>
        </div>

        {projects.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-white/15 bg-white/5 p-12 text-center">
            <p className="text-lg text-paper">No projects yet</p>
            <p className="mt-2 text-sm text-white/50">
              Create a project, add a PDF drawing or a blank sheet, then start taking off.
            </p>
            <Button className="mt-6" variant="gold" onClick={() => setOpen(true)}>
              Create the first project
            </Button>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/projects/${p.id}`}
                  className="block rounded-xl border border-white/10 bg-ink-3/80 p-4 transition hover:border-gold/40 hover:bg-ink-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-gold">{p.number || "No number"}</p>
                      <h2 className="mt-1 text-lg font-semibold text-paper">{p.name}</h2>
                    </div>
                    <button
                      type="button"
                      className="rounded p-1 text-white/30 hover:bg-red-900/40 hover:text-red-200"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (confirm(`Delete project “${p.name}”?`)) {
                          void deleteProjectCascade(p.id);
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-white/60">{p.client || "No client"}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-white/40">
                    <MapPin size={12} />
                    {p.location || "No location"}
                  </p>
                  <p className="mt-3 text-[11px] text-white/35">
                    Updated {new Date(p.updatedAt).toLocaleString()}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && (
        <NewProjectModal
          onClose={() => setOpen(false)}
          onCreate={async (data) => {
            const id = uid();
            const now = Date.now();
            const project: Project = {
              id,
              ...DEFAULTS,
              ...data,
              notes: "",
              createdAt: now,
              updatedAt: now,
            };
            await db.projects.add(project);
            const systems = [
              { name: "Lighting", trade: "electrical" as const, color: "#60a5fa" },
              { name: "Power", trade: "electrical" as const, color: "#f59e0b" },
              { name: "Fire Alarm", trade: "electrical" as const, color: "#ef4444" },
              { name: "HVAC Equipment", trade: "mechanical" as const, color: "#34d399" },
              { name: "Ductwork", trade: "mechanical" as const, color: "#2dd4bf" },
              { name: "Hydronic", trade: "mechanical" as const, color: "#22c55e" },
              { name: "BAS / DDC", trade: "controls" as const, color: "#c084fc" },
              { name: "Sensors", trade: "controls" as const, color: "#a78bfa" },
              { name: "Control Wiring", trade: "controls" as const, color: "#818cf8" },
            ];
            await db.systems.bulkAdd(
              systems.map((s) => ({
                id: uid(),
                projectId: id,
                ...s,
              })),
            );
            setOpen(false);
            navigate(`/projects/${id}`);
          }}
        />
      )}
    </div>
  );
}

function NewProjectModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (data: Pick<Project, "name" | "number" | "client" | "location">) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [client, setClient] = useState("");
  const [location, setLocation] = useState("");

  return (
    <Modal
      title="New project"
      onClose={onClose}
      submitLabel="Create project"
      onSubmit={() => {
        if (!name.trim()) return;
        void onCreate({ name: name.trim(), number, client, location });
      }}
    >
      <Field label="Project name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Job number">
          <input className={inputClass} value={number} onChange={(e) => setNumber(e.target.value)} />
        </Field>
        <Field label="Client">
          <input className={inputClass} value={client} onChange={(e) => setClient(e.target.value)} />
        </Field>
      </div>
      <Field label="Location">
        <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} />
      </Field>
    </Modal>
  );
}

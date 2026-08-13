import { Link, useParams } from "react-router-dom";
import { Download, Printer } from "lucide-react";
import { db } from "../db";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { buildEstimate, tradeTotals } from "../lib/estimate";
import { downloadText, estimateToCsv, hours, money } from "../lib/format";
import { Button, TradeBadge } from "../components/ui";
import type { Trade } from "../types";

const TRADE_ORDER: Trade[] = ["electrical", "mechanical", "controls"];

export default function EstimatePage() {
  const { projectId } = useParams();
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
  const customItems = useLiveQuery(() => db.customItems.toArray(), [], []) ?? [];

  if (!project) return <div className="p-8 text-white/60">Loading estimate…</div>;

  const summary = buildEstimate(project, takeoffs, drawings, customItems);
  const byTrade = tradeTotals(summary);

  return (
    <div className="h-full overflow-auto bg-paper text-ink print-report">
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-ink px-4 py-2 text-paper">
        <div className="flex items-center gap-3 text-sm">
          <Link to={`/projects/${project.id}`} className="text-gold hover:underline">
            ← {project.name}
          </Link>
          <span className="text-white/40">Estimate</span>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() =>
              downloadText(
                `${project.number || project.name}-takeoff.csv`,
                estimateToCsv(project, summary),
              )
            }
          >
            <Download size={14} />
            CSV
          </Button>
          <Button variant="gold" onClick={() => window.print()}>
            <Printer size={14} />
            Print / PDF
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-8">
        <header className="border-b border-line pb-4">
          <p className="text-xs uppercase tracking-[0.2em] text-ink/50">MEC Takeoff · Bid recap</p>
          <h1 className="mt-1 text-3xl font-semibold">{project.name}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {project.number} · {project.client} · {project.location}
          </p>
          <p className="mt-1 text-xs text-ink/45">
            Labor {money(project.laborRate)}/hr · Contingency {project.contingencyPct}% · Overhead{" "}
            {project.overheadPct}% · Profit {project.profitPct}% · Tax {project.taxPct}%
          </p>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Recap label="Material" value={money(summary.material)} />
          <Recap label="Labor" value={money(summary.labor)} sub={hours(summary.laborHours)} />
          <Recap label="Subtotal" value={money(summary.subtotal)} />
          <Recap label="Grand total" value={money(summary.grandTotal)} accent />
        </section>

        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/50">By trade</h2>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-ink/45">
                <th className="py-2">Trade</th>
                <th className="py-2 text-right">Hours</th>
                <th className="py-2 text-right">Material</th>
                <th className="py-2 text-right">Labor</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {TRADE_ORDER.map((t) => {
                const row = byTrade.get(t);
                if (!row) return null;
                return (
                  <tr key={t} className="border-b border-line/70">
                    <td className="py-2 capitalize">{t}</td>
                    <td className="py-2 text-right">{row.hours.toFixed(2)}</td>
                    <td className="py-2 text-right">{money(row.material)}</td>
                    <td className="py-2 text-right">{money(row.labor)}</td>
                    <td className="py-2 text-right font-medium">{money(row.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/50">
            Quantity recap
          </h2>
          {summary.lines.length === 0 ? (
            <p className="mt-3 text-sm text-ink/50">
              No takeoff yet. Open a drawing and count or trace items from the catalog.
            </p>
          ) : (
            TRADE_ORDER.map((trade) => {
              const lines = summary.lines.filter((l) => l.trade === trade);
              if (!lines.length) return null;
              return (
                <div key={trade} className="mt-5">
                  <div className="mb-2">
                    <TradeBadge trade={trade} />
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-[11px] uppercase text-ink/45">
                        <th className="py-1.5">Code</th>
                        <th className="py-1.5">Item</th>
                        <th className="py-1.5">Unit</th>
                        <th className="py-1.5 text-right">Qty</th>
                        <th className="py-1.5 text-right">Billed</th>
                        <th className="py-1.5 text-right">Mat</th>
                        <th className="py-1.5 text-right">Hrs</th>
                        <th className="py-1.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l) => (
                        <tr key={`${l.catalogItemId}-${l.parentName ?? ""}`} className="border-b border-line/60">
                          <td className="py-1.5 font-mono text-xs">{l.code}</td>
                          <td className="py-1.5">
                            {l.name}
                            {l.parentName ? (
                              <span className="block text-[11px] text-ink/45">from {l.parentName}</span>
                            ) : null}
                          </td>
                          <td className="py-1.5">{l.unit}</td>
                          <td className="py-1.5 text-right">{l.quantity}</td>
                          <td className="py-1.5 text-right">{l.billedQty}</td>
                          <td className="py-1.5 text-right">{money(l.materialExt)}</td>
                          <td className="py-1.5 text-right">{l.laborHours}</td>
                          <td className="py-1.5 text-right font-medium">{money(l.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })
          )}
        </section>

        <section className="mt-10 ml-auto max-w-sm text-sm">
          <Row k="Material" v={money(summary.material)} />
          <Row k={`Labor (${hours(summary.laborHours)})`} v={money(summary.labor)} />
          <Row k="Subtotal" v={money(summary.subtotal)} />
          <Row k={`Contingency ${project.contingencyPct}%`} v={money(summary.contingency)} />
          <Row k={`Overhead ${project.overheadPct}%`} v={money(summary.overhead)} />
          <Row k={`Profit ${project.profitPct}%`} v={money(summary.profit)} />
          <Row k={`Tax ${project.taxPct}%`} v={money(summary.tax)} />
          <Row k="Grand total" v={money(summary.grandTotal)} bold />
        </section>
      </div>
    </div>
  );
}

function Recap({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className={`rounded-lg border px-3 py-3 ${accent ? "border-gold bg-gold/15" : "border-line bg-white"}`}>
      <p className="text-[11px] uppercase tracking-wide text-ink/45">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      {sub && <p className="text-xs text-ink/50">{sub}</p>}
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between border-b border-line py-1.5 ${bold ? "text-base font-semibold" : ""}`}>
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

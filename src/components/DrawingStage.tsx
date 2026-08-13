import { useEffect, useRef, type PointerEvent } from "react";
import type { Drawing, Point, TakeoffItem } from "../types";
import { pdfjsLib } from "../lib/pdf";

export function DrawingStage({
  drawing,
  blob,
  takeoffs,
  selectedId,
  draftPoints,
  cursor,
  zoom,
  pan,
  tool,
  activeColor,
  onPan,
  onZoomAt,
  onPointer,
  onContextFinish,
}: {
  drawing: Drawing;
  blob: Blob | undefined;
  takeoffs: TakeoffItem[];
  selectedId: string | null;
  draftPoints: Point[];
  cursor: Point | null;
  zoom: number;
  pan: Point;
  tool: string;
  activeColor: string;
  onPan: (next: Point) => void;
  onZoomAt: (factor: number, clientX: number, clientY: number) => void;
  onPointer: (e: PointerEvent<HTMLDivElement>, page: Point) => void;
  onContextFinish: () => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let cancelled = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const surface = canvas;
    const context = ctx;
    async function render() {
      surface.width = drawing.width * dpr;
      surface.height = drawing.height * dpr;
      surface.style.width = `${drawing.width}px`;
      surface.style.height = `${drawing.height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.fillStyle = "#f4efe4";
      context.fillRect(0, 0, drawing.width, drawing.height);

      if (drawing.kind === "sheet" || !blob) {
        drawSheet(context, drawing);
        return;
      }

      const data = await blob.arrayBuffer();
      if (cancelled) return;
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(data) }).promise;
      if (cancelled) return;
      const page = await pdf.getPage(drawing.pageIndex + 1);
      const viewport = page.getViewport({ scale: dpr });
      surface.width = viewport.width;
      surface.height = viewport.height;
      surface.style.width = `${drawing.width}px`;
      surface.style.height = `${drawing.height}px`;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, surface.width, surface.height);
      await page.render({
        canvasContext: context,
        viewport,
      }).promise;
    }

    void render();
    return () => {
      cancelled = true;
    };
  }, [blob, drawing]);

  function toPage(clientX: number, clientY: number): Point {
    const rect = viewportRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }

  return (
    <div
      ref={viewportRef}
      data-takeoff-viewport
      className="relative h-full min-h-0 flex-1 overflow-hidden bg-[#1a140c]"
      style={{
        cursor:
          tool === "pan"
            ? "grab"
            : tool === "select"
              ? "default"
              : "crosshair",
      }}
      onWheel={(e) => {
        e.preventDefault();
        onZoomAt(e.deltaY > 0 ? 0.9 : 1.1, e.clientX, e.clientY);
      }}
      onPointerDown={(e) => {
        if (e.button === 1 || e.altKey || tool === "pan") {
          drag.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          return;
        }
        onPointer(e, toPage(e.clientX, e.clientY));
      }}
      onPointerMove={(e) => {
        if (drag.current) {
          onPan({
            x: drag.current.panX + (e.clientX - drag.current.x),
            y: drag.current.panY + (e.clientY - drag.current.y),
          });
          return;
        }
        onPointer(e, toPage(e.clientX, e.clientY));
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        onContextFinish();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextFinish();
      }}
    >
      <div
        className="origin-top-left"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          width: drawing.width,
          height: drawing.height,
        }}
      >
        <canvas ref={canvasRef} className="block" />
        <svg
          className="absolute inset-0"
          viewBox={`0 0 ${drawing.width} ${drawing.height}`}
          width={drawing.width}
          height={drawing.height}
        >
          {takeoffs.map((t) =>
            t.shapes.map((s) => (
              <ShapeMark
                key={s.id}
                shape={s}
                color={t.color}
                selected={t.id === selectedId}
              />
            )),
          )}
          {draftPoints.length > 0 && (
            <polyline
              fill={tool === "area" ? hexAlpha(activeColor, 0.12) : "none"}
              points={[...draftPoints, ...(cursor ? [cursor] : [])]
                .map((p) => `${p.x},${p.y}`)
                .join(" ")}
              stroke={activeColor}
              strokeWidth={2 / zoom}
              strokeDasharray={`${6 / zoom} ${4 / zoom}`}
            />
          )}
          {draftPoints.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={4 / zoom} fill={activeColor} />
          ))}
        </svg>
      </div>
    </div>
  );
}

function ShapeMark({
  shape,
  color,
  selected,
}: {
  shape: TakeoffItem["shapes"][number];
  color: string;
  selected: boolean;
}) {
  const sw = selected ? 3.5 : 2;
  if (shape.kind === "count") {
    return (
      <g>
        {shape.points.map((p, i) => (
          <g key={i}>
            <circle
              cx={p.x}
              cy={p.y}
              r={7}
              fill={hexAlpha(color, 0.85)}
              stroke={selected ? "#fff" : color}
              strokeWidth={sw}
            />
            <text
              x={p.x}
              y={p.y + 3.5}
              textAnchor="middle"
              fontSize={8}
              fill="#0b1c2d"
              fontWeight={700}
            >
              {i + 1}
            </text>
          </g>
        ))}
      </g>
    );
  }
  if (shape.kind === "linear") {
    return (
      <polyline
        fill="none"
        points={shape.points.map((p) => `${p.x},${p.y}`).join(" ")}
        stroke={color}
        strokeWidth={sw + 1}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={selected ? 1 : 0.9}
      />
    );
  }
  return (
    <polygon
      points={shape.points.map((p) => `${p.x},${p.y}`).join(" ")}
      fill={hexAlpha(color, selected ? 0.28 : 0.16)}
      stroke={color}
      strokeWidth={sw}
    />
  );
}

function hexAlpha(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

function drawSheet(ctx: CanvasRenderingContext2D, drawing: Drawing) {
  ctx.fillStyle = "#f4efe4";
  ctx.fillRect(0, 0, drawing.width, drawing.height);
  ctx.strokeStyle = "rgba(15,39,68,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= drawing.width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, drawing.height);
    ctx.stroke();
  }
  for (let y = 0; y <= drawing.height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(drawing.width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(15,39,68,0.18)";
  for (let x = 0; x <= drawing.width; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, drawing.height);
    ctx.stroke();
  }
  for (let y = 0; y <= drawing.height; y += 120) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(drawing.width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#0b1c2d";
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, drawing.width - 32, drawing.height - 32);
  ctx.fillStyle = "#0b1c2d";
  ctx.font = "600 22px Segoe UI, sans-serif";
  ctx.fillText("MEC TAKEOFF SHEET", 36, drawing.height - 48);
  ctx.font = "14px Segoe UI, sans-serif";
  ctx.fillStyle = "rgba(11,28,45,0.55)";
  ctx.fillText(
    drawing.pixelsPerFoot
      ? `Default scale ${drawing.pixelsPerFoot.toFixed(2)} px / ft  ·  36×24 at 1/8" = 1'-0"`
      : "Calibrate scale before linear or area takeoff",
    36,
    drawing.height - 28,
  );
}

# MEC Takeoff

Mechanical, electrical, and controls quantity takeoff and estimating — built for contractors who take off from PDF plans.

The app runs entirely in the browser. Projects, drawings, and takeoff live in IndexedDB on this machine. No server or account is required.

## What it does

- **Projects** with labor rate, contingency, overhead, profit, and tax
- **PDF plan sets** (one file can split into a sheet per page) plus blank 36×24 practice sheets
- **Scale calibration** — click two points, enter a known length in feet
- **Count, linear, and area** tools that follow the catalog unit (EA / LF / SF)
- **Built-in catalog** covering electrical (devices, lighting, raceway, wire, distribution, fire alarm), mechanical (equipment, duct, pipe, air devices), and controls (DDC, sensors, actuators, wire, assemblies)
- **Assemblies** that explode into component material and labor (receptacle, 2x4 troffer, 3/4" EMT homerun, VAV terminal, VAV controls, AHU controls)
- **Systems** (Lighting, Power, Fire Alarm, Ductwork, BAS, …) so quantities stay organized
- **Estimate recap** by trade with CSV export and print-to-PDF

Material prices and labor hours are starting points. Replace them with your vendor quotes and shop labor units before you bid.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm test        # geometry, catalog, and estimate tests
npm run build   # production build
```

## Takeoff workflow

1. Create a project and set the labor rate.
2. Upload PDF drawings or add a blank sheet.
3. Open a sheet. Press **K**, click two ends of a known dimension, enter the length in feet.
4. Pick a catalog item (right panel). The tool switches automatically: devices → count, conduit/pipe/duct → linear, insulation → area.
5. Click the plan. For linear/area runs, click vertices, then **Enter** or right-click to finish.
6. Open **Estimate** for the recap, CSV, or a printable bid sheet.

### Shortcuts

| Key | Action |
| --- | --- |
| V / S | Select |
| H | Pan (or Alt-drag) |
| C | Count |
| L | Linear |
| A | Area |
| K | Calibrate scale |
| Enter | Finish current run |
| Esc | Cancel |
| Delete | Remove selected takeoff |
| + / - / 0 | Zoom in, out, reset |

## Stack

Vite, React, TypeScript, Tailwind CSS, Dexie (IndexedDB), PDF.js.

Data never leaves the browser unless you export a CSV or print.
